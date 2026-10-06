// File: services/layout.service.ts
// NOTE: This version is corrected based on architectural principles.
// The responsibility of fetching and enriching Artemis blocks has been moved
// to a higher-level enricher service, keeping this service focused on
// fetching the base layout from Strapi and enriching it with Saleor data.

import axios from "axios";
import { logger } from "../utils/logger.js";
import {
  STRAPI_API_URL,
  SALEOR_API_URL,
  CHANNEL,
} from "../config/index.js";
import { getSecret } from "./secret-store.service.js";
import { RequestContextStore } from "../core/request-context.js";
import { getShop, resolveShop, requireShopNode } from "../config/shops.js";
import { cmsConfig } from "../config/shop-settings.js";
import { strapiCircuitBreaker } from "./circuit-breaker.service.js";
import { redisClient as sharedRedisClient } from "../services/cache.service.js";
import { StrapiSchemaResolver } from "../utils/strapi-schema-resolver.js";
import { isStrapiContentTypeMissing } from "../utils/strapi-errors.js";
import path from "path";
import { fileURLToPath } from "url";

// =================================================================================
// INITIALIZATION AND CONFIG
// =================================================================================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const schemasDir =
  process.env.STRAPI_SCHEMAS_DIR ||
  path.join(__dirname, "../../../../../cms-enterprise/src/components");
const schemaResolver = new StrapiSchemaResolver(schemasDir);
schemaResolver.init();

const DEFAULT_SALEOR_CHANNEL = CHANNEL || "default-channel";
const CACHE_TTL = parseInt(process.env.LAYOUT_CACHE_TTL) || 600; // legacy default (per-shop: cmsConfig().layoutCacheTtl)
const shopCacheTtl = () => cmsConfig().layoutCacheTtl || CACHE_TTL;

// =================================================================================
// REDIS — uses shared ioredis client from cache.service (no separate connection)
// =================================================================================
const redisClient = sharedRedisClient;

// =================================================================================
// API CLIENTS
// =================================================================================
const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  timeout: 5000,
});

// Tokens are DB-backed (secret-store) — resolve per request so updates apply live.
strapiClient.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${getSecret("STRAPI_API_TOKEN")}`;
  // Fleet: per-shop CMS base (single-Strapi deployments keep the legacy URL).
  const strapiBase = cmsConfig().strapiApiUrl;
  if (strapiBase) config.baseURL = strapiBase;
  return config;
});

const saleorClient = axios.create({
  baseURL: SALEOR_API_URL,
  timeout: 5000,
  headers: {
    "Content-Type": "application/json",
    "Saleor-Channel": DEFAULT_SALEOR_CHANNEL,
  },
});

saleorClient.interceptors.request.use((config) => {
  // Fleet: engine URL + token + channel resolve per request from the shop
  // (single-shop deployments get the legacy values — identical behavior).
  // Fail-closed via requireShopNode: unprovisioned shops throw instead of
  // enriching with another shop's catalog.
  const ctx = RequestContextStore.get();
  const shop = getShop(ctx.shopId) || resolveShop({ channelSlug: ctx.channelSlug });
  config.baseURL = requireShopNode(shop.id).engineUrl;
  config.headers["Saleor-Channel"] = ctx.channelSlug || shop.channelSlug;
  const token = getSecret(shop.adminTokenKey);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else {
    delete config.headers.Authorization;
  }
  return config;
});

// =================================================================================
// COMPONENT PROCESSORS
// =================================================================================
const componentProcessors = {
  "blocks.featured-products": {
    getProductIds: (block) =>
      block.prod_id?.map((p) => p.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.prod_id)) {
        enrichedBlock.products = enrichedBlock.prod_id
          .map((p) => productsMap[p.saleor_id])
          .filter(Boolean);
      }
      return enrichedBlock;
    },
  },

  "blocks.new-products": {
    getProductIds: (block) =>
      block.products?.map((p) => p.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.products)) {
        enrichedBlock.enrichedProducts = enrichedBlock.products
          .map((p) => productsMap[p.saleor_id])
          .filter(Boolean);
      }
      return enrichedBlock;
    },
  },

  "blocks.daily-deal": {
    getProductIds: (block) =>
      block.product?.map((p) => p.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.product)) {
        enrichedBlock.deals = enrichedBlock.product.map((p, index) => ({
          id: `${block.id}-${index}`,
          rank_text: `#${index + 1}`,
          product: [p],
          enrichedProduct: productsMap[p.saleor_id] || null,
        }));
      }
      return enrichedBlock;
    },
  },

  "blocks.hot-deals": {
    getProductIds: (block) =>
      block.deals
        ?.map((deal) => deal.product?.[0]?.saleor_id)
        .filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.deals)) {
        enrichedBlock.deals = enrichedBlock.deals.map((deal) => {
          const saleorId = deal.product?.[0]?.saleor_id;
          if (saleorId) {
            return {
              ...deal,
              enrichedProduct: productsMap[saleorId] || null,
            };
          }
          return deal;
        });
      }
      return enrichedBlock;
    },
  },
};

