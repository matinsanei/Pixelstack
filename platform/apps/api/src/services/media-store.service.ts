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

const MINIO_ENDPOINT = process.env.MINIO_ENDPOINT || 'http://minio-lb:9000';

function s3() {
  return new S3Client({
    endpoint: MINIO_ENDPOINT,
    region: 'us-east-1',
    credentials: {
      accessKeyId: process.env.MINIO_ROOT_USER || 'minioadmin',
      secretAccessKey: process.env.MINIO_ROOT_PASSWORD || 'minio_secure_password_2025',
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

const SAFE_NAME = /[^a-zA-Z0-9._-]/g;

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

export async function listAssets(shopId: string, limit = 100, offset = 0) {
  return db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.shopId, shopId))
    .orderBy(desc(mediaAssets.createdAt))
    .limit(Math.min(limit, 200))
    .offset(Math.max(offset, 0));
}

export async function deleteAsset(shopId: string, id: string): Promise<boolean> {
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, id), eq(mediaAssets.shopId, shopId)))
    .limit(1);
  const row = rows[0];
  if (!row) return false;
  const bucket = mediaBucket(shopId);
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket, Key: row.key }));
  } catch (err: any) {
    logger.warn(`[MediaStore] object delete failed (row still removed): ${err?.message || err}`);
  }
  const { sql } = await import('drizzle-orm');
  await db.execute(sql`DELETE FROM media_assets WHERE id = ${id}::uuid AND shop_id = ${shopId}`);
  return true;
}
