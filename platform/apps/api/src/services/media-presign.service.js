// src/services/media-presign.service.js
//
// Private-media read gate (SECURITY-ASSESSMENT Finding 1). Message media
// lives in HUB_PRIVATE_BUCKET, which has NO anonymous read policy — the
// only access path is a SigV4 presigned GET. Every read surface (DM and
// room history mappers, RT fan frames) pushes its canonical public-host
// URL through presignMediaUrl() right before it leaves this process:
//
//   canonical row:    https://media.artemify.cloud/hub-private/uploads/...
//   client receives:  https://media.artemify.cloud/hub-private/uploads/...
//                     ?X-Amz-Algorithm=...&X-Amz-Expires=86400&...&X-Amz-Signature=...
//
// Presigned URLs are issued against the PUBLIC media host (mediaPublicBase)
// because SigV4 signs the Host header — Traefik passes that host through to
// MinIO unchanged, so the signature stays valid from the browser. Signatures
// live 24h; each signature is Redis-cached for 1h so page renders don't pay
// an SDK round-trip per row (viewers of the same message share one URL —
// authorization already happened on the message DTO path).
//
// Best-effort + fail-open by design: if signing breaks, the canonical URL
// goes out as-is (403 from MinIO for private objects) — chat text keeps
// flowing; the failure is logged loudly. Public-bucket URLs pass through
// untouched (parser only claims hub-private objects).
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {redisClient } from "./cache.service.js";
import { HUB_PRIVATE_BUCKET, mediaPublicBase } from "../config/shop-settings.js";
import { logger } from "../utils/logger.js";
const PRESIGN_TTL_SECONDS = 24 * 60 * 60; // 24h validity for the signature
const PRESIGN_CACHE_TTL_SECONDS = 60 * 60; // redis memo window (≤ signature)
const PRESIGN_CACHE_PREFIX = "mp:sig:";
const ALLOWED_RESIGN_TTL = 24 * 3600; // Max TTL re-issue guard

export function presignTtlSeconds() {
  return PRESIGN_TTL_SECONDS;
}

let cachedClient = null;
let cachedEndpoint = "";

function signClient() {
  const endpoint =
    mediaPublicBase() ||
    process.env.MINIO_ENDPOINT ||
    "http://minio-lb:9000";
  if (cachedClient && cachedEndpoint === endpoint) return cachedClient;
  cachedClient = new S3Client({
    endpoint,
    region: "us-east-1",
    credentials: {
      accessKeyId: process.env.MINIO_ROOT_USER || "",
      secretAccessKey: process.env.MINIO_ROOT_PASSWORD || "",
    },
    forcePathStyle: true,
  });
  cachedEndpoint = endpoint;
  return cachedClient;
}

/**
 * Parse a canonical (or previously-signed) media URL. Returns {bucket, key}
 * ONLY for objects inside HUB_PRIVATE_BUCKET — everything else (feed media,
 * avatars, commerce buckets, garbage, empty strings) is passed through by
 * presignMediaUrl without touching MinIO.
 */
export function parsePrivateMediaUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.startsWith("http")) return null;
  const url = rawUrl.replace(/[?#].*$/, "").replace(/\/+$/, "");
  const marker = `/${HUB_PRIVATE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const key = url.slice(idx + marker.length);
  if (!key || key.includes("../")) return null;
  return { bucket: HUB_PRIVATE_BUCKET, key };
}

/** Single authoritative swap: private → presigned; anything else → as-is. */
export async function presignMediaUrl(rawUrl) {
  const parsed = parsePrivateMediaUrl(rawUrl || "");
  if (!parsed) return rawUrl || "";
  const cacheKey = `${PRESIGN_CACHE_PREFIX}${parsed.bucket}/${parsed.key}`;
  try {
    const hit = await redisClient.get(cacheKey);
    if (hit) return hit;
  } catch {
    /* cache advisory — sign below */
  }
  try {
    const command = new GetObjectCommand({ Bucket: parsed.bucket, Key: parsed.key });
    const signed = await getSignedUrl(signClient(), command, {
      expiresIn: ALLOWED_RESIGN_TTL,
    });
    try {
      await redisClient.setex(cacheKey, PRESIGN_CACHE_TTL_SECONDS, signed);
    } catch {
      /* cache advisory */
    }
    return signed;
  } catch (error) {
    logger.error(
      `[presign] FAILED for ${parsed.bucket}/${parsed.key} (canonical sent un-signed; likely 403): ${error?.message || error}`,
    );
    return rawUrl || "";
  }
}

/** Pair swap for message rows (canonical url + thumbUrl). */
export async function presignMediaPair(url, thumbUrl) {
  const signedUrl = await presignMediaUrl(url);
  const signedThumb = await presignMediaUrl(thumbUrl);
  return { url: signedUrl, thumbUrl: signedThumb };
}