// =================================================================================
// HELPER FUNCTIONS
// =================================================================================
async function withRetry(fn, retries = 3, delay = 1000, context = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const errorMessage = error.response
        ? JSON.stringify(error.response.data)
        : error.message;
      logger.warn(
        `Attempt ${attempt} failed for ${context.function || "unknown"}`,
        { ...context, error: errorMessage },
      );
      if (attempt === retries) {
        logger.error(`All ${retries} attempts failed`, {
          ...context,
          error: errorMessage,
        });
        throw new Error(`Failed after ${retries} attempts: ${errorMessage}`);
      }
      await new Promise((resolve) => setTimeout(resolve, delay * attempt));
    }
  }
}

// =================================================================================
// DATA FETCHING
// =================================================================================
async function fetchLayoutFromStrapi(slug) {
  const context = { slug, function: "fetchLayoutFromStrapi" };

  const dynamicPopulate = {
    layout: {
      on: { ...schemaResolver.getPopulateConfig() },
    },
  };

  // Fleet: per-shop pages without Strapi schema changes — convention
  // `<shopId>--<slug>`, falling back to the bare slug (single-shop content
  // keeps working untouched). When Strapi gains a native `shop` field, add
  // `filters[shop][$eq]` here instead.
  const shopId = RequestContextStore.get().shopId || 'default';
  const slugCandidates =
    shopId && shopId !== 'default' ? [`${shopId}--${slug}`, slug] : [slug];

  let layout = [];
  for (const candidate of slugCandidates) {
    const requestParams = {
      "filters[slug][$eq]": candidate,
      populate: dynamicPopulate,
    };

    const response = await withRetry(
      () => strapiCircuitBreaker.execute(() => strapiClient.get("/api/pages", { params: requestParams })),
      3,
      1000,
      context,
    );
    layout = response.data?.data?.[0]?.layout || [];
    if (layout.length) break;
  }

  if (layout.length === 0) {
    logger.warn("No layout components found in Strapi", { slug });
  }

  return layout;
}

// Exported for reuse by category-tree.service.js (featured_products enrichment).
// Same batch Saleor products-by-IDs fetch with ID normalization + retry.
//
// Phase-1 multi-tenancy: the channel resolves from the request context
// (AsyncLocalStorage) unless explicitly passed. Passing nothing is the
// correct default — a hardcoded channel would enrich shop B's layout with
// shop A's prices. DEFAULT_SALEOR_CHANNEL remains only as the last-resort
// fallback for background jobs outside any request.
export async function fetchProductsFromSaleor(
  productIds,
  channel,
) {
  const effectiveChannel =
    channel || RequestContextStore.get().channelSlug || DEFAULT_SALEOR_CHANNEL;
  if (!productIds || productIds.length === 0) {
    return {};
  }

  // Normalize IDs — handles:
  //   • Full URLs:  http://any.domain/dashboard/products/UHJvZHVjdDoxNTU%3D
  //   • URL-encoded: UHJvZHVjdDoxNTU%3D  → UHJvZHVjdDoxNTU=
  //   • Missing base64 padding: UHJvZHVjdDoxNjM  → UHJvZHVjdDoxNjM=
  //   • Already clean IDs: UHJvZHVjdDoxNTU=  → unchanged
  const normalizedIds = productIds.map((id) => {
    if (!id) return id;
    // If it looks like a URL, grab the last non-empty path segment
    if (id.includes("://") || id.startsWith("/")) {
      try {
        const url = new URL(id.includes("://") ? id : `http://x${id}`);
        const segments = url.pathname.split("/").filter(Boolean);
        id = segments[segments.length - 1] || id;
      } catch {
        // not a valid URL — keep as-is
      }
    }
    // URL-decode (%3D → =, %2B → +, etc.)
    try {
      id = decodeURIComponent(id);
    } catch {
      /* already decoded */
    }
    // Fix missing base64 padding
    const remainder = id.length % 4;
    if (remainder !== 0) id = id + "=".repeat(4 - remainder);
    return id;
  });

  const context = {
    productIdsCount: normalizedIds.length,
    channel: effectiveChannel,
    function: "fetchProductsFromSaleor",
  };

  const query = `query GetProductsByIds($ids: [ID!]!, $channel: String) {
    products(first: 100, filter: {ids: $ids}, channel: $channel) {
      edges {
        node {
          id
          name
          slug
          seoTitle
          thumbnail { url, alt }
          pricing {
            priceRange {
              start { gross { amount, currency } }
            }
          }
        }
      }
    }
  }`;

  const variables = { ids: normalizedIds };
  if (effectiveChannel) {
    variables.channel = effectiveChannel;
  }

  const response = await withRetry(
    () => saleorClient.post("", { query, variables }),
    3,
    1000,
    context,
  );

  if (response.data?.errors) {
    logger.error("Saleor GraphQL errors", { errors: response.data.errors });
  }

  const products =
    response.data?.data?.products?.edges?.map((edge) => edge.node) || [];
  const productMap = products.reduce((map, product) => {
    map[product.id] = product;
    return map;
  }, {});

  return productMap;
}

