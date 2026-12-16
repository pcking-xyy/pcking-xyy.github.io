// Single-threaded WASM inside a dedicated worker needs no cross-origin isolation.
import * as ort from './assets/studio/runtime/ort.wasm.min.mjs';
const runtime = new URL('./assets/studio/runtime/', import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = runtime;
ort.env.logLevel = 'error';
const fixed = new Map([
  ['pointillism','pointilism-9'], ['mosaic','mosaic-9'], ['candy','candy-9'],
  ['rain-princess','rain-princess-9'], ['udnie','udnie-9']
]);
const progress = text => self.postMessage({ progress:text });
const session = name => ort.InferenceSession.create(runtime + name + '.onnx', {executionProviders:['wasm']});
const padded = n => Math.max(16, Math.ceil(n / 8) * 8);

// The fixed models take centered square RGB in [0,255]. AdaIN takes [0,1]
// with edge padding only along the right and bottom, like the local encoder.
function prepare({pixels, width, height}, size) {
  const w = size || padded(width), h = size || padded(height);
  const plane = w * h, rgb = new Float32Array(3 * plane);
  const left = size ? Math.floor((w-width)/2) : 0;
  const top = size ? Math.floor((h-height)/2) : 0;
  const scale = size ? 1 : 1/255;
  for (let y=0;y<h;y++) {
    const row = Math.min(height-1,Math.max(0,y-top))*width;
    for (let x=0;x<w;x++) {
      const i = 4*(row+Math.min(width-1,Math.max(0,x-left)));
      const j = y*w+x;
      rgb[j] = pixels[i]*scale;
      rgb[j+plane] = pixels[i+1]*scale;
      rgb[j+2*plane] = pixels[i+2]*scale;
    }
  }
  return {tensor:new ort.Tensor('float32',rgb,[1,3,h,w]), w,h,top,left,scale};
}

// Match PyTorch's sample variance (correction=1) and epsilon in adain.py.
function statistics(features) {
  const [,channels,h,w] = features.dims;
  const n = h*w, data = features.data;
  const stats = new Float32Array(2*channels);
  for (let c=0;c<channels;c++) {
    const start=c*n, end=start+n;
    let sum=0, variance=0;
    for (let i=start;i<end;i++) sum+=data[i];
    const mean=sum/n;
    for (let i=start;i<end;i++) variance+=(data[i]-mean)**2;
    stats[c]=mean;
    stats[channels+c]=Math.sqrt(variance/(n-1)+1e-5);
  }
  return stats;
}
async function adain(input,{style, reference, second, weight, alpha}) {
  const [encoder,decoder,presets] = await Promise.all([
    session('adain-encoder'), session('adain-decoder'),
    reference && !second ? null : fetch(runtime+'adain-styles.json').then(r=>r.json())
  ]);
  const start=performance.now();
  const encode=async tensor=>(await encoder.run({input:tensor})).result;
  progress(reference ? '正在提取参考图的颜色和纹理…' : '正在读取参考画特征…');
  const target=reference ? statistics(await encode(prepare(reference).tensor)) : presets[style];
  if (!target || target.length!==1024) throw new Error('Invalid style');
  // AdaIN is affine per channel. Interpolating the two targets' means
  // and standard deviations is equivalent to mixing both transformed tensors.
  if (second) {
    const other=presets[second];
    if (!other || other.length!==1024) throw new Error('Invalid second style');
    for(let i=0;i<target.length;i++) target[i]=target[i]*(1-weight)+other[i]*weight;
  }
  progress('正在提取原图特征…');
  const content=await encode(input);
  const source=statistics(content);
  // Compare the same high-variance encoder channel before and after AdaIN.
  const span=content.dims[2]*content.dims[3], count=content.dims[1];
  let channel=0;
  for(let i=1;i<count;i++)if(source[count+i]>source[count+channel])channel=i;
  const sample=()=>content.data.slice(channel*span,(channel+1)*span);
  const before=sample();
  const [,channels,h,w]=content.dims;
  for (let c=0;c<channels;c++) {
    const ratio=target[c+channels]/source[c+channels];
    for (let i=c*h*w; i<(c+1)*h*w; i++)
      content.data[i]=content.data[i]*(1-alpha)+alpha*((content.data[i]-source[c])*ratio+target[c]);
  }
  progress('正在解码画作…');
  const result=(await decoder.run({input:content})).result;
  return {result,ms:performance.now()-start,maps:{channel,w,h,before,after:sample()}};
}
self.onmessage = async ({data}) => {
  try {
    const {pixels,width,height,size,style}=data;
    const model=fixed.get(style);
    const {tensor,w,h,top,left,scale}=prepare(data,model ? size : 0);
    let output;
    if (model) {
      const net=await session(model);
      progress('正在绘制 · '+size+' × '+size);
      const start=performance.now();
      const result=(await net.run({[net.inputNames[0]]:tensor}))[net.outputNames[0]];
      output={result,ms:performance.now()-start};
    } else {
      output=await adain(tensor,data);
    }
    const result=output.result.data, plane=w*h;
    if (result.length!==plane*3 || !result.every(Number.isFinite)) throw new Error('Invalid result');
    for (let y=0;y<height;y++) {
      for (let x=0;x<width;x++) {
        const i=4*(y*width+x), j=(y+top)*w+x+left;
        pixels[i]=result[j]/scale;
        pixels[i+1]=result[j+plane]/scale;
        pixels[i+2]=result[j+2*plane]/scale;
        pixels[i+3]=255;
      }
    }
    self.postMessage({pixels,ms:output.ms,w,h,maps:output.maps},[pixels.buffer]);
  } catch {
    self.postMessage({error:true});
  }
};
