// File: services/layout.service.js
// PixelStack Lite — Strapi-only layout service (no Saleor).

import { createClient } from "redis";
import axios from "axios";
import { logger } from "../utils/logger.js";
import {
  STRAPI_API_URL,
  STRAPI_API_TOKEN,
  STRAPI_MEDIA_URL,
} from "../config/index.js";
import { StrapiSchemaResolver } from "../utils/strapi-schema-resolver.js";
import path from "path";
import { fileURLToPath } from "url";

// =================================================================================
// INITIALIZATION AND CONFIG
// =================================================================================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const schemasDir =
  process.env.STRAPI_SCHEMAS_DIR ||
  path.join(__dirname, "../../../cms/src/components");
const schemaResolver = new StrapiSchemaResolver(schemasDir);
schemaResolver.init();

const CACHE_TTL = parseInt(process.env.LAYOUT_CACHE_TTL) || 600;

// =================================================================================
// REDIS CLIENT SETUP
// =================================================================================
const redisClient = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379",
});
redisClient.on("error", (err) => logger.error("Redis Client Error", err));
redisClient
  .connect()
  .catch((err) => logger.error("Failed to connect to Redis", err));

if (process.env.NODE_ENV !== "production") {
  redisClient
    .flushAll()
    .then(() => logger.info("[DEV] Redis cache cleared on server restart"))
    .catch((err) => logger.error("[DEV] Failed to clear Redis cache", err));
}

// =================================================================================
// API CLIENTS
// =================================================================================
const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  headers: { Authorization: `Bearer ${STRAPI_API_TOKEN}` },
  timeout: 5000,
});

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
// MEDIA URL RESOLUTION
// =================================================================================
/**
 * Recursively walks an object/array and prefixes relative Strapi media paths
 * (e.g. "/uploads/foo.jpg") with STRAPI_MEDIA_URL so they resolve in the browser.
 * Already-absolute URLs (http://..., https://, data:, blob:) are left untouched.
 */
function resolveMediaUrls(obj) {
  if (typeof obj === "string") {
    if (obj.startsWith("/uploads/")) {
      return `${STRAPI_MEDIA_URL}${obj}`;
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(resolveMediaUrls);
  }

  if (obj !== null && typeof obj === "object") {
    const resolved = {};
    for (const [key, value] of Object.entries(obj)) {
      if (key === "url" && typeof value === "string" && value.startsWith("/")) {
        resolved[key] = `${STRAPI_MEDIA_URL}${value}`;
      } else if (key === "formats" && typeof value === "object" && value !== null) {
        resolved[key] = {};
        for (const [size, variant] of Object.entries(value)) {
          resolved[key][size] = { ...variant };
          if (typeof variant?.url === "string" && variant.url.startsWith("/")) {
            resolved[key][size].url = `${STRAPI_MEDIA_URL}${variant.url}`;
          }
        }
      } else {
        resolved[key] = resolveMediaUrls(value);
      }
    }
    return resolved;
  }

  return obj;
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

  const requestParams = {
    "filters[slug][$eq]": slug,
    populate: dynamicPopulate,
  };

  const response = await withRetry(
    () => strapiClient.get("/api/pages", { params: requestParams }),
    3,
    1000,
    context,
  );
  const layout = response.data?.data?.[0]?.layout || [];

  if (layout.length === 0) {
    logger.warn("No layout components found in Strapi", { slug });
  }

  return layout;
}

// =================================================================================
// MAIN EXPORT
// =================================================================================
/**
 * Fetches the base page layout from Strapi and resolves media URLs.
 *
 * @param {string} pageSlug The slug of the page to fetch.
 * @returns {Promise<Array<object>>} The layout array.
 */
export async function fetchPageLayout(pageSlug) {
  const context = { pageSlug };

  if (typeof pageSlug !== "string" || !pageSlug.trim()) {
    throw new Error("Invalid page slug provided");
  }

  const baseCacheKey = `layout:base:${pageSlug}`;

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

    const resolvedLayout = resolveMediaUrls(strapiLayout);

    await redisClient.setEx(
      baseCacheKey,
      CACHE_TTL,
      JSON.stringify(resolvedLayout),
    );

    return resolvedLayout;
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
 * Fetches a product page layout from Strapi and resolves media URLs.
 */
export async function fetchProductLayout(productSlug) {
  const context = { productSlug };

  if (typeof productSlug !== "string" || !productSlug.trim()) {
    throw new Error("Invalid product slug provided");
  }

  const cacheKey = `layout:product:${productSlug}`;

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
    const dynamicPopulate = {
      layout: {
        on: { ...schemaResolver.getPopulateConfig() },
      },
    };

    const response = await withRetry(
      () =>
        strapiClient.get("/api/product-pages", {
          params: {
            "filters[slug][$eq]": productSlug,
            populate: dynamicPopulate,
          },
        }),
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

    const resolvedLayout = resolveMediaUrls(strapiLayout);

    await redisClient.setEx(
      cacheKey,
      CACHE_TTL,
      JSON.stringify(resolvedLayout),
    );

    return resolvedLayout;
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

  const cacheKey = `layout:badge:${cardSlug}`;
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
        strapiClient.get("/api/animated-badges", {
          params: {
            "filters[card_slug][$eq]": cardSlug,
            populate: { lottie_file: true },
          },
        }),
      3,
      1000,
      { ...context, function: "fetchAnimatedBadge" },
    );

    const badge = response.data?.data?.[0] || null;

    if (!badge) {
      logger.warn(`No animated badge found for slug: ${cardSlug}`);
      return null;
    }

    const resolvedBadge = resolveMediaUrls(badge);
    await redisClient.setEx(cacheKey, CACHE_TTL, JSON.stringify(resolvedBadge));
    return resolvedBadge;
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
  const cacheKey = "layout:badges:all";
  try {
    const cached = await redisClient.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {}

  try {
    const response = await withRetry(
      () =>
        strapiClient.get("/api/animated-badges", {
          params: {
            populate: { lottie_file: true },
            "pagination[pageSize]": 100,
          },
        }),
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
            ? { url: badge.lottie_file.url?.startsWith("/")
                ? `${STRAPI_MEDIA_URL}${badge.lottie_file.url}`
                : badge.lottie_file.url }
            : undefined,
        };
      }
    }

    await redisClient.setEx(cacheKey, CACHE_TTL, JSON.stringify(map));
    return map;
  } catch (error) {
    logger.error("Failed to fetch animated badges map", {
      error: error.message,
    });
    return {};
  }
}

process.on("SIGTERM", async () => {
  if (redisClient.isOpen) {
    await redisClient.quit();
    logger.info("Redis client disconnected");
  }
});

/**
 * Clears all Redis layout cache entries for a given slug, or all layout
 * entries if no slug is provided. Called by the cache-purge controller.
 */
export async function clearLayoutCache(slug) {
  try {
    if (slug) {
      const deleted = await redisClient.del(
        `layout:base:${slug}`,
        `layout:product:${slug}`,
        `layout:badge:${slug}`,
      );
      logger.info(
        `[CACHE PURGE] Deleted ${deleted} Redis keys for slug: ${slug}`,
      );
    } else {
      const patterns = ["layout:base:*", "layout:product:*", "layout:badge:*"];
      let total = 0;
      for (const pattern of patterns) {
        const keys = await redisClient.keys(pattern);
        if (keys.length > 0) {
          total += await redisClient.del(keys);
        }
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