// =================================================================================
// DATA ENRICHMENT
// =================================================================================
// DELETED: The loadArtemisBlocks function has been completely removed from this file.
// Its logic belongs in the higher-level service that consumes the output of this service.

export function collectProductIds(layout) {
  const productIds = new Set();

  layout.forEach((block) => {
    const processor = componentProcessors[block.__component];
    if (processor?.getProductIds) {
      const ids = processor.getProductIds(block);
      ids.forEach((id) => productIds.add(id));
    }
  });

  return Array.from(productIds);
}

export function enrichLayout(layout, productsMap) {
  return layout.map((block) => {
    const processor = componentProcessors[block.__component];
    return processor?.enrich ? processor.enrich(block, productsMap) : block;
  });
}

// =================================================================================
// MAIN EXPORT
// =================================================================================
/**
 * Fetches and enriches the base page layout.
 * This function is responsible for:
 * 1. Fetching the page structure from Strapi.
 * 2. Identifying all Saleor product IDs within the structure.
 * 3. Fetching product data from Saleor in a single batch call.
 * 4. Enriching the layout with the fetched product data.
 * 5. Caching the final, enriched base layout in Redis.
 *
 * NOTE: This function deliberately does NOT handle Artemis blocks.
 * It returns a layout where Artemis blocks are still simple pointers (`{ __component: 'blocks.artemis-block', ... }`).
 * A higher-level service is responsible for consuming this base layout and
 * performing visitor-specific enrichment (like A/B testing).
 *
 * @param {string} pageSlug The slug of the page to fetch.
 * @returns {Promise<Array<object>>} A promise that resolves to the enriched base layout.
 */
export async function fetchPageLayout(pageSlug) {
  // MODIFIED: The visitorId parameter has been removed. This function is now visitor-agnostic.
  const context = { pageSlug };

  if (typeof pageSlug !== "string" || !pageSlug.trim()) {
    throw new Error("Invalid page slug provided");
  }

  const shopPrefix = (RequestContextStore.get().shopId || 'default');
  const baseCacheKey = `layout:base:${shopPrefix}:${pageSlug}`;
  let baseLayout = null;

  // Check cache
  try {
    const cachedLayout = await redisClient.get(baseCacheKey);
    if (cachedLayout) {
      logger.info(`[CACHE HIT] Found base layout for slug: ${pageSlug}`);
      return JSON.parse(cachedLayout);
    }
  } catch (error) {
    logger.warn("Redis cache check failed", {
      ...context,
      error: error.message,
    });
  }

  logger.info(`[CACHE MISS] Fetching fresh base layout for slug: ${pageSlug}`);

  try {
    const strapiLayout = await fetchLayoutFromStrapi(pageSlug);

    if (!strapiLayout || strapiLayout.length === 0) {
      return [];
    }

    const productIds = collectProductIds(strapiLayout);
    // No explicit channel → resolves from the request context (tenant-safe).
    const productsMap = await fetchProductsFromSaleor(productIds);
    baseLayout = enrichLayout(strapiLayout, productsMap);

    // Cache result
    await redisClient.setex(
      baseCacheKey,
      shopCacheTtl(),
      JSON.stringify(baseLayout),
    );

    // MODIFIED: The final step of loading Artemis blocks is removed.
    // We now return the pure, enriched base layout.
    return baseLayout;
  } catch (error) {
    logger.error("Failed to fetch page layout", {
      error: error.message,
      stack: error.stack,
      ...context,
    });
    throw new Error("Failed to fetch page layout");
  }
}

