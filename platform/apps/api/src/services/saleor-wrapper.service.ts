/**
 * Saleor API Wrapper with Circuit Breaker & Caching
 * Purpose: Wrap all Saleor calls with resilience patterns
 */

import { sql } from 'drizzle-orm';
import { saleorDb, saleorDbFor } from '../config/saleor-db.js';
import { resolveShop } from '../config/shops.js';
import { RequestContextStore } from '../core/request-context.js';
import { saleorCircuitBreaker } from './circuit-breaker.service.js';
import { multiTierGet, multiTierSet } from './multi-tier-cache.service.js';
import { logger } from '../utils/logger.js';
import { getSecret } from './secret-store.service.js';

/**
 * Phase-1 multi-tenancy: Saleor ENGINE (not just cache) resolves per shop.
 * Fleet shops run separate engines/DBs — variant id X in shop A's engine is
 * a DIFFERENT product than variant id X in shop B's. Both the connection
 * and the cache key are shop-scoped; an unscoped key would serve shop A's
 * prices to shop B.
 */
function shopScope() {
  let shopId = 'default';
  try {
    shopId = RequestContextStore.get()?.shopId || 'default';
  } catch {
    // No ALS (warmers, CLIs) → default engine (legacy behavior).
  }
  return { shopId, engine: saleorDbFor(shopId) };
}

/**
 * Get product variant price with circuit breaker + cache
 */
export async function getVariantPrice(variantId: number): Promise<number> {
  const { shopId, engine } = shopScope();
  const cacheKey = `saleor:price:${shopId}:${variantId}`;

  try {
    return await multiTierGet(
      cacheKey,
      async () => {
        // Wrap with circuit breaker
        return saleorCircuitBreaker.execute(async () => {
          const result = await engine.execute(
            sql`SELECT min_price FROM product_productvariant WHERE id = ${variantId}`
          );
          
          const price = parseFloat((result.rows[0] as any)?.min_price) || 0;
          
          if (price <= 0) {
            logger.warn(`[Saleor] Price is 0 for variant ${variantId}`);
          }
          
          return price;
        });
      },
      { l1TTL: 300, l2TTL: 600 } // 5-10 minutes cache
    );
  } catch (error: any) {
    logger.error(`[Saleor] Failed to get price for variant ${variantId}:`, error.message);
    
    // Fallback: return 0 or last known price
    return 0;
  }
}

/**
 * Get enriched product data with circuit breaker
 */
export async function getEnrichedProducts(
  variantIds: number[],
  channelSlug?: string,
) {
  if (variantIds.length === 0) return [];

  const channel = channelSlug || 'default-channel';
  // Engine follows the channel's shop (fleet), not the singleton default —
  // channels are unique per shop (resolveShop maps channel → shop).
  const engine = saleorDbFor(resolveShop({ channelSlug: channel }).id);
  const cacheKey = `saleor:products:${channel}:${variantIds.sort().join(',')}`;

  try {
    return await multiTierGet(
      cacheKey,
      async () => {
        return saleorCircuitBreaker.execute(async () => {
          const result = await engine.execute(sql`
            SELECT
              pv.id AS variant_id,
              pv.name AS variant_name,
              p.id AS product_id,
              p.name AS product_name,
              p.slug AS product_slug,
              p.thumbnail_url,
              -- discounted selling price (Saleor sales/promotions applied)
              variant_info.price AS min_price,
              -- undiscounted base price for strikethrough display
              variant_info.price_amount AS price_amount,
              -- expose both so enrichCartItems can compute originalPrice correctly
              variant_info.discounted_price AS discounted_price,
              p.currency,
              p.tax_rate,
              p.tax_class_name,
              p.charge_taxes,
              p.display_gross_prices,
              p.prices_entered_with_tax,
              variant_info.quantity_limit_per_customer
            FROM product_productvariant pv
            JOIN product_details_view p
              ON pv.product_id = p.id AND p.channel_slug = ${channel}
            LEFT JOIN LATERAL (
              SELECT
                -- 'price' in variants_json is already COALESCE(discounted, base)
                -- (set by the materialized view DDL). Use it directly.
                (v->>'price')::numeric AS price,
                (v->>'price_amount')::numeric AS price_amount,
                -- discounted_price_amount is null when no promotion is active,
                -- in which case price == price_amount (no strikethrough needed).
                NULLIF((v->>'discounted_price_amount')::numeric, 0) AS discounted_price,
                NULLIF((v->>'quantity_limit_per_customer')::int, 0)
                  AS quantity_limit_per_customer
              FROM jsonb_array_elements(p.variants_json) v
              WHERE v->>'id' = pv.id::text
              LIMIT 1
            ) variant_info ON true
            WHERE pv.id = ANY(ARRAY[${sql.raw(variantIds.join(','))}]::int[])
          `);
          
          return result.rows;
        });
      },
      { l1TTL: 180, l2TTL: 300 } // 3-5 minutes
    );
  } catch (error: any) {
    logger.error(`[Saleor] Failed to get enriched products:`, error.message);
    
    // Circuit breaker fallback
    if (saleorCircuitBreaker.getStats().state === 'OPEN') {
      return []; // Return empty array when service is down
    }
    
    throw error;
  }
}

