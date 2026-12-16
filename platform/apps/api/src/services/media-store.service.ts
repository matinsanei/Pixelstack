// src/services/media-store.service.ts
//
// Tenant media library backend: upload/list/delete seller assets in the
// shop's own MinIO bucket, tracked in `media_assets` (shop-scoped).
// Sellers NEVER touch Strapi — this is their entire media world: a grid,
// an upload button, and copy-URL. Buckets are auto-created on first upload
// with public-download policy (same as the minio-setup job does for core
// buckets), so onboarding a shop needs zero ops.
import { S3Client, PutObjectCommand, DeleteObjectCommand, HeadBucketCommand, CreateBucketCommand, PutBucketPolicyCommand } from '@aws-sdk/client-s3';
import { db } from '../config/drizzle.js';
import { hubApplications, mediaAssets } from '../db/schema.js';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { currentShopId, mediaBucket, mediaPublicBase } from '../config/shop-settings.js';

/**
 * Media quota: 10 GiB per ACCOUNT EMAIL across all their shops (env
 * MEDIA_QUOTA_BYTES overrides, paid tiers raise it later). Accounted from
 * `media_assets.size` (DB-tracked, survives bucket drift). Shops with no
 * application (legacy default) fall back to per-shop accounting.
 */
export function mediaQuotaBytes(): number {
  const raw = parseInt(process.env.MEDIA_QUOTA_BYTES || "", 10);
  if (Number.isInteger(raw) && raw > 0) return raw;
  return 10 * 1024 * 1024 * 1024;
}

/** Pure math (unit-tested): would `incoming` overflow `quota`? */
export function quotaExceeded(usedBytes: number, incomingBytes: number, quotaBytes: number): boolean {
  return usedBytes + incomingBytes > quotaBytes;
}

/** Shop slugs owned by an account email (live applications). */
export async function shopsOfEmail(email: string): Promise<string[]> {
  const rows = await db
    .select({ slug: hubApplications.slug })
    .from(hubApplications)
    .where(
      and(
        eq(hubApplications.contactEmail, String(email || "").toLowerCase()),
        ne(hubApplications.status, "rejected"),
      ),
    );
  return rows.map((r) => r.slug);
}

/** Total stored bytes across all shops of an email (or one shop fallback). */
export async function mediaUsageBytes(slugs: string[]): Promise<number> {
  if (slugs.length === 0) return 0;
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${mediaAssets.size}), 0)::bigint` })
    .from(mediaAssets)
    .where(inArray(mediaAssets.shopId, slugs));
  return Number(row?.total || 0);
}

/** Emails holding a live application for this shop (usually one). */
export async function ownerEmailsOfShop(shopId: string): Promise<string[]> {
  const rows = await db
    .select({ email: hubApplications.contactEmail })
    .from(hubApplications)
    .where(
      and(
        eq(hubApplications.slug, shopId),
        ne(hubApplications.status, "rejected"),
      ),
    )
    .limit(5);
  return [...new Set(rows.map((r) => r.email))];
}

/**
 * Enforce the quota BEFORE buffering to S3. Throws a user-facing error the
 * upload endpoint surfaces as 413.
 */
export async function assertMediaQuota(shopId: string, incomingBytes: number): Promise<{ used: number; quota: number }> {
  const quota = mediaQuotaBytes();
  const emails = await ownerEmailsOfShop(shopId);
  let slugs = [shopId];
  if (emails.length > 0) {
    const all = new Set<string>();
    for (const email of emails) {
      for (const s of await shopsOfEmail(email)) all.add(s);
    }
    if (all.size > 0) slugs = [...all];
  }
  const used = await mediaUsageBytes(slugs);
  if (quotaExceeded(used, incomingBytes, quota)) {
    throw new Error(
      `Media quota exceeded (${formatBytes(used)} of ${formatBytes(quota)} used across your shops). Delete unused files or upgrade your plan.`,
    );
  }
  return { used, quota };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u += 1;
  }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${units[u]}`;
}

// ── Social bucket isolation (SECURITY-ASSESSMENT findings 1 + 2) ─────
// Three families of storage, three buckets:
//   • commerce/seller  → shop bucket (saleor-media / saleor-media-<shop>)
//   • social PUBLIC    → HUB_MEDIA_BUCKET (feed posts, avatars, covers)
//   • social PRIVATE   → HUB_PRIVATE_BUCKET (DM/room photo, voice, files)
// The private bucket has NO anonymous policy — reads go through short-lived
// presigned GETs (media-presign.service.js). Both are auto-created here so
// no manual ops step is needed. Constants live in shop-settings (config
// layer) so the presigner can import them without pulling in the DB.
import { HUB_MEDIA_BUCKET, HUB_PRIVATE_BUCKET } from '../config/shop-settings.js';
export { HUB_MEDIA_BUCKET, HUB_PRIVATE_BUCKET };