/**
 * Fetches and enriches the product page layout.
 * This is similar to fetchPageLayout but reads from the 'product-pages' collection.
 * If no custom layout is found, returns an empty array.
 */
export async function fetchProductLayout(productSlug) {
  const context = { productSlug };

  if (typeof productSlug !== "string" || !productSlug.trim()) {
    throw new Error("Invalid product slug provided");
  }

  const productShopPrefix = (RequestContextStore.get().shopId || 'default');
  const cacheKey = `layout:product:${productShopPrefix}:${productSlug}`;

  // Check cache
  try {
    const cachedLayout = await redisClient.get(cacheKey);
    if (cachedLayout) {
      logger.info(`[CACHE HIT] Found product layout for slug: ${productSlug}`);
      return JSON.parse(cachedLayout);
    }
  } catch (error) {
    logger.warn("Redis cache check failed for product layout", {
      ...context,
      error: error.message,
    });
  }

  logger.info(
    `[CACHE MISS] Fetching fresh product layout for slug: ${productSlug}`,
  );

  try {
    // Fetch from Strapi – collection type "product-page" → API plural "product-pages"
    const dynamicPopulate = {
      layout: {
        on: { ...schemaResolver.getPopulateConfig() },
      },
    };

    const response = await withRetry(
      () =>
        strapiCircuitBreaker.execute(() =>
          strapiClient.get("/api/product-pages", {
            params: {
              "filters[slug][$eq]": productSlug,
              populate: dynamicPopulate,
            },
          }),
        ),
      3,
      1000,
      { function: "fetchProductLayout", productSlug },
    );

    const strapiLayout = response.data?.data?.[0]?.layout || [];

    if (strapiLayout.length === 0) {
      logger.warn(
        `No custom layout for product ${productSlug}, returning empty array`,
      );
      return [];
    }

    // Enrich with Saleor products (reuses same logic)
    const productIds = collectProductIds(strapiLayout);
    // No explicit channel → resolves from the request context (tenant-safe).
    const productsMap = await fetchProductsFromSaleor(productIds);
    const enrichedLayout = enrichLayout(strapiLayout, productsMap);

    // Cache result
    await redisClient.setex(
      cacheKey,
      shopCacheTtl(),
      JSON.stringify(enrichedLayout),
    );

    return enrichedLayout;
  } catch (error) {
    logger.error("Failed to fetch product layout", {
      error: error.message,
      stack: error.stack,
      ...context,
    });
    throw new Error("Failed to fetch product layout");
  }
}

/**
 * Fetches an animated-badge from Strapi by its card_slug.
 */
export async function fetchAnimatedBadge(cardSlug) {
  const context = { cardSlug, function: "fetchAnimatedBadge" };

  const badgeShopPrefix = (RequestContextStore.get().shopId || 'default');
  const cacheKey = `layout:badge:${badgeShopPrefix}:${cardSlug}`;
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) {
      logger.info(`[CACHE HIT] Found animated badge for slug: ${cardSlug}`);
      return JSON.parse(cached);
    }
  } catch (error) {
    logger.warn("Redis cache check failed for animated badge", {
      ...context,
      error: error.message,
    });
  }

  try {
    const response = await withRetry(
      () =>
        strapiCircuitBreaker.execute(() =>
          strapiClient.get("/api/animated-badges", {
            params: {
              "filters[card_slug][$eq]": cardSlug,
              populate: { lottie_file: true },
            },
          }),
        ),
      3,
      1000,
      { ...context, function: "fetchAnimatedBadge" },
    );

    const badge = response.data?.data?.[0] || null;

    if (!badge) {
      logger.warn(`No animated badge found for slug: ${cardSlug}`);
      return null;
    }

    await redisClient.setex(cacheKey, shopCacheTtl(), JSON.stringify(badge));
    return badge;
  } catch (error) {
    logger.error("Failed to fetch animated badge", {
      error: error.message,
      stack: error.stack,
      ...context,
    });
    throw new Error("Failed to fetch animated badge");
  }
}

