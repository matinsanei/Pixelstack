// src/services/category-tree.service.js
//
// Category tree aggregator — merges the Strapi CMS category world with the
// Saleor commerce world into one frontend-ready tree.
//
// Strapi (collections `category` + `category-page`):
//   Category: title, slug, icon_image, category_page (1:1), children (1:N self)
//   CategoryPage: hero_title, hero_subtitle, hero_image,
//                 featured_products { title, subtitle, prod_id[] { saleor_id } }
// Saleor (table `product_category` + GraphQL):
//   slug-matched to every Strapi node → { id, name, slug, globalId }
//   featured saleor_ids → enriched product nodes (thumbnail, pricing)
//
// Endpoints served:
//   GET /api/category-tree        → L0 roots (each with L1 → L2 nested)
//   GET /api/category-tree/:slug  → single node detail (breadcrumb, hero,
//                                   featured products, L1 islands with L2 chips)
//
// Safety notes:
//   - Strapi collection missing (404) → empty tree, never throws.
//   - Saleor failure → tree still returned, enrichment fields are null/[].
//   - Tree is built in JS from ONE flat Strapi fetch (no deep/recursive
//     populate storms). Roots = nodes never referenced as a child.

import axios from "axios";
import { logger } from "../utils/logger.js";
import { STRAPI_API_URL, CHANNEL } from "../config/index.js";
import { getSecret } from "./secret-store.service.js";
import { strapiCircuitBreaker } from "./circuit-breaker.service.js";
import { redisClient as sharedRedisClient } from "../services/cache.service.js";
import { isStrapiContentTypeMissing } from "../utils/strapi-errors.js";
import { saleorDb } from "../config/saleor-db.js";
import { sql } from "drizzle-orm";
import { toGlobalId } from "../utils/saleor-id.js";
import { fetchProductsFromSaleor } from "./layout.service.js";

const redisClient = sharedRedisClient;
const DEFAULT_SALEOR_CHANNEL = CHANNEL || "default-channel";
const CACHE_TTL = 600; // 10 minutes — same as layout + bento caches
const TREE_CACHE_KEY = "category:tree:all";
const nodeCacheKey = (slug) => `category:tree:${slug}`;

const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  timeout: 8000,
});