const MINIO_ENDPOINT = process.env.MINIO_ENDPOINT || 'http://minio-lb:9000';

function s3() {
  const accessKeyId = process.env.MINIO_ROOT_USER;
  const secretAccessKey = process.env.MINIO_ROOT_PASSWORD;
  if (!accessKeyId || !secretAccessKey) {
    throw new Error('MINIO_ROOT_USER and MINIO_ROOT_PASSWORD must be configured');
  }
  return new S3Client({
    endpoint: MINIO_ENDPOINT,
    region: 'us-east-1',
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true,
  });
}

const PUBLIC_READ_POLICY = (bucket: string) =>
  JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${bucket}/*`],
      },
    ],
  });

async function ensureBucket(bucket: string): Promise<void> {
  const client = s3();
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    return;
  } catch {
    /* missing — create below */
  }
  await client.send(new CreateBucketCommand({ Bucket: bucket }));
  await client.send(
    new PutBucketPolicyCommand({ Bucket: bucket, Policy: PUBLIC_READ_POLICY(bucket) }),
  );
  logger.info(`[MediaStore] bucket created + public: ${bucket}`);
}

/** Private buckets: create WITHOUT any bucket policy — anonymous reads are
 * rejected; presigned URLs are the only access path. */
export async function ensurePrivateBucket(bucket: string): Promise<void> {
  const client = s3();
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    return;
  } catch {
    /* missing — create below */
  }
  await client.send(new CreateBucketCommand({ Bucket: bucket }));
  logger.info(`[MediaStore] bucket created + private: ${bucket}`);
}

const SAFE_NAME = /[^a-zA-Z0-9._-]/g;

/** Low-level put for derived objects (thumbnails). Bucket auto-created
 * (public policy variant — social thumbs land in the PUBLIC hub bucket). */
export async function putObjectBuffer(bucket: string, key: string, buffer: Buffer, mime: string): Promise<void> {
  await ensureBucket(bucket);
  await s3().send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: buffer, ContentType: mime }),
  );
}

/** Low-level put for derived objects in a PRIVATE bucket (DM thumbs). */
export async function putObjectBufferPrivate(bucket: string, key: string, buffer: Buffer, mime: string): Promise<void> {
  await ensurePrivateBucket(bucket);
  await s3().send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: buffer, ContentType: mime }),
  );
}

/** Public URL for an object (same shape as storeUpload URLs). */
export function publicObjectUrl(shopId: string, bucket: string, key: string): string {
  return `${mediaPublicBase(shopId).replace(/\/$/, "")}/${bucket}/${key}`;
}

export interface StoredAsset {
  id: string;
  key: string;
  url: string;
  mime: string | null;
  size: number;
}

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/svg+xml',
  'video/mp4',
  'video/webm',
]);

// Audio + text-file mimes that must pass through storeUploadPrivate only
// (social voice notes, songs and document attachments). Public/commerce
// uploads stay image/video so sellers can't pollute their library with
// audio. The social layer pre-validates with its own stricter lists;
// this is just the private bucket's pass-through gate. Keep the audio
// aliases in sync with social-media.service ALLOWED_AUDIO_MIME —
// browsers disagree on mp3/m4a/wav labels and a valid upload 400'ing on
// a mismatch is unacceptable UX.
const ALLOWED_PRIVATE_MEDIA = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/ogg',
  'application/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/webm',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
  'audio/x-aac',
  'audio/flac',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/pdf',
]);

export async function storeUpload(
  buffer: Buffer,
  originalName: string,
  mime: string,
  shopId?: string,
): Promise<StoredAsset> {
  const shop = shopId || currentShopId();
  if (!ALLOWED_MIME.has(mime)) {
    throw new Error(`File type not allowed: ${mime}`);
  }
  if (buffer.length > 20 * 1024 * 1024) {
    throw new Error('File exceeds the 20MB limit');
  }
  await assertMediaQuota(shop, buffer.length);
  const bucket = mediaBucket(shop);
  await ensureBucket(bucket);
  const stem = (originalName.split('/').pop() || 'upload').replace(SAFE_NAME, '_').slice(0, 80) || 'upload';
  const key = `uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${stem}`;
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mime,
    }),
  );
  const url = `${mediaPublicBase(shop).replace(/\/$/, '')}/${bucket}/${key}`;
  const [row] = await db
    .insert(mediaAssets)
    .values({ shopId: shop, key, url, mime, size: buffer.length })
    .returning();
  if (!row) throw new Error('Media row insert failed');
  return { id: row.id, key, url, mime: row.mime, size: row.size ?? buffer.length };
}

/** Object URL for PRIVATE buckets — never fetched anonymously; the presign
 * service rewrites these into short-lived signed URLs on every read path. */