/**
 * Fetches all animated-badges from Strapi and returns a slug→badge map.
 */
export async function fetchAnimatedBadgesMap() {
  const allBadgesShop = (RequestContextStore.get().shopId || 'default');
  const cacheKey = `layout:badges:all:${allBadgesShop}`;
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {}

  try {
    const response = await withRetry(
      () =>
        strapiCircuitBreaker.execute(() =>
          strapiClient.get("/api/animated-badges", {
            params: {
              populate: { lottie_file: true },
              "pagination[pageSize]": 100,
            },
          }),
        ),
      3,
      1000,
      { function: "fetchAnimatedBadgesMap" },
    );

    const badges = response.data?.data || [];
    const map = {};
    for (const badge of badges) {
      if (badge.card_slug) {
        map[badge.card_slug] = {
          titleh1: badge.titleh1 || "",
          titleh2: badge.titleh2 || "",
          titleh3: badge.titleh3 || "",
          lottie_file: badge.lottie_file
            ? { url: badge.lottie_file.url }
            : undefined,
        };
      }
    }

    await redisClient.setex(cacheKey, shopCacheTtl(), JSON.stringify(map));
    return map;
  } catch (error) {
    logger.error("Failed to fetch animated badges map", {
      error: error.message,
    });
    return {};
  }
}

// =================================================================================
// DRAFT FETCH FUNCTIONS (Preview — no caching)
// =================================================================================

/**
 * Fetches draft page layout directly from Strapi, bypassing all caches.
 * Used exclusively for Strapi preview rendering.
 */
export async function fetchDraftPageLayout(pageSlug) {
  const dynamicPopulate = {
    layout: {
      on: { ...schemaResolver.getPopulateConfig() },
    },
  };

  const response = await strapiCircuitBreaker.execute(() =>
    strapiClient.get("/api/pages", {
      params: {
        "filters[slug][$eq]": pageSlug,
        populate: dynamicPopulate,
        status: "draft",
      },
    }),
  );

  const layout = response.data?.data?.[0]?.layout || [];

  const productIds = collectProductIds(layout);
  // No explicit channel → resolves from the request context (tenant-safe).
  const productsMap = await fetchProductsFromSaleor(productIds);

  return enrichLayout(layout, productsMap);
}

/**
 * Fetches draft product page layout directly from Strapi, bypassing all caches.
 * Used exclusively for Strapi preview rendering.
 */
export async function fetchDraftProductLayout(productSlug) {
  const dynamicPopulate = {
    layout: {
      on: { ...schemaResolver.getPopulateConfig() },
    },
  };

  const response = await strapiCircuitBreaker.execute(() =>
    strapiClient.get("/api/product-pages", {
      params: {
        "filters[slug][$eq]": productSlug,
        populate: dynamicPopulate,
        status: "draft",
      },
    }),
  );

  const strapiLayout = response.data?.data?.[0]?.layout || [];

  const productIds = collectProductIds(strapiLayout);
  // No explicit channel → request context, else default (preview has no shop).
  const productsMap = await fetchProductsFromSaleor(productIds);

  return enrichLayout(strapiLayout, productsMap);
}

process.on("SIGTERM", async () => {
  // sharedRedisClient is managed by cache.service — no separate disconnect needed
});

/**
 * List all published CMS page slugs (lightweight — slug/updatedAt only).
 * Used by the web app's sitemap generator to discover [...slug] pages.
 * @returns {Promise<Array<{slug: string, updatedAt: string|null}>>}
 */
