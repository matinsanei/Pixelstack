/**
 * Cache Warming Service (MVP Version)
 * Purpose: Minimal functional version with TODO placeholders
 */

import { multiTierSet } from "./multi-tier-cache.service.js";
import { readDb } from "../config/drizzle.js";
import { logger } from "../utils/logger.js";
import { sql } from "drizzle-orm";
import { fetchCategoryTree } from "./category-tree.service.js";
import { fetchFiltersFromView } from "./filters.service.js";
import { fetchProductDetails } from "./productDetails.service.js";
import { searchProducts } from "./productsSearch.service.js";
import { fetchSearchSuggestions } from "./search.service.js";
import { warmPriceCache } from './saleor-wrapper.service.js';
import { runAcrossShops } from "../core/tenant-scope.js";
import { getInitConfig, shouldLogError } from "../config/init-config.js";
/**
 * Warm up user data (MVP)
 */
export async function warmUserCache(limit: number = 1000): Promise<number> {
  logger.debug(`🔥 Warming user cache (limit: ${limit})...`);

  try {
    const db = readDb;

    // TODO: Replace with real query once schema is finalized
    const result = await db.execute(
      sql.raw(`
      SELECT id, email, first_name, last_name, role, is_active, metadata
      FROM users
      WHERE is_active = true
      ORDER BY id DESC
      LIMIT ${limit}
    `),
    );

    let warmed = 0;

    for (const user of result.rows) {
      await multiTierSet(`user:${user.id}`, user, {
        l1TTL: 600,
        l2TTL: 1800,
      });
      warmed++;
    }

    logger.debug(`✅ Warmed ${warmed} user caches`);
    return warmed;
  } catch (err) {
    if (shouldLogError(err, getInitConfig())) {
      logger.error("❌ Error warming user cache:", err);
    }
    return 0;
  }
}

/**
 * Warm products (MVP Placeholder)
 */
export async function warmProductCache(): Promise<number> {
  logger.info("🔥 Warming product cache...");

  // Shop-scoped keys (same :s:<shop>: convention as cache.middleware):
  // unscoped keys here would let the second shop's warmer overwrite the
  // first shop's entries — a cross-shop leak at boot.
  let shop = "default";
  try {
    const { RequestContextStore } = await import("../core/request-context.js");
    shop = RequestContextStore.get()?.shopId || "default";
  } catch {
    // No ALS → legacy default partition.
  }

  try {
    // Key drift fix: middleware builds keys from req.path *relative to the
    // mounted router (products.routes is mounted at "/products" → req.path
    // is "/" and "/<slug>"), never from the full URL. Warmer keys built via
    // the same builder so they can only match, never drift.
    const { buildRouteCacheKey } = await import(
      "../middleware/cache.middleware.js"
    );

    const productListing = await searchProducts({ first: 20 });
    const products = productListing.data?.products || [];

    await multiTierSet(buildRouteCacheKey("/", {}, {}, "products:list", [], shop), productListing, {
      l1TTL: 180,
      l2TTL: 180,
    });

    const topProducts = products.slice(0, 8);
    for (const product of topProducts) {
      const details = await fetchProductDetails(product.slug);
      if (!details) continue;

      const detailData = {
        l1TTL: 300,
        l2TTL: 300,
      };
      await multiTierSet(
        buildRouteCacheKey(`/${product.slug}`, {}, {}, "products:detail", ["slug"], shop),
        details,
        detailData,
      );
      // Detail URLs that carry ?slug= produce a varyBy-suffixed key — warm it too.
      await multiTierSet(
        buildRouteCacheKey(
          `/${product.slug}`,
          { slug: product.slug },
          {},
          "products:detail",
          ["slug"],
          shop,
        ),
        details,
        detailData,
      );
    }

    logger.info(`✅ Warmed product cache for ${topProducts.length} products`);
    return topProducts.length;
  } catch (err) {
    if (shouldLogError(err, getInitConfig())) {
      logger.error("❌ Error warming product cache:", err);
    }
    return 0;
  }
}

/**
 * Warm product prices (NEW)
 */
