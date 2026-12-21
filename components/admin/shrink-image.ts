/** Resizes a picture in the browser so uploads stay small and load fast. */
export async function shrinkImage(source: Blob | string, size: number, fit: "contain" | "cover"): Promise<string> {
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth || size;
    const height = image.naturalHeight || size;
    const scale = fit === "cover" ? Math.max(size / width, size / height) : Math.min(size / width, size / height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, (size - width * scale) / 2, (size - height * scale) / 2, width * scale, height * scale);
    const webp = canvas.toDataURL("image/webp", 0.9);
    if (webp.startsWith("data:image/webp")) return webp;
    // Safari cannot write WebP. Photos go to JPEG; icons keep their transparency as PNG.
    return fit === "cover" ? canvas.toDataURL("image/jpeg", 0.9) : canvas.toDataURL("image/png");
  } finally {
    if (typeof source !== "string") URL.revokeObjectURL(url);
  }
}
