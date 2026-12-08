// Shared destructive-cleanup helpers for social content: storage purge +
// anon-feed cache bust. Used by the admin moderation routes and by
// Discord-style group-room deletes (same burn-down semantics).
import { and, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import {
  HUB_MEDIA_BUCKET,
  HUB_PRIVATE_BUCKET,
  deleteObjectByKey,
  deleteAsset,
} from "./media-store.service.js";
import { mediaAssets } from "../db/schema.js";
import { cacheService } from "./cache.service.js";
import { logger } from "../utils/logger.js";

/**
 * Best-effort storage purge: resolves each URL to (bucket, key) over the
 * hub buckets, deletes original + thumb, then the bookkeeping asset row.
 * Never throws — cleanup must not break the caller's response.
 */
export async function purgeMediaUrls(urls) {
  for (const url of urls) {
    if (!url) continue;
    try {
      let bucket = null;
      let key = null;
      for (const b of [HUB_MEDIA_BUCKET, HUB_PRIVATE_BUCKET]) {
        const idx = url.indexOf(`/${b}/`);
        if (idx >= 0) {
          bucket = b;
          key = url.slice(idx + b.length + 2);
          break;
        }
      }
      if (!bucket || !key) {
        // Unknown layout: fall back to the asset row (public bucket path).
        const assetRows = await db
          .select({ id: mediaAssets.id, key: mediaAssets.key })
          .from(mediaAssets)
          .where(and(eq(mediaAssets.url, url), eq(mediaAssets.shopId, "hub")))
          .limit(1);
        if (assetRows[0]) {
          await deleteAsset("hub", assetRows[0].id);
          await deleteObjectByKey(HUB_MEDIA_BUCKET, `${assetRows[0].key}.thumb.webp`);
          continue;
        }
        logger.warn(`[media-purge] skipped (unresolvable key): ${url.slice(0, 80)}`);
        continue;
      }
      await deleteObjectByKey(bucket, key);
      await deleteObjectByKey(bucket, `${key}.thumb.webp`);
      // Bookkeeping row (scope 'hub' covers every social upload).
      await db.delete(mediaAssets).where(and(eq(mediaAssets.url, url), eq(mediaAssets.shopId, "hub")));
    } catch (error) {
      logger.warn(`[media-purge] failed (${url.slice(0, 80)}): ${error.message}`);
    }
  }
}

/** Best-effort: evict cached anon feed pages pointing at deleted rows. */
export async function bustAnonFeedCache() {
  try {
    await cacheService.invalidatePattern("social:feed:anon:*");
  } catch {
    /* best-effort */
  }
}
