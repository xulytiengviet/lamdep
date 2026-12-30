const shape = [1, 3, 256, 256],
  size = 3 * 256 * 256;
const url = (name) => new URL(name, self.location.href).href;
async function engine(mode) {
  if (mode === "fp16") {
    const lite = await import("./lite.js");
    await lite.loadLiteRt(url("litert_wasm_compat_internal.js"));
    const model = await lite.loadAndCompile(
      url("illum_deshadow_256_fp16.tflite"),
      { accelerator: "wasm" },
    );
    return async (data) => {
      const input = new lite.Tensor(data, shape);
      let outputs;
      try {
        outputs = await model.run(input);
        return outputs[0].toTypedArray().slice();
      } finally {
        input.delete();
        outputs?.forEach((t) => t.delete());
      }
    };
  }
  const ort = await import("./ort.wasm.min.mjs");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = url("./");
  const model = await ort.InferenceSession.create(
    url("illum_deshadow_256.onnx"),
    { executionProviders: ["wasm"] },
  );
  return async (data) => {
    const outputs = await model.run({
      [model.inputNames[0]]: new ort.Tensor("float32", data, shape),
    });
    return outputs[model.outputNames[0]].data;
  };
}
let core, predict, w, h, ptr, bytes;
onmessage = async ({ data: d }) => {
  try {
    if (d.image) {
      predict ??= await engine(d.mode);
      core ??= (await WebAssembly.instantiateStreaming(fetch("clean.wasm")))
        .instance.exports;
      w = d.image.width;
      h = d.image.height;
      bytes = w * h * 4;
      ptr = Number(core.__heap_base);
      const mem = core.memory;
      const extra = ptr + size * 4 + bytes * 2 - mem.buffer.byteLength;
      if (extra > 0) mem.grow(Math.ceil(extra / 65536));
      new Uint8Array(mem.buffer, ptr + size * 4, bytes).set(d.image.data);
      core.prepare(ptr, w, h);
      const map = new Float32Array(mem.buffer, ptr, size);
      const result = await predict(map.slice());
      if (result.length !== size || !result.every(Number.isFinite))
        throw Error("Bản đồ ánh sáng không hợp lệ");
      map.set(result);
    }
    const ref = core.clean(ptr, w, h, d.power / 100, d.white / 100);
    const pixels = new Uint8ClampedArray(
      core.memory.buffer,
      ptr + size * 4 + bytes,
      bytes,
    ).slice();
    postMessage({ pixels, ref }, [pixels.buffer]);
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
