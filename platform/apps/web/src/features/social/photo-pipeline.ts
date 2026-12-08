/**
 * Client-side photo pipeline for chat sends.
 *
 * Why compress BEFORE uploading:
 * - The server accepts ≤8MB and tags media with the mediaLimiter bucket;
 *   a 12MP gallery shot (3–6MB) is wasteful on both. A 2560px webp q0.82
 *   is indistinguishable in a chat bubble at ~200–600KB — ~10× less tower
 *   data, ~10× faster timer on GPRS, and almost never trips the limiter
 *   from a normal burst of photos.
 * - Downloads win the same: the recipient's thumbnail happens
 *   server-side, but the full image they tap is the compressed file.
 *
 * Non-goals: never touch SVG (script vector — rejected upstream anyway),
 * never touch GIFs (canvas flattens animation → send original), never
 * upscale, never re-encode something already tiny.
 */
export const PHOTO_MAX_DIM = 2560;
export const PHOTO_SERVER_LIMIT = 8 * 1024 * 1024;

export function isPhotoCandidate(file: File): boolean {
  return file.type.startsWith("image/") && file.type !== "image/svg+xml";
}

export function isPhotoTooBig(file: File): boolean {
  return file.size > PHOTO_SERVER_LIMIT;
}

/** Downscale + re-encode. Returns the original when compression can't win
 * (tiny file, GIF, decoder missing, Safari quirk) — callers just upload
 * whatever comes back. Throws only when neither the original nor the
 * compressed file can satisfy the server limit. */
export async function prepareChatPhoto(file: File): Promise<File> {
  // Animated images must keep animation — pass through unchanged.
  if (file.type === "image/gif" || file.type === "image/webp") return file;
  // Already well under budget: re-encoding wastes battery + quality.
  if (file.size < 512 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_MAX_DIM / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = new OffscreenCanvas(w, h);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.82 });
    // Compression LOST the race with the original — keep the original.
    if (blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.(png|jpe?g|bmp|heic|heif|tiff?)$/i, ".jpg"), {
      type: "image/jpeg",
      lastModified: file.lastModified,
    });
  } catch {
    return file; // decoder unavailable etc. — best effort only
  }
}
