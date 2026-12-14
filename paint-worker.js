// A dedicated, single-threaded WASM worker works without cross-origin isolation.
import * as ort from './assets/studio/runtime/ort.wasm.min.mjs';
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./assets/studio/runtime/', import.meta.url).href;
ort.env.logLevel = 'error';

self.onmessage = async ({ data: { pixels, width, height, size, style } }) => {
  try {
    const file = style === 'mosaic' ? 'mosaic-9.onnx' : 'pointilism-9.onnx';
    const session = await ort.InferenceSession.create(ort.env.wasm.wasmPaths + file, {
      executionProviders: ['wasm']
    });
    self.postMessage({ progress: '正在绘制 · ' + size + ' × ' + size });
    const plane = size * size;
    const rgb = new Float32Array(3 * plane);
    const top = Math.floor((size - height) / 2);
    const left = Math.floor((size - width) / 2);
    // Edge replication fills the square without stretching the image.
    for (let y = 0; y < size; y++) {
      const row = Math.min(height - 1, Math.max(0, y - top)) * width;
      for (let x = 0; x < size; x++) {
        const i = 4 * (row + Math.min(width - 1, Math.max(0, x - left)));
        const j = y * size + x;
        rgb[j] = pixels[i];
        rgb[j + plane] = pixels[i + 1];
        rgb[j + 2 * plane] = pixels[i + 2];
      }
    }
    const input = new ort.Tensor('float32', rgb, [1, 3, size, size]);
    const start = performance.now();
    const outputs = await session.run({ [session.inputNames[0]]: input });
    const ms = performance.now() - start;
    const result = outputs[session.outputNames[0]].data;
    if (result.length !== plane * 3 || !result.every(Number.isFinite)) throw new Error('Invalid result');
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = 4 * (y * width + x);
        const j = (y + top) * size + x + left;
        pixels[i] = result[j];
        pixels[i + 1] = result[j + plane];
        pixels[i + 2] = result[j + 2 * plane];
        pixels[i + 3] = 255;
      }
    }
    self.postMessage({ pixels, ms }, [pixels.buffer]);
  } catch {
    self.postMessage({ error: true });
  }
};