export function privateObjectUrl(shopId: string, bucket: string, key: string): string {
  return `${mediaPublicBase(shopId).replace(/\/$/, "")}/${bucket}/${key}`;
}

/**
 * Store a conversation-private upload (DM photo/voice/file). Mirrors
 * storeUpload exactly — validation, quota, DB row — but writes to
 * HUB_PRIVATE_BUCKET (no anonymous read policy) and records the canonical
 * public-host URL for later presigning. Keep in lockstep with storeUpload.
 */
export async function storeUploadPrivate(
  buffer: Buffer,
  originalName: string,
  mime: string,
  shopId?: string,
): Promise<StoredAsset> {
  const shop = shopId || currentShopId();
  if (!ALLOWED_MIME.has(mime) && !ALLOWED_PRIVATE_MEDIA.has(mime)) {
    throw new Error(`File type not allowed: ${mime}`);
  }
  if (buffer.length > 40 * 1024 * 1024) {
    throw new Error('File exceeds the 40MB limit');
  }
  await assertMediaQuota(shop, buffer.length);
  const bucket = HUB_PRIVATE_BUCKET;
  await ensurePrivateBucket(bucket);
  const stem = (originalName.split('/').pop() || 'upload').replace(SAFE_NAME, '_').slice(0, 80) || 'upload';
  const key = `uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${stem}`;
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mime,
    }),
  );
  const url = `${mediaPublicBase(shop).replace(/\/$/, '')}/${bucket}/${key}`;
  const [row] = await db
    .insert(mediaAssets)
    .values({ shopId: shop, key, url, mime, size: buffer.length })
    .returning();
  if (!row) throw new Error('Media row insert failed');
  return { id: row.id, key, url, mime: row.mime, size: row.size ?? buffer.length };
}

/**
 * Store a social PUBLIC upload into the dedicated hub bucket — same
 * validation/quota/DB-row flow as storeUpload, bucket = HUB_MEDIA_BUCKET.
 * Feed posts, avatars and covers must NOT mix with commerce sellers'
 * objects (blast-radius isolation).
 */
export async function storeUploadSocial(
  buffer: Buffer,
  originalName: string,
  mime: string,
  shopId?: string,
): Promise<StoredAsset> {
  const shop = shopId || currentShopId();
  if (!ALLOWED_MIME.has(mime)) {
    throw new Error(`File type not allowed: ${mime}`);
  }
  if (buffer.length > 20 * 1024 * 1024) {
    throw new Error('File exceeds the 20MB limit');
  }
  await assertMediaQuota(shop, buffer.length);
  const bucket = HUB_MEDIA_BUCKET;
  await ensureBucket(bucket);
  const stem = (originalName.split('/').pop() || 'upload').replace(SAFE_NAME, '_').slice(0, 80) || 'upload';
  const key = `uploads/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${stem}`;
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mime,
    }),
  );
  const url = `${mediaPublicBase(shop).replace(/\/$/, '')}/${bucket}/${key}`;
  const [row] = await db
    .insert(mediaAssets)
    .values({ shopId: shop, key, url, mime, size: buffer.length })
    .returning();
  if (!row) throw new Error('Media row insert failed');
  return { id: row.id, key, url, mime: row.mime, size: row.size ?? buffer.length };
}

export async function listAssets(shopId: string, limit = 100, offset = 0) {
  return db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.shopId, shopId))
    .orderBy(desc(mediaAssets.createdAt))
    .limit(Math.min(limit, 200))
    .offset(Math.max(offset, 0));
}

/**
 * Delete one object by bucket+key directly (no DB row). Used by moderation
 * purges to remove derived variants (e.g. thumbs) whose rows do not exist.
 * Missing keys are S3 no-ops and count as deleted.
 */
export async function deleteObjectByKey(bucket: string, key: string): Promise<boolean> {
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err: any) {
    logger.warn(`[MediaStore] object-by-key delete failed: ${err?.message || err}`);
    return false;
  }
}

export async function deleteAsset(shopId: string, id: string): Promise<boolean> {
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.shopId, shopId)))
    .limit(1);
  const row = rows[0];
  if (!row) return false;
  const urlPath = (row.url || '').split(/[?#]/, 1)[0] || '';
  const bucket = urlPath.endsWith(`/${HUB_PRIVATE_BUCKET}/${row.key}`)
    ? HUB_PRIVATE_BUCKET
    : urlPath.endsWith(`/${HUB_MEDIA_BUCKET}/${row.key}`)
      ? HUB_MEDIA_BUCKET
      : mediaBucket(shopId);
  const client = s3();
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: row.key }));
  } catch (err: any) {
    logger.warn(`[MediaStore] object delete failed (row still removed): ${err?.message || err}`);
  }
  const { sql } = await import('drizzle-orm');
  await db.execute(sql`DELETE FROM media_assets WHERE id = ${id}::uuid AND shop_id = ${shopId}`);
  return true;
}
