export const MAX_IMAGE_SIDE = 1600;
export const JPEG_QUALITY = 0.8;
/** Larger files are rejected before decoding, which could crash a phone browser. */
export const MAX_RAW_BYTES = 100 * 1024 * 1024;

export type ImageCodec = (file: File, fit: typeof fitWithin) => Promise<Blob | null>;

/** Scale so the longest side is at most `max`, keeping the ratio and never upscaling. */
export function fitWithin(width: number, height: number, max = MAX_IMAGE_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const encodeJpeg: ImageCodec = async (file, fit) => {
  // "from-image" applies the phone camera's EXIF rotation before drawing.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = fit(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // JPEG has no transparency: without this, clear areas would turn black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  } finally {
    bitmap.close();
  }
};

/**
 * Shrink a JPEG, PNG or WebP before upload. Every other file, and any image that
 * fails to compress or would not get smaller, is returned untouched.
 */
export async function compressImage(file: File, encode: ImageCodec = encodeJpeg): Promise<File> {
  // Some older mobile WebViews leave the type empty, so fall back to the extension.
  const isRaster = file.type
    ? ["image/jpeg", "image/png", "image/webp"].includes(file.type)
    : /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!isRaster || file.size > MAX_RAW_BYTES) return file;
  try {
    const blob = await encode(file, fitWithin);
    if (!blob || blob.type !== "image/jpeg" || blob.size === 0 || blob.size >= file.size) return file;
    const stem = file.name.replace(/\.(jpe?g|png|webp)$/i, "").slice(0, 156) || "image";
    return new File([blob], `${stem}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}
