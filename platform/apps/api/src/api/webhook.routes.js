// src/api/webhook.routes.js
import express from 'express';
import crypto from 'crypto';
import { saleorDb } from '../config/saleor-db.js';
import { clearLayoutCache } from '../services/layout.service.js';
import { cacheService } from '../services/cache.service.js';
import { logger } from '../utils/logger.js';
import { getSecret } from '../services/secret-store.service.js';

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
  const secret = getSecret('SALEOR_WEBHOOK_SECRET');
  if (!secret) {
    return res.status(500).json({ error: 'Webhook secret not configured' });
  }
  const signature = req.headers['saleor-signature'] || req.headers['x-saleor-signature'];
  if (!signature) {
    return res.status(401).json({ error: 'Missing signature' });
  }
  
  // HMAC signature verification
  // Saleor signs raw HTTP body bytes, not JSON.stringify(req.body)
  const rawBody = req.body; // express.raw middleware attaches raw body to req.body
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  next();
}

router.post('/refresh-products-view', verifyWebhookSignature, async (req, res) => {
  try {
    await saleorDb.execute(
      `REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view`
    );
    logger.info('✅ Materialized view refreshed via webhook');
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
      const healed = await saleorDb.execute(`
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
      await saleorDb.execute(`REFRESH MATERIALIZED VIEW CONCURRENTLY product_details_view`);
      logger.info('✅ product_details_view refreshed');
    } catch (err) {
      try {
        await saleorDb.execute(`REFRESH MATERIALIZED VIEW product_details_view`);
        logger.info('✅ product_details_view refreshed (fallback)');
      } catch (e2) {
        logger.error('❌ Failed to refresh product_details_view:', e2.message);
      }
    }
    try {
      await saleorDb.execute(`REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view`);
      logger.info('✅ products_search_view refreshed');
    } catch (err) {
      try {
        await saleorDb.execute(`REFRESH MATERIALIZED VIEW products_search_view`);
        logger.info('✅ products_search_view refreshed (fallback)');
      } catch (e2) {
        logger.error('❌ Failed to refresh products_search_view:', e2.message);
      }
    }

    // 2. Clear layout cache (Redis) for the specific product or all
    if (productSlug) {
      await clearLayoutCache(productSlug);
    } else {
      await clearLayoutCache();
    }
    logger.info('✅ Layout cache cleared');

    // 3. Clear multi-tier cache (L1 + L2) — include product_details patterns
    await cacheService.invalidatePattern('product*');
    await cacheService.invalidatePattern('product_details*');
    await cacheService.invalidatePattern('products:detail*');
    await cacheService.invalidatePattern('layout*');
    try {
      const { multiTierInvalidate } = await import('../services/multi-tier-cache.service.js');
      await multiTierInvalidate('saleor:products*');
      await multiTierInvalidate('saleor:price*');
    } catch (e) {
      logger.debug(`[Saleor Webhook:${source}] multiTierInvalidate skipped: ${e.message}`);
    }
    logger.info('✅ Multi-tier cache cleared');

    // 4. Revalidate Next.js ISR pages
    const NEXTJS_URL = process.env.NEXTJS_INTERNAL_URL || 'http://web-frontend:3000';
    const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET || '';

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
      } else {
        // Fetch all product slugs from the materialized view
        try {
          const slugResult = await saleorDb.execute(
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

    logger.info(`✅ [Saleor Webhook:${source}] Full cache invalidation complete`);
    res.json({ success: true, event, productSlug, source });
  } catch (error) {
    logger.error(`❌ [Saleor Webhook:${source}] Error:`, error);
    res.status(500).json({ error: error.message });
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

export default router;