// src/api/webhook.routes.js
import express from 'express';
import crypto from 'crypto';
import { saleorDbFor } from '../config/saleor-db.js';
import { listShops } from '../config/shops.js';
import { clearLayoutCache } from '../services/layout.service.js';
import { cacheService } from '../services/cache.service.js';
import { logger } from '../utils/logger.js';
import { getSecret } from '../services/secret-store.service.js';
import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { runAsShop } from '../core/tenant-scope.js';

const router = express.Router();

// Cache-invalidation fetches (Next.js/Varnish) are best-effort: never let a
// hung internal service block the webhook response. Hard 5s timeout + abort.
async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function verifyWebhookSignature(req, res, next) {
  // Fleet: each shop's engine signs with its own secret. Try every
  // configured shop (timing-safe per candidate); the match identifies the
  // shop — unknown senders are rejected, never default-routed.
  // `?shop=<id>` short-circuits the loop when the engine is configured
  // with the query-param target URL.
  const hinted = typeof req.query.shop === 'string' ? req.query.shop : null;
  const shops = hinted
    ? listShops().filter((s) => s.id === hinted)
    : listShops();
  const signature = req.headers['saleor-signature'] || req.headers['x-saleor-signature'];
  if (!signature) {
    return res.status(401).json({ error: 'Missing signature' });
  }

  // HMAC signature verification
  // Saleor signs raw HTTP body bytes, not JSON.stringify(req.body)
  const rawBody = req.body; // express.raw middleware attaches raw body to req.body
  for (const shop of shops.length ? shops : listShops()) {
    const secret = getSecret(shop.webhookSecretKey);
    if (!secret) continue;
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      req.shopId = shop.id;
      // Phase-1 multi-tenancy: webhooks run outside HTTP tenant context.
      // Establish the shop in AsyncLocalStorage so downstream queries
      // (carts sweep, layout purge) hit the RIGHT shop under RLS —
      // without this they would silently see zero rows as app_user.
      return runAsShop(shop.id, () => next());
    }
  }
  const anyConfigured = listShops().some((s) => getSecret(s.webhookSecretKey));
  if (!anyConfigured) {
    return res.status(500).json({ error: 'Webhook secret not configured' });
  }
  return res.status(401).json({ error: 'Invalid signature' });
}

router.post('/refresh-products-view', verifyWebhookSignature, async (req, res) => {
  try {
    // Fleet: refresh the FIRING shop's views (identified by webhook HMAC),
    // never the default pool blindly.
    await saleorDbFor(req.shopId).execute(
      `REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view`
    );
    logger.info(`✅ Materialized view refreshed via webhook [${req.shopId}]`);
    res.sendStatus(200);
  } catch (error) {
    logger.error('❌ Failed to refresh view', error);
    res.sendStatus(500);
  }
});

// ── Saleor Webhook: Unified (Product + Promotion) ──────────────────────────
// Single webhook — handles BOTH product and promotion price changes.
// Saleor does NOT emit product_updated when a promotion is created/deleted —
// it only updates product_productvariantchannellisting.discounted_price_amount
// via Celery. This unified handler covers both, so ONE webhook is enough.
//
// Set up in Saleor Dashboard (ONE webhook only):
//   Webhooks → Create webhook
//   Target URL: http://custom-api:3000/api/webhooks/saleor/product
//   Events: product_created, product_updated, product_deleted,
//           promotion_created, promotion_updated, promotion_deleted,
//           promotion_started, promotion_ended
//   Secret: SALEOR_WEBHOOK_SECRET
// Work: heal stale discounted rows → REFRESH CONCURRENTLY views → purge
// L1/L2 + Varnish + Next.js ISR. The 5-min cron (saleor-views-refresh) is the
// last-resort safety net even if the webhook is missed.

