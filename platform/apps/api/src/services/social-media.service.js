import sharp from "sharp";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { socialPostMedia } from "../db/schema.js";
import {
  storeUpload,
  storeUploadSocial,
  storeUploadPrivate,
  putObjectBuffer,
  putObjectBufferPrivate,
  publicObjectUrl,
  privateObjectUrl,
  HUB_MEDIA_BUCKET,
  HUB_PRIVATE_BUCKET,
  deleteAsset,
} from "./media-store.service.js";
import { mediaAssets } from "../db/schema.js";
import { logger } from "../utils/logger.js";

// ── social image uploads (P0-3) ─────────────────────────────────────────
// Originals ride the PRIVATE bucket (HUB_PRIVATE_BUCKET — no anonymous
// reads; reads are presigned per render by the hydration mappers). Blast
// radius from the legacy public bucket: pre-privacy posts keep their
// historical public urls and continue to render as-is. Thumbnails are
// derived AT WRITE TIME (640px webp) so weak connections never pay full
// weight. Uploads stage with post_id NULL; post-create attaches
// (ownership-checked) in the same transaction. SVG excluded
// (script-carrying vectors).

export const SOCIAL_SHOP = "hub";
export const MAX_FILES = 4;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const THUMB_WIDTH = 640;

const ALLOWED_SOCIAL_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

// Voice notes: audio only, no thumbnail pipeline (waveform renders
// client-side from durationMs). Same 8MB cap as photos.
const ALLOWED_AUDIO_MIME = new Set([
  "audio/mpeg",
  // Browsers disagree on mp3/m4a/wav snippets: cover every common alias —
  // a valid upload 400'ing on a label mismatch is unbearable UX.
  "audio/mp3",
  "audio/mp4",
  "audio/ogg",
  "application/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/webm",
  "audio/aac",
  "audio/x-m4a",
  "audio/m4a",
  "audio/x-aac",
]);

// ── video (feed posts + stories + room media) ───────────────────────────
// Videos skip the sharp thumbnail pipeline (no ffmpeg): thumbUrl stays
// null and clients render the poster fallback. 64MB / 3-min-ish ceiling
// keeps MinIO + presign paths healthy on weak connections.
export const MAX_VIDEO_BYTES = 64 * 1024 * 1024;

const ALLOWED_VIDEO_MIME = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

/** Magic-byte video sniffing — mirrors sniffImageMime: ISO-BMFF `ftyp`
 * boxes (mp4/mov brands) vs the webm EBML head. */
export function sniffVideoMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  const b = buffer;
  if (
    b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70
  ) return "video/mp4";
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  return null;
}

/** Pure validation (unit-tested): returns user-facing error or null. */
export function validateVideoFile(mime, sizeBytes) {
  if (!ALLOWED_VIDEO_MIME.has(mime)) return "Only MP4, WebM or MOV videos.";
  if (sizeBytes > MAX_VIDEO_BYTES) return "Video must be under 64MB.";
  if (sizeBytes <= 0) return "Empty file.";
  return null;
}

/**
 * Store one video upload for posts/stories: original → private bucket,
 * staged socialPostMedia row (post_id NULL, storyId NULL). attachStaged*
 * later (post or story create — ownership-checked there).
 */
export async function storeSocialVideo(buffer, originalName, mime, profileId) {
  const sniffed = sniffVideoMime(buffer);
  if (!ALLOWED_VIDEO_MIME.has(mime) && sniffed) mime = sniffed;
  const err = validateVideoFile(mime, buffer.length);
  if (err) throw new Error(err);

  const stored = await storeUploadPrivate(buffer, originalName, mime, SOCIAL_SHOP);
  const [row] = await db
    .insert(socialPostMedia)
    .values({
      postId: null,
      storyId: null,
      profileId,
      url: stored.url,
      mime,
      size: buffer.length,
    })
    .returning();
  if (!row) throw new Error("Media row insert failed");
  return { id: row.id, url: row.url, thumbUrl: null, mime, size: buffer.length };
}


/** Pure validation (unit-tested): returns user-facing error or null. */
export function validateSocialFile(mime, sizeBytes, count) {
  if (count > MAX_FILES) return `Max ${MAX_FILES} images per post.`;
  if (!ALLOWED_SOCIAL_MIME.has(mime)) {
    return "Only JPEG, PNG, WebP, GIF or AVIF images.";
  }
  if (sizeBytes > MAX_FILE_BYTES) return "Each image must be under 8MB.";
  if (sizeBytes <= 0) return "Empty file.";
  return null;
}

