import * as ort from "./runtime/ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("./runtime/", import.meta.url).href;
ort.env.logLevel = "error";
onmessage = async ({ data: { pixels, w, h } }) => {
  try {
    // Count decoded bytes of the two pinned files, even with compressed HTTP responses.
    const total=48882247+11210254;
    let loaded=0, last=-Infinity;
    async function readAsset(path,size) {
      const response=await fetch(new URL(path,import.meta.url),{cache:"force-cache"});
      if (!response.ok) throw Error(path+" HTTP "+response.status);
      const reader=response.body.getReader(), bytes=new Uint8Array(size);
      let offset=0;
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        bytes.set(value,offset);
        offset+=value.length;
        loaded+=value.length;
        if(performance.now()-last>180 || loaded===total){
          last=performance.now();
          postMessage({stage:"download",loaded,total});
        }
      }
      if(offset!==size)throw Error("Incomplete "+path);
      return bytes;
    }
    const [model,wasm]=await Promise.all([
      readAsset("./walls.onnx",48882247),
      readAsset("./runtime/ort-wasm-simd-threaded.wasm",11210254)
    ]);
    postMessage({stage:"init"});
    ort.env.wasm.wasmBinary=wasm;
    const session=await ort.InferenceSession.create(model,{executionProviders:["wasm"]});
    postMessage({stage:"infer"});
    const stride = 512 * 512,
      x = new Float32Array(stride * 3);
    for (let j = 0; j < 3; j++) {
      const avg = [0.485, 0.456, 0.406][j],
        sd = [0.229, 0.224, 0.225][j];
      for (let i = 0; i < stride; i++)
        x[j * stride + i] = (pixels[i * 4 + j] / 255 - avg) / sd;
    }
    const output = await session.run({
      image: new ort.Tensor("float32", x, [1, 3, 512, 512]),
    });
    const a = output[session.outputNames[0]].data;
    let rows = Array.from({ length: 3 }, () => new Float32Array(w * h));
    const width = Math.round((512 * w) / Math.max(w, h)),
      height = Math.round((512 * h) / Math.max(w, h));
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const l = Math.round((i * width) / w),
          r = Math.round(((i + 1) * width) / w),
          t = Math.round((j * height) / h),
          b = Math.round(((j + 1) * height) / h);
        for (let y = t; y < b; y++)
          for (let z = l; z < r; z++) {
            const pos =
              (y + Math.floor((512 - height) / 2)) * 512 +
              z +
              Math.floor((512 - width) / 2);
            for (let cls = 0; cls < 3; cls++)
              rows[cls][j * w + i] +=
                a[(1 + cls) * stride + pos] / ((r - l) * (b - t));
          }
      }
    postMessage({ rows });
  } catch (err) {
    postMessage({ error: String(err) });
  }
};