/**
 * Execute Saleor GraphQL query with circuit breaker
 */
export async function executeSaleorGraphQL<T = any>(
  query: string,
  variables: Record<string, any> = {},
  cacheKey?: string,
  cacheTTL: number = 300
): Promise<T> {
  const wrappedFn = async () => {
    return saleorCircuitBreaker.execute(async () => {
      const response = await fetch(process.env.SALEOR_API_URL || 'http://localhost:8000/graphql/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSecret('SALEOR_ADMIN_AUTH_TOKEN')}`,
        },
        body: JSON.stringify({ query, variables }),
      });
      
      if (!response.ok) {
        throw new Error(`Saleor API error: ${response.status} ${response.statusText}`);
      }
      
      const data = (await response.json()) as {
        data?: T;
        errors?: Array<{ message?: string }>;
      };

      if (data.errors && data.errors.length > 0) {
        throw new Error(`Saleor GraphQL errors: ${JSON.stringify(data.errors)}`);
      }
      
      return data.data as T;
    });
  };
  
  // If cache key provided, use cache
  if (cacheKey) {
    return await multiTierGet(cacheKey, wrappedFn, { l1TTL: Math.min(cacheTTL, 60), l2TTL: cacheTTL });
  }
  
  // Otherwise, execute directly
  return await wrappedFn();
}

/**
 * Invalidate Saleor cache for a specific product/variant.
 * Scoped to the calling shop (legacy unscoped keys included for the
 * deploy-transition window; they expire by TTL afterwards).
 */
export async function invalidateSaleorCache(type: 'product' | 'variant', id: number | string, shopId?: string): Promise<void> {
  let shop = shopId;
  if (!shop) {
    try {
      shop = RequestContextStore.get()?.shopId || 'default';
    } catch {
      shop = 'default';
    }
  }
  const patterns = [
    `saleor:price:${shop}:${id}`,
    `saleor:price:${id}`, // legacy unscoped (transition window)
    `saleor:products:*${id}*`,
    `saleor:${type}:${id}:*`,
  ];
  
  for (const pattern of patterns) {
    try {
      const { multiTierInvalidate } = await import('./multi-tier-cache.service.js');
      await multiTierInvalidate(pattern);
      logger.info(`[Saleor] Invalidated cache pattern: ${pattern}`);
    } catch (error) {
      logger.error(`[Saleor] Failed to invalidate pattern ${pattern}:`, error);
    }
  }
}

/**
 * Batch price update with cache warming
 */
export async function warmPriceCache(variantIds: number[]): Promise<void> {
  logger.info(`[Saleor] Warming price cache for ${variantIds.length} variants`);

  // Engine AND keys follow the same shop scope — never read one engine and
  // write another shop's keys (that would poison the cache with wrong prices).
  const { shopId, engine } = shopScope();
  try {
    const result = await saleorCircuitBreaker.execute(async () => {
      return await engine.execute(sql`
        SELECT id, min_price
        FROM product_productvariant
        WHERE id = ANY(ARRAY[${sql.raw(variantIds.join(','))}]::int[])
      `);
    });
    for (const row of result.rows) {
      const variantId = (row as any).id;
      const price = parseFloat((row as any).min_price) || 0;
      await multiTierSet(`saleor:price:${shopId}:${variantId}`, price, { l1TTL: 300, l2TTL: 600 });
    }
    
    logger.info(`[Saleor] Warmed ${result.rows.length} prices`);
  } catch (error) {
    logger.error(`[Saleor] Failed to warm price cache:`, error);
  }
}

/**
 * Health check for Saleor service
 */
export async function checkSaleorHealth(): Promise<boolean> {
  try {
    const result = await saleorCircuitBreaker.execute(async () => {
      return await saleorDb.execute(sql`SELECT 1 AS health_check`);
    });
    
    return result.rows.length > 0;
  } catch (error) {
    logger.error('[Saleor] Health check failed:', error);
    return false;
  }
}

/**
 * Get circuit breaker stats
 */
export function getSaleorCircuitStats() {
  return saleorCircuitBreaker.getStats();
}