// ── Enterprise Cart Staleness Invalidation ─────────────────────────────────
// When Saleor fires a price-change event, ALL active carts that have a cached
// saleorCheckoutId must have their fingerprint cleared. This ensures the next
// POST /payments/checkout call rebuilds the Saleor checkout from scratch with
// current prices — preventing any amount mismatch between gateway charge and
// what Saleor expects at checkoutComplete.
//
// SCALE DESIGN (works correctly at 1M+ carts):
//
//  1. INDEXES (see migration 20260914-cart-checkout-indexes.sql):
//     - GIN index on metadata:   fast `metadata ? 'saleorCheckoutId'` check
//     - Partial B-tree on last_activity WHERE metadata ? 'saleorCheckoutId':
//       narrows the scan to only "hot" carts (few % of table at any time)
//
//  2. DEBOUNCE (Redis, 10 seconds):
//     Multiple webhooks fired by bulk price updates (e.g. 200-product import)
//     collapse into a single UPDATE instead of hammering the DB 200× in one
//     second. First webhook runs immediately; subsequent ones within the window
//     are no-ops (the first already cleared the checkouts).
//     10 s window: safe for our checkout flow (user has to click "Pay" anyway).
//
//  3. SCOPE: only carts active in the last 24 h with a cached checkout.
//     At steady state this is a tiny fraction of total carts (typically <1%).
//     Old/abandoned carts are never touched.
//
//  4. SAFETY: carts of users who just paid are excluded to prevent their
//     order-confirmation page from appearing broken.

const INVALIDATION_DEBOUNCE_TTL = 10; // seconds

// Phase-1 multi-tenancy: the debounce is PER SHOP. A global key would let
// one shop's price-burst suppress another shop's invalidation for 10s.
export function invalidationDebounceKey(shopId) {
  return `cart:checkout:invalidating:${shopId || 'global'}`;
}

async function invalidateStaleCheckouts(source, shopId) {
  const key = invalidationDebounceKey(shopId);
  try {
    // Debounce: if another invalidation ran in the last 10 s, skip.
    // NX = only set if key does NOT exist (atomic test-and-set).
    const { redisClient } = await import('../services/cache.service.js');
    const acquired = await redisClient.set(
      key, source, 'EX', INVALIDATION_DEBOUNCE_TTL, 'NX'
    ).catch(() => '1'); // Redis down → proceed (fail-open, never block payment)

    if (!acquired) {
      logger.info(`[Saleor Webhook:${source}] Cart invalidation debounced — already ran within last ${INVALIDATION_DEBOUNCE_TTL}s`);
      return 0;
    }

    // Use rowCount instead of RETURNING id — no need to transfer row IDs,
    // and skips building the result set server-side (cheaper at scale).
    const result = await db.execute(sql`
      UPDATE carts
      SET
        -- Remove cached checkout keys so the next payment/checkout call
        -- creates a fresh Saleor checkout at current (post-change) prices.
        metadata = metadata
          - 'saleorCheckoutId'
          - 'saleorCheckoutFingerprint',
        updated_at = now()
      WHERE
        -- Hits idx_carts_has_saleor_checkout (partial index, tiny % of table)
        metadata ? 'saleorCheckoutId'
        -- Only carts active in the last 24 h (index predicate already applies;
        -- this clause further trims the scan, is always fast on the partial index).
        AND last_activity > now() - interval '24 hours'
        -- Safety guard: never touch a cart belonging to a user whose paid/
        -- in-flight order was created in the last 2 hours. This prevents the
        -- order-success page from losing its cart context if the admin happens
        -- to update a product price right after a purchase.
        AND NOT EXISTS (
          SELECT 1 FROM orders o
          WHERE o.user_id = carts.user_id
            AND o.payment_status IN ('paid', 'processing')
            AND o.created_at > now() - interval '2 hours'
        )
    `);

    // pg driver exposes affected rows as rowCount (number), not rows array
    const count = result.rowCount ?? result.rows?.length ?? 0;
    if (count > 0) {
      logger.warn(`[Saleor Webhook:${source}] 🛒 Invalidated Saleor checkout cache for ${count} active cart(s) — price change detected`);
    } else {
      logger.info(`[Saleor Webhook:${source}] No active carts with cached checkouts to invalidate`);
    }
    return count;
  } catch (err) {
    // Non-critical — log and continue. The checkout controller's fingerprint
    // check is the second line of defence: it detects stale checkouts even if
    // this invalidation failed.
    logger.error(`[Saleor Webhook:${source}] Cart invalidation error (non-critical): ${err.message}`);
    return 0;
  }
}


