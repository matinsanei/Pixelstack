// src/services/saleor-views-refresh.service.js
//
// Periodically refreshes the Saleor materialized views so configuration
// changes from Saleor's admin — chiefly the channel tax configuration
// ("Show gross prices in storefront" / display_gross_prices,
// prices_entered_with_tax, per-channel charge_taxes) and publication
// controls — propagate to the storefront WITHOUT needing a product
// create/update webhook (Saleor does not emit one for tax-config changes).
//
// The views are tiny (one row per product×channel) and the products webhook
// already refreshes them on product changes; this is purely the safety net for
// non-product data. A Redis lock prevents concurrent refreshes when the API
// runs as a multi-worker cluster.
//
// HARDENING (2026-08-29): Saleor's `discounted_price_amount` is updated
// asynchronously by Celery (saleor-worker). When --pool=solo + -B blocked the
// worker, a promotion deletion left stale discounted rows for days. This cron
// now self-heals: if no promotion exists but discounted rows remain, it fixes
// them BEFORE refreshing the views, then purges every downstream cache layer
// (L1/L2 product caches, Next.js ISR is left to the webhook — this cron is the
// last-resort safety net for price correctness).

import { allSaleorDbs } from '../config/saleor-db.js';
import { redisClient, cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // every 5 minutes
const LOCK_KEY = 'saleor-views:refresh';
const LOCK_TTL_SECONDS = 240;

const VIEWS = ['product_details_view', 'products_search_view'];

let refreshTimer = null;

async function healStaleDiscountedPrices() {
  // Fleet: heal every shop's engine DB (single-shop == one iteration).
  for (const { shopId, db } of allSaleorDbs()) {
    try {
      // If no promotion exists at all, any remaining discounted_price_amount != price_amount is stale
      // (Saleor sets discounted_price_amount = price_amount or NULL when no promotion applies).
      // This covers the exact incident: user deleted all promotions but variant 6 kept 51840000.
      const result = await db.execute(`
        UPDATE product_productvariantchannellisting
        SET discounted_price_amount = price_amount
        WHERE discounted_price_amount IS DISTINCT FROM price_amount
          AND NOT EXISTS (SELECT 1 FROM discount_promotion LIMIT 1)
        RETURNING variant_id
      `);
      const fixed = result.rowCount ?? result.rows?.length ?? 0;
      if (fixed > 0) {
        logger.warn(`[SaleorViews:${shopId}] Healed ${fixed} stale discounted_price_amount rows (no promotion exists)`);
      }
    } catch (err) {
      // Table may not exist on fresh installs or during Saleor migrations — never break the cron
      logger.debug(`[SaleorViews:${shopId}] healStaleDiscountedPrices skipped: ${err.message}`);
    }
  }
}

async function purgeProductCaches() {
  try {
    // Custom API caches that depend on discounted_price / min_price
    await cacheService.invalidatePattern('product_details*');
    await cacheService.invalidatePattern('products:detail*');
    // saleor wrapper + multi-tier caches
    const { multiTierInvalidate } = await import('./multi-tier-cache.service.js');
    await multiTierInvalidate('saleor:products*');
    await multiTierInvalidate('saleor:price*');
    logger.info('[SaleorViews] Product caches purged after view refresh');
  } catch (err) {
    logger.warn(`[SaleorViews] Cache purge after refresh failed: ${err.message}`);
  }
}

async function refreshViews() {
  const acquired = await redisClient.set(LOCK_KEY, '1', 'EX', LOCK_TTL_SECONDS, 'NX');
  if (!acquired) {
    logger.debug('[SaleorViews] Another worker is refreshing — skipping cycle');
    return;
  }

  try {
    await healStaleDiscountedPrices();

    let refreshed = 0;
    for (const { shopId, db } of allSaleorDbs()) {
      for (const view of VIEWS) {
        try {
          await db.execute(`REFRESH MATERIALIZED VIEW CONCURRENTLY ${view}`);
          refreshed++;
        } catch (err) {
          // CONCURRENTLY requires a unique index — fall back to a plain refresh.
          logger.warn(`[SaleorViews:${shopId}] CONCURRENTLY refresh failed for ${view} (${err.message}) — falling back`);
          await db.execute(`REFRESH MATERIALIZED VIEW ${view}`);
          refreshed++;
        }
      }
    }
    if (refreshed > 0) {
      logger.info('[SaleorViews] Materialized views refreshed (periodic)');
      await purgeProductCaches();
      // Backstop: run the SAME storefront purge the webhook runs (ISR +
      // Varnish + category/compare keys). A missed webhook (promotion events
      // not subscribed, delivery failure) otherwise leaves the storefront
      // stale until TTL. Per-shop, best-effort, never breaks the cron.
      try {
        const { purgePriceCaches } = await import('../api/webhook.routes.js');
        for (const { shopId } of allSaleorDbs()) {
          await purgePriceCaches('views-cron', shopId, null, { revalidateProducts: false }).catch(() => {});
        }
      } catch (err) {
        logger.warn(`[SaleorViews] Storefront purge backstop skipped: ${err.message}`);
      }
    }
  } catch (error) {
    logger.error(`[SaleorViews] Periodic refresh failed: ${error.message || error}`);
  } finally {
    await redisClient.del(LOCK_KEY).catch(() => {});
  }
}

export function startViewsRefreshCron() {
  if (refreshTimer) return;
  logger.info(`[SaleorViews] Starting refresh cron — every ${REFRESH_INTERVAL_MS / 1000}s`);
  refreshViews().catch((err) =>
    logger.error('[SaleorViews] Initial refresh failed:', err),
  );
  refreshTimer = setInterval(refreshViews, REFRESH_INTERVAL_MS);
}

export function stopViewsRefreshCron() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
    logger.info('[SaleorViews] Refresh cron stopped');
  }
}