/**
 * Store one upload: original → hub bucket, thumb → same key + .thumb.webp,
 * staging row (post_id NULL). Throws user-facing errors.
 */
/**
 * Sniff the image type from magic bytes. Native shells (OkHttp, plain HTTP
 * clients) often declare multipart parts as application/octet-stream — the
 * real content type must win over the declared one, or every native upload
 * gets rejected by validateSocialFile while browsers sail through.
 */
export function sniffImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  const b = buffer;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) return "image/webp";
  if (
    b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 &&
    b[8] === 0x61 && b[9] === 0x76 && b[10] === 0x69 && b[11] === 0x66
  ) return "image/avif";
  return null;
}

export async function storeSocialUpload(buffer, originalName, mime, profileId) {
  const sniffed = sniffImageMime(buffer);
  if (!ALLOWED_SOCIAL_MIME.has(mime) && sniffed) mime = sniffed;
  const err = validateSocialFile(mime, buffer.length, 1);
  if (err) throw new Error(err);

  const original = await storeUploadPrivate(buffer, originalName, mime, SOCIAL_SHOP);
  const bucket = HUB_PRIVATE_BUCKET;

  let thumbUrl = null;
  try {
    const thumb = await sharp(buffer, { animated: false })
      .rotate()
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: 70 })
      .toBuffer();
    const thumbKey = `${original.key}.thumb.webp`;
    await putObjectBufferPrivate(HUB_PRIVATE_BUCKET, thumbKey, thumb, "image/webp");
    thumbUrl = privateObjectUrl(SOCIAL_SHOP, bucket, thumbKey);
  } catch (error) {
    // Animated GIFs and exotic files may fail the pipeline — the original
    // still serves; clients fall back to it when thumb is null.
    logger.warn(`[SocialMedia] Thumb failed (${originalName}): ${error.message}`);
  }

  const [row] = await db
    .insert(socialPostMedia)
    .values({
      postId: null,
      profileId,
      url: original.url,
      thumbUrl,
      mime,
      size: buffer.length,
    })
    .returning();
  if (!row) throw new Error("Media row insert failed");
  return { id: row.id, url: row.url, thumbUrl: row.thumbUrl, mime, size: buffer.length };
}

// ── profile avatar uploads ──────────────────────────────────────────────
// One-step swap: square-crop → 512px webp → hub bucket → callers persist
// the URL on platform_profiles.avatar_url. The replaced object is deleted
// best-effort (only when it was stored by the same media store).
export const AVATAR_MAX_BYTES = 4 * 1024 * 1024;
export const AVATAR_SIZE = 512;

/** Pure validation (unit-tested): returns user-facing error or null. */
export function validateAvatarFile(mime, sizeBytes) {
  if (!ALLOWED_SOCIAL_MIME.has(mime)) {
    return "Only JPEG, PNG, WebP, GIF or AVIF images.";
  }
  if (sizeBytes > AVATAR_MAX_BYTES) return "Image must be under 4MB.";
  if (sizeBytes <= 0) return "Empty file.";
  return null;
}

/**
 * Process + store one avatar, cleaning up the previous one. Returns
 * { url } for the caller to persist. Throws user-facing errors.
 */
export async function storeAvatarUpload(buffer, originalName, mime, previousAvatarUrl) {
  const err = validateAvatarFile(mime, buffer.length);
  if (err) {
    const e = new Error(err);
    e.code = "INVALID_AVATAR";
    throw e;
  }

  let processed;
  try {
    processed = await sharp(buffer, { animated: false })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    const e = new Error("Could not process that image. Try another one.");
    e.code = "INVALID_AVATAR";
    e.cause = error;
    throw e;
  }

  const stem = String(originalName || "avatar").split(".")[0] || "avatar";
  const stored = await storeUploadSocial(processed, `${stem}.webp`, "image/webp", SOCIAL_SHOP);

  if (previousAvatarUrl) {
    try {
      const rows = await db
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.url, previousAvatarUrl),
            eq(mediaAssets.shopId, SOCIAL_SHOP),
          ),
        )
        .limit(1);
      if (rows[0]) await deleteAsset(SOCIAL_SHOP, rows[0].id);
    } catch (error) {
      logger.warn(`[SocialMedia] Avatar cleanup failed: ${error.message}`);
    }
  }

  return { url: stored.url };
}