// Token is DB-backed (secret-store) — resolved per request, no restart needed.
strapiClient.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${getSecret("STRAPI_API_TOKEN")}`;
  return config;
});

// ============================================================================
// Strapi fetch
// ============================================================================

const IMAGE_FIELDS = { fields: ["url", "alternativeText"] };

/** Populate for the LIGHT tree call (rail/nav — no page bodies). */
function treePopulate() {
  return {
    icon_image: IMAGE_FIELDS,
    children: {
      fields: ["title", "slug", "link", "order"],
      populate: {
        icon_image: IMAGE_FIELDS,
        children: { fields: ["title", "slug", "link", "order"] },
      },
    },
  };
}

/** Populate for the FULL node-detail call (hero + featured + 2 levels). */
function nodePopulate() {
  return {
    icon_image: IMAGE_FIELDS,
    parent: { fields: ["title", "slug"] },
    children: {
      fields: ["title", "slug", "link", "order"],
      populate: {
        icon_image: IMAGE_FIELDS,
        children: { fields: ["title", "slug", "link", "order"] },
      },
    },
    category_page: {
      fields: ["hero_title", "hero_subtitle"],
      populate: {
        hero_image: IMAGE_FIELDS,
        featured_products: { populate: { prod_id: true } },
      },
    },
  };
}

/** Manual order first (empty last), title second — deterministic rail. */
function byOrderTitle(a, b) {
  const ao = Number.isFinite(a?.order) ? a.order : Number.MAX_SAFE_INTEGER;
  const bo = Number.isFinite(b?.order) ? b.order : Number.MAX_SAFE_INTEGER;
  if (ao !== bo) return ao - bo;
  return String(a?.title || "").localeCompare(String(b?.title || ""));
}

async function fetchAllStrapiCategories(light) {
  const response = await strapiCircuitBreaker.execute(() =>
    strapiClient.get("/api/categories", {
      params: {
        fields: ["title", "slug", "link", "order"],
        populate: light ? treePopulate() : nodePopulate(),
        "pagination[pageSize]": 200,
        "sort[0]": "order:asc",
        "sort[1]": "title:asc",
      },
    }),
  );
  return response.data?.data || [];
}

async function fetchStrapiCategoryBySlug(slug) {
  const response = await strapiCircuitBreaker.execute(() =>
    strapiClient.get("/api/categories", {
      params: {
        "filters[slug][$eq]": slug,
        fields: ["title", "slug"],
        populate: nodePopulate(),
        "pagination[pageSize]": 1,
      },
    }),
  );
  return response.data?.data?.[0] || null;
}

// ============================================================================
// Saleor category match (slug → commerce category)
// ============================================================================

let saleorCategoryCache = null;
let saleorCategoryCacheAt = 0;
const SALEOR_CAT_TTL_MS = 5 * 60 * 1000;

/** id/name/slug of every Saleor category, keyed by lowercased slug. */
async function getSaleorCategoryMap() {
  const now = Date.now();
  if (saleorCategoryCache && now - saleorCategoryCacheAt < SALEOR_CAT_TTL_MS) {
    return saleorCategoryCache;
  }
  try {
    const result = await saleorDb.execute(
      sql`SELECT id, name, slug FROM product_category`,
    );
    const map = new Map();
    for (const row of result.rows || []) {
      if (!row.slug) continue;
      map.set(String(row.slug).toLowerCase(), {
        id: row.id,
        globalId: toGlobalId("Category", row.id),
        name: row.name,
        slug: row.slug,
      });
    }
    saleorCategoryCache = map;
    saleorCategoryCacheAt = now;
    return map;
  } catch (error) {
    logger.warn("[CategoryTree] Saleor category match unavailable", {
      error: error.message,
    });
    return new Map();
  }
}

// ============================================================================
// Shaping
// ============================================================================

function mediaUrl(media) {
  if (!media?.url) return null;
  return {
    url: media.url,
    alternativeText: media.alternativeText || null,
  };
}

/** Minimal node (L2 chips, breadcrumbs): no nested children. */
function shapeLeaf(node) {
  return {
    id: node.id,
    title: node.title || "",
    slug: node.slug || "",
    link: node.link || null,
  };
}

/** L1 node: leaf fields + icon + L2 chips + optional Saleor link. */
function shapeL1(node, saleorMap) {
  // Sort raw nodes (they carry `order`) before shaping strips it.
  const rawChildren = Array.isArray(node.children)
    ? [...node.children].sort(byOrderTitle)
    : [];
  const l2 = rawChildren.map((c) => ({
    ...shapeLeaf(c),
    saleor: matchSaleor(c, saleorMap),
  }));
  return {
    id: node.id,
    title: node.title || "",
    slug: node.slug || "",
    link: node.link || null,
    icon: mediaUrl(node.icon_image),
    saleor: matchSaleor(node, saleorMap),
    children: l2,
  };
}

function matchSaleor(node, saleorMap) {
  if (!node?.slug) return null;
  return saleorMap.get(String(node.slug).toLowerCase()) || null;
}

function shapePage(page) {
  if (!page) return null;
  const featured = page.featured_products || null;
  const saleorIds = Array.isArray(featured?.prod_id)
    ? featured.prod_id.map((p) => p?.saleor_id).filter(Boolean)
    : [];
  return {
    heroTitle: page.hero_title || "",
    heroSubtitle: page.hero_subtitle || "",
    heroImage: mediaUrl(page.hero_image),
    featuredTitle: featured?.title || "",
    featuredSubtitle: featured?.subtitle || "",
    featuredIds: saleorIds,
    featured: [], // filled by Saleor enrichment
  };
}

/**
 * Build L0 roots from a flat list. Roots = nodes never referenced as a
 * child id. Survives missing/incomplete parent links (Strapi self-relation
 * only guarantees the children side).
 */
export function buildTree(flatNodes, saleorMap) {
  const byId = new Map(flatNodes.map((n) => [n.id, n]));
  const childIds = new Set();
  for (const node of flatNodes) {
    for (const child of node.children || []) {
      // children may be full objects or {id}-refs — resolve via byId
      const full = child?.id != null && byId.has(child.id) ? byId.get(child.id) : child;
      if (full?.id != null) childIds.add(full.id);
    }
  }
  const roots = flatNodes.filter((n) => !childIds.has(n.id));
  // Fallback: pure cycle / every node is someone's child → return all as roots
  const effective = (roots.length > 0 ? roots : flatNodes).sort(byOrderTitle);
  return effective.map((root) => ({
    id: root.id,
    title: root.title || "",
    slug: root.slug || "",
    link: root.link || null,
    icon: mediaUrl(root.icon_image),
    saleor: matchSaleor(root, saleorMap),
    children: ([...(root.children || [])].sort(byOrderTitle)).map((c) => {
      const full = c?.id != null && byId.has(c.id) ? byId.get(c.id) : c;
      return shapeL1(full || {}, saleorMap);
    }),
  }));
}

/** Walk the populated `parent` chain into a root→…→parent breadcrumb list. */
function buildBreadcrumb(node) {
  const crumbs = [];
  const seen = new Set();
  let current = node?.parent;
  let depth = 0;
  while (current && current.slug && !seen.has(current.slug) && depth < 10) {
    seen.add(current.slug);
    crumbs.unshift({ id: current.id, title: current.title || "", slug: current.slug });
    current = current.parent;
    depth += 1;
  }
  return crumbs;
}

// ============================================================================
// Public API
// ============================================================================

const EMPTY_TREE = { data: [], overview: null };

/**
 * Global /categories overview hero (Single Type `category-overview`).
 * Missing/unpublished → null (frontend falls back to translated copy).
 */
async function fetchCategoryOverview() {
  try {
    const response = await strapiCircuitBreaker.execute(() =>
      strapiClient.get("/api/category-overview", {
        params: { populate: { hero_image: IMAGE_FIELDS } },
      }),
    );
    const entry = response.data?.data || null;
    if (!entry || (!entry.hero_title && !entry.hero_subtitle && !entry.hero_image)) {
      return null;
    }
    return {
      heroTitle: entry.hero_title || "",
      heroSubtitle: entry.hero_subtitle || "",
      heroImage: mediaUrl(entry.hero_image),
    };
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) return null;
    logger.warn("[CategoryTree] Overview fetch failed — continuing without it", {
      error: error.message,
    });
    return null;
  }
}

export async function fetchCategoryTree() {
  try {
    const cached = await redisClient.get(TREE_CACHE_KEY);
    if (cached) return JSON.parse(cached);
  } catch {
    /* cache miss is fine */
  }

  let flat = [];
  try {
    flat = await fetchAllStrapiCategories(true);
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(
        `[CategoryTree] Strapi "category" collection missing (HTTP ${error.response?.status}). Returning empty tree.`,
      );
      return EMPTY_TREE;
    }
    logger.error("[CategoryTree] Failed to fetch categories from Strapi", {
      error: error.message,
    });
    throw new Error("Failed to fetch category tree from Strapi");
  }

  const saleorMap = await getSaleorCategoryMap();
  const overview = await fetchCategoryOverview();
  const tree = { data: buildTree(flat, saleorMap), overview };

  try {
    await redisClient.setex(TREE_CACHE_KEY, CACHE_TTL, JSON.stringify(tree));
  } catch {
    /* caching is best-effort */
  }
  return tree;
}

export async function fetchCategoryNode(slug) {
  if (!slug || typeof slug !== "string") return null;
  const key = nodeCacheKey(slug);

  try {
    const cached = await redisClient.get(key);
    if (cached) return JSON.parse(cached);
  } catch {
    /* cache miss is fine */
  }

  let node = null;
  try {
    node = await fetchStrapiCategoryBySlug(slug);
  } catch (error) {
    if (isStrapiContentTypeMissing(error)) {
      logger.warn(`[CategoryTree] Strapi "category" collection missing — no node for "${slug}".`);
      return null;
    }
    logger.error("[CategoryTree] Failed to fetch category node", {
      slug,
      error: error.message,
    });
    throw new Error("Failed to fetch category node from Strapi");
  }
  if (!node) return null;

  const saleorMap = await getSaleorCategoryMap();
  const page = shapePage(node.category_page);

  // Enrich featured saleor_ids (single Saleor batch — same as layout.service)
  if (page && page.featuredIds.length > 0) {
    try {
      const productsMap = await fetchProductsFromSaleor(
        page.featuredIds,
        DEFAULT_SALEOR_CHANNEL,
      );
      page.featured = page.featuredIds
        .map((id) => {
          // productsMap is keyed by exact Saleor id; normalize like layout does
          return (
            productsMap[id] ||
            Object.values(productsMap).find((p) => p?.id === id) ||
            null
          );
        })
        .filter(Boolean);
    } catch (error) {
      logger.warn("[CategoryTree] Featured enrichment failed — returning IDs only", {
        slug,
        error: error.message,
      });
    }
  }

  const detail = {
    id: node.id,
    title: node.title || "",
    slug: node.slug || "",
    link: node.link || null,
    icon: mediaUrl(node.icon_image),
    saleor: matchSaleor(node, saleorMap),
    breadcrumb: buildBreadcrumb(node),
    page,
    children: [...(node.children || [])]
      .sort(byOrderTitle)
      .map((c) => shapeL1(c, saleorMap)),
  };

  try {
    await redisClient.setex(key, CACHE_TTL, JSON.stringify(detail));
  } catch {
    /* caching is best-effort */
  }
  return detail;
}

/**
 * Clear category-tree Redis keys (all, or one slug). Called by the
 * cache-purge controller alongside clearLayoutCache.
 */
export async function clearCategoryCache(slug) {
  try {
    if (slug) {
      const deleted = await redisClient.del(nodeCacheKey(slug));
      logger.info(`[CACHE PURGE] Deleted ${deleted} category keys for slug: ${slug}`);
    } else {
      let cursor = "0";
      let total = 0;
      do {
        const [nextCursor, keys] = await redisClient.scan(
          cursor,
          "MATCH",
          "category:tree:*",
          "COUNT",
          100,
        );
        cursor = nextCursor;
        if (keys.length > 0) total += await redisClient.del(...keys);
      } while (cursor !== "0");
      logger.info(`[CACHE PURGE] Deleted ${total} category keys (all)`);
    }
  } catch (err) {
    logger.error("[CACHE PURGE] Failed to clear category cache:", err.message);
    throw err;
  }
}
