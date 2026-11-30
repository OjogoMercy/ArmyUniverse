import { supabaseUrl } from "./supabase/config";

export type ImageBucket = "avatars" | "content-images";

/** Public URL for a stored image (both buckets are public-read). */
export function publicImageUrl(bucket: ImageBucket, path: string | null | undefined) {
  if (!path || !supabaseUrl) return null;
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export const MAX_PICK_BYTES = 10 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/**
 * Resize + compress in the browser before upload so phones on mobile data
 * send small files (PRD §4.9). Avatars are centre-cropped square to 512px;
 * content images are capped at 1600px on the long side. WebP, JPEG fallback.
 */
export async function prepareImage(file: File, kind: "avatar" | "content"): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) {
    throw new Error("Pick a JPEG, PNG or WebP image.");
  }
  if (file.size > MAX_PICK_BYTES) throw new Error("That image is over 10 MB. Pick a smaller one.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("That image couldn't be opened. Try a JPEG or PNG.");
  }

  let sx = 0,
    sy = 0,
    sw = bitmap.width,
    sh = bitmap.height,
    w: number,
    h: number;
  if (kind === "avatar") {
    const side = Math.min(sw, sh);
    sx = (sw - side) / 2;
    sy = (sh - side) / 2;
    sw = sh = side;
    w = h = Math.min(512, side);
  } else {
    const scale = Math.min(1, 1600 / Math.max(sw, sh));
    w = Math.round(sw * scale);
    h = Math.round(sh * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser couldn't process that image.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, w, h);
  bitmap.close();

  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  for (const quality of [0.85, 0.7, 0.55]) {
    let blob = await encode("image/webp", quality);
    // Older Safari can't encode WebP and silently returns PNG.
    if (!blob || blob.type !== "image/webp") blob = await encode("image/jpeg", quality);
    if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new Error("That image is too detailed to shrink under 2 MB. Try another.");
}

export function extensionFor(blob: Blob) {
  return blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
}