// ── profile cover uploads ───────────────────────────────────────────────
// Same one-step swap as avatars, but banner-shaped: 1200×400 cover-crop
// webp so the file ships once and every width serves from one object.
export const COVER_MAX_BYTES = 6 * 1024 * 1024;
export const COVER_WIDTH = 1200;
export const COVER_HEIGHT = 400;

/** Pure validation (unit-tested): returns user-facing error or null. */
export function validateCoverFile(mime, sizeBytes) {
  if (!ALLOWED_SOCIAL_MIME.has(mime)) {
    return "Only JPEG, PNG, WebP, GIF or AVIF images.";
  }
  if (sizeBytes > COVER_MAX_BYTES) return "Image must be under 6MB.";
  if (sizeBytes <= 0) return "Empty file.";
  return null;
}

/**
 * Process + store one cover, cleaning up the previous one. Returns
 * { url } for the caller to persist. Throws user-facing errors.
 */
export async function storeCoverUpload(buffer, originalName, mime, previousCoverUrl) {
  const err = validateCoverFile(mime, buffer.length);
  if (err) {
    const e = new Error(err);
    e.code = "INVALID_COVER";
    throw e;
  }

  let processed;
  try {
    processed = await sharp(buffer, { animated: false })
      .rotate()
      .resize(COVER_WIDTH, COVER_HEIGHT, { fit: "cover" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch (error) {
    const e = new Error("Could not process that image. Try another one.");
    e.code = "INVALID_COVER";
    e.cause = error;
    throw e;
  }

  const stem = String(originalName || "cover").split(".")[0] || "cover";
  const stored = await storeUploadSocial(processed, `${stem}.webp`, "image/webp", SOCIAL_SHOP);

  if (previousCoverUrl) {
    try {
      const rows = await db
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.url, previousCoverUrl),
            eq(mediaAssets.shopId, SOCIAL_SHOP),
          ),
        )
        .limit(1);
      if (rows[0]) await deleteAsset(SOCIAL_SHOP, rows[0].id);
    } catch (error) {
      logger.warn(`[SocialMedia] Cover cleanup failed: ${error.message}`);
    }
  }

  return { url: stored.url };
}

/** Normalize post-create media input: string[] (legacy) or [{id, spoiler}]. */
export function normalizeMediaInput(mediaIds) {
  const list = Array.isArray(mediaIds) ? mediaIds : [];
  const out = [];
  for (const m of list) {
    if (typeof m === "string" && /^[0-9a-f-]{36}$/i.test(m)) {
      out.push({ id: m, spoiler: false });
    } else if (
      m &&
      typeof m.id === "string" &&
      /^[0-9a-f-]{36}$/i.test(m.id)
    ) {
      out.push({ id: m.id, spoiler: m.spoiler === true });
    }
    if (out.length >= MAX_FILES) break;
  }
  return [...new Map(out.map((o) => [o.id, o])).values()];
}

/**
 * Store a DM photo: immediate-send (no staging — the message row is created
 * in the same request, so orphans are impossible). PRIVATE bucket — reads
 * are presigned, never anonymous. Returns {url, thumbUrl} canonical URLs.
 */
export async function storeMessagePhoto(buffer, originalName, mime) {
  const err = validateSocialFile(mime, buffer.length, 1);
  if (err) throw new Error(err);
  const original = await storeUploadPrivate(buffer, originalName, mime, SOCIAL_SHOP);
  let thumbUrl = null;
  try {
    const thumb = await sharp(buffer, { animated: false })
      .rotate()
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: 70 })
      .toBuffer();
    const thumbKey = `${original.key}.thumb.webp`;
    await putObjectBufferPrivate(HUB_PRIVATE_BUCKET, thumbKey, thumb, "image/webp");
    thumbUrl = privateObjectUrl(SOCIAL_SHOP, HUB_PRIVATE_BUCKET, thumbKey);
  } catch (error) {
    logger.warn(`[SocialMedia] DM thumb failed (${originalName}): ${error.message}`);
  }
  return { url: original.url, thumbUrl };
}

/**
 * Store a voice-note audio file: immediate-send like DM photos (no
 * staging, no thumbnail — durationMs rides the message row). Throws
 * user-facing errors.
 */