// Shared handler for product + promotion events (price correctness is critical)
async function handleSaleorPriceInvalidation(req, res, source) {
  try {
    const event = req.body?.event || req.headers['saleor-event'] || 'unknown';
    const product = req.body?.product || {};
    const productId = product.id;
    const productSlug = product.slug;

    // Log full payload structure for debugging (first few keys only)
    const bodyKeys = Object.keys(req.body || {});
    const productKeys = Object.keys(product);
    logger.info(`[Saleor Webhook:${source}] Event: ${event}, product: ${productSlug || productId}, body keys: [${bodyKeys}], product keys: [${productKeys}]`);
    if (productKeys.length === 0 && bodyKeys.length > 0) {
      logger.info(`[Saleor Webhook:${source}] Full payload (truncated): ${JSON.stringify(req.body).slice(0, 500)}`);
    }

    // 0. Self-heal stale discounted_price_amount (same as periodic cron)
    // If all promotions were deleted but Celery left discounted rows, fix them now
    // so the next REFRESH actually clears the discount instead of re-materializing it.
    try {
      const healed = await saleorDbFor(req.shopId).execute(`
        UPDATE product_productvariantchannellisting
        SET discounted_price_amount = price_amount
        WHERE discounted_price_amount IS DISTINCT FROM price_amount
          AND NOT EXISTS (SELECT 1 FROM discount_promotion LIMIT 1)
        RETURNING variant_id
      `);
      const n = healed.rowCount ?? healed.rows?.length ?? 0;
      if (n > 0) logger.warn(`[Saleor Webhook:${source}] Healed ${n} stale discounted rows`);
    } catch (e) {
      logger.debug(`[Saleor Webhook:${source}] heal skipped: ${e.message}`);
    }

    // 1. Refresh both materialized views (with proper error handling)
    try {
      await saleorDbFor(req.shopId).execute(`REFRESH MATERIALIZED VIEW CONCURRENTLY product_details_view`);
      logger.info('✅ product_details_view refreshed');
    } catch (err) {
      try {
        await saleorDbFor(req.shopId).execute(`REFRESH MATERIALIZED VIEW product_details_view`);
        logger.info('✅ product_details_view refreshed (fallback)');
      } catch (e2) {
        logger.error('❌ Failed to refresh product_details_view:', e2.message);
      }
    }
    try {
      await saleorDbFor(req.shopId).execute(`REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view`);
      logger.info('✅ products_search_view refreshed');
    } catch (err) {
      try {
        await saleorDbFor(req.shopId).execute(`REFRESH MATERIALIZED VIEW products_search_view`);
        logger.info('✅ products_search_view refreshed (fallback)');
      } catch (e2) {
        logger.error('❌ Failed to refresh products_search_view:', e2.message);
      }
    }

    // 1b. ── ENTERPRISE: Invalidate all active carts with stale Saleor checkouts ──
    // Must run BEFORE Next.js revalidation so by the time the frontend re-renders,
    // any subsequent checkout attempt will use fresh Saleor pricing.
    // req.shopId is set by verifyWebhookSignature (per-shop HMAC); the ALS
    // context wraps the whole chain, so the RLS-scoped sweep hits this shop.
    await invalidateStaleCheckouts(source, req.shopId);

    // 2. Clear layout cache (Redis) for the specific product or all —
    // scoped to THIS shop (clearLayoutCache without shopId would fall back
    // to the ALS default and purge the wrong shop).
    if (productSlug) {
      await clearLayoutCache(productSlug, req.shopId);
    } else {
      await clearLayoutCache(undefined, req.shopId);
    }
    logger.debug('✅ Layout cache cleared');

    // 3. Clear multi-tier cache (L1 + L2) — scoped to this shop's channel so
    // one shop's product webhook doesn't nuke every shop's product cache.
    // (Route-cache keys carry :s:<shop>: — purged via clearLayoutCache.)
    await purgePriceCaches(source, req.shopId, productSlug);

    logger.debug(`✅ [Saleor Webhook:${source}] Full cache invalidation complete`);
    res.json({ success: true, event, productSlug, source });
  } catch (error) {
    logger.error(`❌ [Saleor Webhook:${source}] Error:`, error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Purge every price-dependent cache layer for a shop (optionally one slug).
 * Exported so the 5-minute views-refresh cron can run the SAME purge as a
 * backstop when a webhook is missed (promotion events, variant-only edits,
 * delivery failures) — otherwise ISR/Varnish stay stale until TTL.
 */
export async function purgePriceCaches(source, shopId, productSlug, opts = {}) {
  // Purges never throw — a failed purge degrades to TTL expiry, it must
  // never break the webhook response or the cron cycle.
  //
  // opts.revalidateProducts=false (cron backstop): skip the 200-slug ISR
  // fan-out (600 POSTs/shop/cycle is a self-DDoS on a 5-minute cron).
  // Listing pages + Varnish BANs still cover every PDP within seconds.
  const revalidateProducts = opts.revalidateProducts !== false;
  try {
    const { getShop } = await import('../config/shops.js');
    const channel = getShop(shopId)?.channelSlug;
    await cacheService.invalidatePattern('product*');
  if (channel) {
    await cacheService.invalidatePattern(`product_details_v3_${channel}*`);
    await cacheService.invalidatePattern(`saleor:products:${channel}*`);
    await cacheService.invalidatePattern(`variant_products_v2_${channel}*`);
  } else {
    await cacheService.invalidatePattern('product_details*');
    await cacheService.invalidatePattern('products:detail*');
    await cacheService.invalidatePattern('variant_products_v2_*');
  }
  // Compare pages carry their own key space (never matched 'product*').
  await cacheService.invalidatePattern('compare:*');
  await cacheService.invalidatePattern('layout*');
  // Category nodes bake enriched featured-product prices into their cached
  // detail (600s TTL) — a price change must drop them too.
  try {
    const { clearCategoryCache } = await import('../services/category-tree.service.js');
    await clearCategoryCache(null, shopId);
  } catch (e) {
    logger.debug(`[Saleor Webhook:${source}] clearCategoryCache skipped: ${e.message}`);
  }
  try {
    const { multiTierInvalidate } = await import('../services/multi-tier-cache.service.js');
    await multiTierInvalidate('saleor:products*');
    await multiTierInvalidate('saleor:price*');
  } catch (e) {
    logger.debug(`[Saleor Webhook:${source}] multiTierInvalidate skipped: ${e.message}`);
  }
  logger.debug('✅ Multi-tier cache cleared');

  // 4. Revalidate Next.js ISR pages
  const NEXTJS_URL = process.env.NEXTJS_INTERNAL_URL || 'http://web-frontend:3000';
  // Fleet: revalidate secret is per-shop (the firing shop's CMS).
  const { cmsConfig: shopCms } = await import('../config/shop-settings.js');
  const REVALIDATE_SECRET = shopCms(shopId).revalidateSecret || process.env.REVALIDATE_SECRET || '';

  if (REVALIDATE_SECRET) {
      // Revalidate ALL product-related pages
      const locales = ['en', 'fa', ''];
      const pathsToRevalidate = ['/'];

      // Always revalidate all products listing pages (with and without locale)
      for (const locale of locales) {
        const prefix = locale ? `/${locale}` : '';
        pathsToRevalidate.push(`${prefix}/products`);
      }

      if (productSlug) {
        for (const locale of locales) {
          const prefix = locale ? `/${locale}` : '';
          pathsToRevalidate.push(`${prefix}/product/${productSlug}`);
        }
      } else if (revalidateProducts) {
        // Fetch all product slugs from the materialized view.
        // Skipped for the cron backstop (see opts above) — Varnish BANs
        // below already drop every cached PDP in one shot.
        //
        // Bulk imports fire one webhook PER product: without a debounce,
        // 200 products × 600 revalidates = a self-inflicted DDoS on the
        // storefront. First event in the window does the full fan-out;
        // the rest get listing pages + Varnish BANs (which cover every PDP).
        let fullFanout = true;
        try {
          const { redisClient: debounceRedis } = await import('../services/cache.service.js');
          const debounceKey = `webhook:fullfanout:${shopId}`;
          const acquired = await debounceRedis.set(debounceKey, '1', 'EX', 120, 'NX');
          fullFanout = acquired === 'OK';
          if (!fullFanout) {
            logger.info(`[Saleor Webhook:${source}] Full ISR fan-out debounced (60-120s window) — BANs still cover PDPs`);
          }
        } catch {
          /* debounce unavailable — do the full fan-out */
        }
        if (!fullFanout) {
          pathsToRevalidate.push('/sitemap.xml');
        } else try {
          const slugResult = await saleorDbFor(shopId).execute(
            `SELECT slug FROM product_details_view LIMIT 200`
          );
          const slugs = slugResult.rows?.map((r) => r.slug) || [];
          logger.info(`[Saleor Webhook:${source}] Revalidating ${slugs.length} product pages`);
          for (const locale of locales) {
            const prefix = locale ? `/${locale}` : '';
            for (const slug of slugs) {
              pathsToRevalidate.push(`${prefix}/product/${slug}`);
            }
          }
        } catch (err) {
          logger.error(`[Saleor Webhook:${source}] Failed to fetch slugs for revalidation:`, err.message);
        }
      }

      await Promise.allSettled(
        pathsToRevalidate.map(async (path) => {
          const url = `${NEXTJS_URL}/api/revalidate?secret=${REVALIDATE_SECRET}&path=${encodeURIComponent(path)}`;
          const r = await fetchWithTimeout(url, { method: 'POST' });
          logger.info(`[Saleor Webhook:${source}] Next.js revalidate ${path} → ${r.status}`);
        })
      );
    }

    // 5. Purge Varnish cache
    const VARNISH_URL = process.env.VARNISH_INTERNAL_URL || 'http://varnish:80';
    const varnishPurges = [
      fetchWithTimeout(`${VARNISH_URL}/`, { method: 'PURGE' }).then(r =>
        logger.info(`[Saleor Webhook:${source}] Varnish PURGE / → ${r.status}`)
      ),
      fetchWithTimeout(VARNISH_URL, {
        method: 'BAN',
        headers: { 'X-Ban-Pattern': '^/_next/data/' },
      }).then(r =>
        logger.info(`[Saleor Webhook:${source}] Varnish BAN _next/data → ${r.status}`)
      ),
      fetchWithTimeout(VARNISH_URL, {
        method: 'BAN',
        headers: { 'X-Ban-Pattern': '^/product' },
      }).then(r =>
        logger.info(`[Saleor Webhook:${source}] Varnish BAN /product → ${r.status}`)
      ),
      fetchWithTimeout(VARNISH_URL, {
        method: 'BAN',
        headers: { 'X-Ban-Pattern': '^/products' },
      }).then(r =>
        logger.info(`[Saleor Webhook:${source}] Varnish BAN /products → ${r.status}`)
      ),
      fetchWithTimeout(VARNISH_URL, {
        method: 'BAN',
        headers: { 'X-Ban-Pattern': '^/category' },
      }).then(r =>
        logger.info(`[Saleor Webhook:${source}] Varnish BAN /category → ${r.status}`)
      ),
      fetchWithTimeout(VARNISH_URL, {
        method: 'BAN',
        headers: { 'X-Ban-Pattern': '^/[a-z]{2}/category' },
      }).then(r =>
        logger.info(`[Saleor Webhook:${source}] Varnish BAN /:locale/category → ${r.status}`)
      ),
    ];
    if (productSlug) {
      const locales = ['en', 'fa'];
      for (const locale of locales) {
        varnishPurges.push(
          fetchWithTimeout(`${VARNISH_URL}/${locale}/product/${productSlug}`, { method: 'PURGE' }).then(r =>
            logger.info(`[Saleor Webhook:${source}] Varnish PURGE /${locale}/product/${productSlug} → ${r.status}`)
          )
        );
      }
    }
    await Promise.allSettled(varnishPurges);

    logger.debug(`✅ [Saleor Webhook:${source}] Full cache invalidation complete`);
  } catch (error) {
    logger.error(`❌ [Saleor Webhook:${source}] purgePriceCaches failed:`, error.message);
  }
}

router.post('/saleor/product', verifyWebhookSignature, async (req, res) => {
  return handleSaleorPriceInvalidation(req, res, 'product');
});

// Same handler — keep as alias so either URL works with a single webhook.
// You can point promotion events to the SAME /product URL; this alias exists
// only if you prefer a separate webhook URL for promotions.
router.post('/saleor/promotion', verifyWebhookSignature, async (req, res) => {
  return handleSaleorPriceInvalidation(req, res, 'promotion');
});

// Unified alias — ONE webhook can point here with ALL events if you prefer
router.post('/saleor', verifyWebhookSignature, async (req, res) => {
  return handleSaleorPriceInvalidation(req, res, 'unified');
});

// ── Internal admin endpoint: manual cart checkout invalidation ──────────────
// Use this endpoint when pricing changes happen OUTSIDE Saleor webhooks
// (e.g. bulk product imports via CSV, direct DB edits, or Saleor CLI operations).
// Protected by the same SALEOR_WEBHOOK_SECRET so it cannot be triggered by
// unauthenticated clients.
//
// Usage: POST /api/webhooks/internal/invalidate-carts
//        Header: saleor-signature: <HMAC-SHA256 of empty body using SALEOR_WEBHOOK_SECRET>
//
// Returns: { success: true, invalidated: <count> }
router.post('/internal/invalidate-carts', verifyWebhookSignature, async (req, res) => {
  try {
    const count = await invalidateStaleCheckouts('manual-admin', req.shopId);
    logger.warn(`[WebhookAdmin] Manual cart invalidation triggered — ${count} cart(s) cleared`);
    res.json({ success: true, invalidated: count });
  } catch (err) {
    logger.error('[WebhookAdmin] Manual invalidation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Payload CMS revalidation ─────────────────────────────────────────────
// Fired by payload-cms afterChange hooks (server-to-server) on every
// publish/unpublish/delete of shop content. Body: { collection, slug,
// tenantSlug }. Auth: shared PAYLOAD_REVALIDATE_SECRET (server env both
// sides, timing-safe compare) — NOT per-shop, NOT in any browser bundle.
//
// Work: purge the tenant's layout/category/blog Redis keys for the slug so
// the storefront picks up the change within seconds (no manual purge, no
// waiting for TTL). Unknown tenantSlug → 401 (never default-routed).
function verifyPayloadWebhook(req, res, next) {
  const secret = process.env.PAYLOAD_REVALIDATE_SECRET || '';
  const provided = req.headers['x-payload-secret'] || '';
  if (!secret) {
    return res.status(500).json({ error: 'Revalidate secret not configured' });
  }
  if (
    typeof provided !== 'string' ||
    provided.length !== secret.length ||
    !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret))
  ) {
    logger.warn(`[Payload Webhook] Invalid secret from ${req.ip}`);
    return res.status(401).json({ error: 'Invalid secret' });
  }
  let body = {};
  try {
    body = JSON.parse(req.body?.toString() || '{}');
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  const tenantSlug = String(body.tenantSlug || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(tenantSlug)) {
    return res.status(401).json({ error: 'Unknown tenant' });
  }
  req.payloadEvent = {
    collection: String(body.collection || ''),
    slug: String(body.slug || ''),
    tenantSlug,
  };
  return runAsShop(tenantSlug, () => next());
}

router.post('/payload/revalidate', verifyPayloadWebhook, async (req, res) => {
  try {
    const { collection, slug, tenantSlug } = req.payloadEvent;
    const { clearCategoryCache } = await import('../services/category-tree.service.js');
    const { redisClient } = await import('../services/cache.service.js');
    // Layout keys for this slug (page/product/badge, all covered by prefix).
    if (slug) {
      await clearLayoutCache(slug, tenantSlug);
      await clearCategoryCache(slug, tenantSlug);
      // Blog keys for this shop+slug.
      try {
        await redisClient.del(`blog:${tenantSlug}:post:${slug}:enriched`);
      } catch { /* best effort */ }
    } else {
      // No slug (e.g. global overview edit) → purge the tenant's trees.
      await clearLayoutCache(null, tenantSlug);
      await clearCategoryCache(null, tenantSlug);
    }
    // Sitemap slug list is tenant-cached for 1h — drop it too.
    try {
      await redisClient.del(`layout:page-slugs:${tenantSlug}`);
      if (slug) await redisClient.del(`info:${tenantSlug}:${slug}`);
    } catch { /* best effort */ }
    logger.info(`[Payload Webhook] Revalidated ${collection}/${slug || '*'} [${tenantSlug}]`);
    res.json({ success: true, collection, slug, shop: tenantSlug });
  } catch (error) {
    logger.error('[Payload Webhook] Revalidate error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;