export async function warmPrices(): Promise<number> {
  logger.info("🔥 Warming product prices...");

  try {
    // Get top 100 variant IDs from most popular products
    const result = await readDb.execute(sql.raw(`
      SELECT DISTINCT ci.variant_id
      FROM cart_items ci
      JOIN carts c ON ci.cart_id = c.id
      WHERE c.last_activity > NOW() - INTERVAL '7 days'
      ORDER BY ci.variant_id
      LIMIT 100
    `));

    const variantIds = result.rows.map((row: any) => parseInt(row.variant_id)).filter(id => !isNaN(id));

    if (variantIds.length > 0) {
      await warmPriceCache(variantIds);
      logger.info(`✅ Warmed ${variantIds.length} product prices`);
      return variantIds.length;
    }

    return 0;
  } catch (err) {
    logger.error("❌ Error warming prices:", err);
    return 0;
  }
}

/**
 * Warm categories (MVP Placeholder)
 */
export async function warmCategoryCache(): Promise<number> {
  logger.info("🔥 Warming category cache...");

  try {
    const [categoryTree, filters, suggestions] = await Promise.all([
      // Best-effort: Payload "categories" collection may be empty for new shops.
      fetchCategoryTree().catch(() => ({ data: [], overview: null })),
      fetchFiltersFromView(),
      fetchSearchSuggestions("product"),
    ]);

    await multiTierSet(
      "category:tree:/api/category-tree",
      categoryTree,
      {
        l1TTL: 600,
        l2TTL: 600,
      },
    );
    await multiTierSet("filters:view:/api/filters", filters, {
      l1TTL: 600,
      l2TTL: 600,
    });
    await multiTierSet(
      "search:suggestions:/api/search/suggestions:q=product",
      {
        success: true,
        data: suggestions,
      },
      {
        l1TTL: 60,
        l2TTL: 60,
      },
    );

    logger.info("✅ Warmed category/search cache");
    return Array.isArray((categoryTree as any)?.data)
      ? (categoryTree as any).data.length
      : 0;
  } catch (err) {
    if (shouldLogError(err, getInitConfig())) {
      logger.error("❌ Error warming category cache:", err);
    }
    return 0;
  }
}

/**
 * Warm config (MVP)
 */
export async function warmConfigCache(): Promise<number> {
  logger.info("🔥 Warming config cache...");

  try {
    // TODO: Replace static config with DB-driven config
    await multiTierSet(
      "config:app",
      { version: "MVP" },
      {
        l1TTL: 3600,
        l2TTL: 7200,
      },
    );

    logger.debug("✅ Config cache warmed");
    return 1;
  } catch (err) {
    logger.error("❌ Error warming config cache:", err);
    return 0;
  }
}

/**
 * Warm all caches
 */
export async function warmAllCaches(): Promise<void> {
  const config = getInitConfig().cacheWarming;
  if (!config.enabled) {
    logger.info("Cache warming is disabled via config");
    return;
  }

  if (config.delayMs > 0) {
    logger.info(`Waiting ${config.delayMs}ms before starting cache warming...`);
    await new Promise(resolve => setTimeout(resolve, config.delayMs));
  }

  logger.info("🔥🔥🔥 Starting cache warming (MVP)");

  const start = Date.now();
  let total = 0;

  // Multi-tenancy: warm per shop so every shop's cache carries its OWN
  // engine data (warming once as default would poison all shops with the
  // default catalog). Sequential shops — boot-time only, not hot path.

  await runAcrossShops(async (shopId) => {
    logger.info(`🔥 Warming caches for shop '${shopId}'`);
    if (config.configCache.enabled) {
      total += await warmConfigCache();
    }

    if (config.userCache.enabled) {
      total += await warmUserCache(config.userCache.limit);
    }

    if (config.productCache.enabled) {
      total += await warmProductCache();
    }

    if (config.categoryCache.enabled) {
      total += await warmCategoryCache();
    }
  });

  const duration = Date.now() - start;

  logger.debug(`✅ Cache warming completed: ${total} items in ${duration}ms`);
}