export async function storeMessageAudio(buffer, originalName, mime) {
  if (!ALLOWED_AUDIO_MIME.has(mime)) {
    const ext = String(originalName || "").split(".").pop()?.toLowerCase();
    const extMap = {
      mp3: "audio/mpeg",
      m4a: "audio/mp4",
      aac: "audio/aac",
      ogg: "audio/ogg",
      wav: "audio/wav",
      webm: "audio/webm",
      flac: "audio/flac",
    };
    if (ext && extMap[ext]) {
      mime = extMap[ext];
    } else if (buffer?.length >= 4) {
      if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) mime = "audio/mpeg";
      else if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) mime = "audio/mpeg";
      else if (buffer[0] === 0x4f && buffer[1] === 0x67 && buffer[2] === 0x67 && buffer[3] === 0x53) mime = "audio/ogg";
      else if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46) mime = "audio/wav";
      else if (buffer.length >= 12 && buffer.toString("utf8", 4, 8) === "ftyp") mime = "audio/mp4";
    }
  }
  if (!ALLOWED_AUDIO_MIME.has(mime)) {
    throw new Error("Only MP3, M4A, OGG, WAV, WebM or AAC voice notes.");
  }
  // Songs ride the same path (kind=audio): typical MP3s 4-15MB — the old
  // 8MB cap made the client's 100%-then-error retry ladder inevitable.
  if (buffer.length > 30 * 1024 * 1024) {
    throw new Error("Audio must be under 30MB.");
  }
  if (buffer.length <= 0) throw new Error("Empty file.");
  const stored = await storeUploadPrivate(buffer, originalName, mime, SOCIAL_SHOP);
  return { url: stored.url };
}

const ALLOWED_FILE_MIME = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/pdf",
]);

/**
 * Store a document attachment (kind=file, e.g. the 2000-char overflow
 * "send as .txt" flow). Immediate-send like audio — no staging, no thumbs.
 */
export async function storeMessageFile(buffer, originalName, mime) {
  if (!ALLOWED_FILE_MIME.has(mime)) {
    throw new Error("Only TXT, MD, CSV, JSON or PDF files.");
  }
  if (buffer.length > 8 * 1024 * 1024) {
    throw new Error("File must be under 8MB.");
  }
  if (buffer.length <= 0) throw new Error("Empty file.");
  const stored = await storeUploadPrivate(buffer, originalName, mime, SOCIAL_SHOP);
  return { url: stored.url };
}

/** Attach staged uploads to a post (ownership-checked). Call inside the post tx. */
export async function attachStagedMedia(tx, mediaIds, postId, profileId) {
  const items = normalizeMediaInput(mediaIds);
  if (items.length === 0) return [];
  const rows = await tx
    .select({ id: socialPostMedia.id })
    .from(socialPostMedia)
    .where(
      and(
        inArray(
          socialPostMedia.id,
          items.map((it) => it.id),
        ),
        eq(socialPostMedia.profileId, profileId),
        isNull(socialPostMedia.postId),
      ),
    );
  const found = new Set(rows.map((r) => r.id));
  const valid = items.filter((it) => found.has(it.id));
  for (const it of valid) {
    await tx
      .update(socialPostMedia)
      .set({ postId, spoiler: it.spoiler })
      .where(eq(socialPostMedia.id, it.id));
  }
  return valid.map((it) => it.id);
}

/**
 * Attach staged uploads to a story (ownership-checked). Mirror of
 * attachStagedMedia: staged = post_id NULL AND story_id NULL, so a file
 * can back exactly one surface. Call inside the story tx.
 */
export async function attachStagedStoryMedia(tx, mediaIds, storyId, profileId) {
  const items = normalizeMediaInput(mediaIds);
  if (items.length === 0) return [];
  const rows = await tx
    .select({ id: socialPostMedia.id })
    .from(socialPostMedia)
    .where(
      and(
        inArray(
          socialPostMedia.id,
          items.map((it) => it.id),
        ),
        eq(socialPostMedia.profileId, profileId),
        isNull(socialPostMedia.postId),
        isNull(socialPostMedia.storyId),
      ),
    );
  const found = new Set(rows.map((r) => r.id));
  const valid = items.filter((it) => found.has(it.id));
  for (const it of valid) {
    await tx
      .update(socialPostMedia)
      .set({ storyId, spoiler: it.spoiler })
      .where(eq(socialPostMedia.id, it.id));
  }
  return valid.map((it) => it.id);
}
