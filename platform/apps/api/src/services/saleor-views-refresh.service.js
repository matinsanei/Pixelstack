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

import { saleorDb } from '../config/saleor-db.js';
import { redisClient } from './cache.service.js';
import { logger } from '../utils/logger.js';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000; // every 5 minutes
const LOCK_KEY = 'saleor-views:refresh';
const LOCK_TTL_SECONDS = 240;

const VIEWS = ['product_details_view', 'products_search_view'];

let refreshTimer = null;

async function refreshViews() {
  const acquired = await redisClient.set(LOCK_KEY, '1', 'EX', LOCK_TTL_SECONDS, 'NX');
  if (!acquired) {
    logger.debug('[SaleorViews] Another worker is refreshing — skipping cycle');
    return;
  }

  try {
    for (const view of VIEWS) {
      try {
        await saleorDb.execute(`REFRESH MATERIALIZED VIEW CONCURRENTLY ${view}`);
      } catch (err) {
        // CONCURRENTLY requires a unique index — fall back to a plain refresh.
        logger.warn(`[SaleorViews] CONCURRENTLY refresh failed for ${view} (${err.message}) — falling back`);
        await saleorDb.execute(`REFRESH MATERIALIZED VIEW ${view}`);
      }
    }
    logger.info('[SaleorViews] Materialized views refreshed (periodic)');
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