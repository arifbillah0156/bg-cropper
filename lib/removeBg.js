// উন্নত মডেল: BiRefNet lite (1024px, WebGPU)। না চললে ISNet পূর্ণ মডেল।
const ID = "wonfy/BiRefNet_lite-ONNX-webgpu";
let cached;

async function birefnet(src, say) {
  const { AutoModel, AutoProcessor, RawImage } = await import("@huggingface/transformers");
  cached ??= Promise.all([
    AutoModel.from_pretrained(ID, {
      device: "webgpu", dtype: "fp32", model_file_name: "model_fp16",
      progress_callback: (p) => p.status === "progress" && p.file.endsWith(".onnx") && say(`মডেল ডাউনলোড হচ্ছে ${Math.round(p.progress)}%`),
    }),
    AutoProcessor.from_pretrained(ID),
  ]).catch((e) => { cached = undefined; throw e; });
  const [model, processor] = await cached;
  say("ব্যাকগ্রাউন্ড সরানো হচ্ছে…");

  const { pixel_values } = await processor(await RawImage.fromURL(src));
  const { output_image } = await model({ input_image: pixel_values });
  const [h, w] = output_image.dims.slice(-2);
  const mask = new ImageData(w, h);
  output_image.data.forEach((v, i) => (mask.data[i * 4 + 3] = 255 / (1 + Math.exp(-v))));

  const small = Object.assign(document.createElement("canvas"), { width: w, height: h });
  small.getContext("2d").putImageData(mask, 0, 0);
  const img = new Image();
  img.src = src;
  await img.decode();
  const out = Object.assign(document.createElement("canvas"), { width: img.naturalWidth, height: img.naturalHeight });
  const ctx = out.getContext("2d");
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(small, 0, 0, out.width, out.height);
  return new Promise((ok) => out.toBlob(ok, "image/png"));
}

export async function removeBg(src, say) {
  const gpu = await navigator.gpu?.requestAdapter();
  if (gpu?.features.has("shader-f16")) {
    try {
      return { blob: await birefnet(src, say), best: true };
    } catch (e) {
      console.error(e);
    }
  }
  say("বিকল্প মডেল প্রস্তুত হচ্ছে…");
  const { removeBackground } = await import("@imgly/background-removal");
  return { blob: await removeBackground(src, { model: "isnet" }), best: false };
}