export async function listPageSlugs() {
  // Phase-1 multi-tenancy: Strapi base URL is per-shop, so slug lists differ.
  const slugShop = RequestContextStore.get().shopId || 'default';
  const cacheKey = `layout:page-slugs:${slugShop}`;
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {
    /* cache miss is fine */
  }

  try {
    const response = await strapiCircuitBreaker.execute(() =>
      strapiClient.get("/api/pages", {
        params: {
          "fields[0]": "slug",
          "fields[1]": "updatedAt",
          "sort[0]": "updatedAt:desc",
          "pagination[pageSize]": 200,
        },
        timeout: 5000,
      }),
    );
    const pages = (response.data?.data || [])
      .map((p) => ({
        slug: p?.slug || p?.attributes?.slug,
        updatedAt: p?.updatedAt || p?.attributes?.updatedAt || null,
      }))
      .filter((p) => p.slug);

    // Cache for 1 hour
    await redisClient.setex(cacheKey, 3600, JSON.stringify(pages));
    return pages;
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(
        `Strapi content type "page" not available (HTTP ${error.response?.status}) — returning empty page list.`
      );
      return [];
    }
    logger.error("Failed to list page slugs", { error: error.message });
    return [];
  }
}

/**
 * Fetches page metadata (title, slug) for SEO.
 * Lightweight — only retrieves the page title, not the full layout.
 */
export async function fetchPageMeta(pageSlug) {
  const context = { pageSlug, function: "fetchPageMeta" };
  try {
    const response = await strapiCircuitBreaker.execute(() =>
      strapiClient.get("/api/pages", {
        params: { "filters[slug][$eq]": pageSlug },
        timeout: 3000,
      }),
    );
    const page = response.data?.data?.[0];
    if (!page) return null;
    return {
      title: page.title || pageSlug,
      slug: page.slug || pageSlug,
    };
  } catch (error) {
    logger.warn("Failed to fetch page metadata", { ...context, error: error.message });
    return null;
  }
}

/**
 * Clears all Redis layout cache entries for a given slug, or all layout
 * entries if no slug is provided. Called by the cache-purge controller.
 *
 * This clears the keys written by layout.service.js itself (layout:base:*,
 * layout:product:*, layout:badge:*). The route-level multi-tier cache keys
 * are cleared separately via multiTierInvalidate.
 */
export async function clearLayoutCache(slug, shopId) {
  try {
    // Fleet: keys are shop-scoped; clear the calling shop plus legacy
    // unscoped keys. Pass shopId='*' to clear every shop (bulk purge).
    const shop = shopId || RequestContextStore.get().shopId || 'default';
    if (slug) {
      const keys =
        shop === '*'
          ? null // resolved via scan below
          : [
              `layout:base:${shop}:${slug}`,
              `layout:product:${shop}:${slug}`,
              `layout:badge:${shop}:${slug}`,
              // Legacy pre-fleet keys (no shop segment).
              `layout:base:${slug}`,
              `layout:product:${slug}`,
              `layout:badge:${slug}`,
            ];
      if (keys) {
        const deleted = await redisClient.del(...keys);
        logger.info(
          `[CACHE PURGE] Deleted ${deleted} Redis keys for slug: ${slug}`,
        );
      } else {
        // shop '*' — scan this slug across every shop segment.
        const patterns = [
          `layout:base:*:${slug}`,
          `layout:product:*:${slug}`,
          `layout:badge:*:${slug}`,
        ];
        let total = 0;
        for (const pattern of patterns) {
          let cursor = "0";
          do {
            const [nextCursor, found] = await redisClient.scan(
              cursor,
              "MATCH",
              pattern,
              "COUNT",
              100,
            );
            cursor = nextCursor;
            if (found.length > 0) {
              total += await redisClient.del(...found);
            }
          } while (cursor !== "0");
        }
        logger.info(
          `[CACHE PURGE] Deleted ${total} Redis keys for slug across shops: ${slug}`,
        );
      }
    } else {
      // Phase-1 multi-tenancy: no-slug purge stays scoped to the calling
      // shop (shop '*' = every shop, explicit opt-in for bulk operations).
      const scope = shop === '*' ? '*' : shop;
      const patterns = [`layout:base:${scope}:*`, `layout:product:${scope}:*`, `layout:badge:${scope}:*`];
      let total = 0;
      for (const pattern of patterns) {
        let cursor = "0";
        do {
          const [nextCursor, keys] = await redisClient.scan(
            cursor,
            "MATCH",
            pattern,
            "COUNT",
            100,
          );
          cursor = nextCursor;
          if (keys.length > 0) {
            total += await redisClient.del(...keys);
          }
        } while (cursor !== "0");
      }
      logger.info(
        `[CACHE PURGE] Deleted ${total} Redis layout keys (all slugs)`,
      );
    }
  } catch (err) {
    logger.error(
      "[CACHE PURGE] Failed to clear layout Redis cache:",
      err.message,
    );
    throw err;
  }
}
