// src/services/category-tree.service.js
//
// Category tree aggregator — merges the Payload CMS category world with the
// Saleor commerce world into one frontend-ready tree.
//
// Payload (tenant-scoped collections `categories` + `category-pages`):
//   Category: name, slug, iconImage, parent (self), link, order
//   CategoryPages: hero_title, hero_subtitle, hero_image,
//                  featured_products { title, subtitle, prod_id[] { saleor_id } }
// Saleor (table `product_category` + GraphQL):
//   slug-matched to every Payload node → { id, name, slug, globalId }
//   featured saleor_ids → enriched product nodes (thumbnail, pricing)
//
// Endpoints served:
//   GET /api/category-tree        → L0 roots (each with L1 → L2 nested)
//   GET /api/category-tree/:slug  → single node detail (breadcrumb, hero,
//                                   featured products, L1 islands with L2 chips)
//
// Safety notes:
//   - Payload collection missing (404) → empty tree, never throws.
//   - Saleor failure → tree still returned, enrichment fields are null/[].
//   - Tree is built in JS from ONE flat Payload fetch (no deep/recursive
//     populate storms). Roots = nodes never referenced as a child.

import { logger } from "../utils/logger.js";
import { CHANNEL } from "../config/index.js";
import { getSecret } from "./secret-store.service.js";
import { payloadCircuitBreaker } from "./circuit-breaker.service.js";
import { redisClient as sharedRedisClient } from "../services/cache.service.js";
import { saleorDb } from "../config/saleor-db.js";
import { sql } from "drizzle-orm";
import { toGlobalId } from "../utils/saleor-id.js";
import { fetchProductsFromSaleor } from "./layout.service.js";
import { searchProducts } from "./productsSearch.service.js";
import { RequestContextStore } from "../core/request-context.js";
import {
  currentTenantId,
  fetchPayloadCategoryPageDoc,
  listPayloadCategories,
} from "./payload-cms.service.js";

const redisClient = sharedRedisClient;
const DEFAULT_SALEOR_CHANNEL = CHANNEL || "default-channel";
const CACHE_TTL = 600; // 10 minutes — same as layout + bento caches
// Phase-1 multi-tenancy: every category-tree key is shop-partitioned.
// Shape: category:tree:s:<shop>:all and category:tree:s:<shop>:<slug>.
// (Different shops have different Saleor channels/engines — an unscoped key
// would serve shop A's tree to shop B.)
const treeShop = () => {
  try {
    return RequestContextStore.get()?.shopId || 'default';
  } catch {
    return 'default';
  }
};
const TREE_CACHE_KEY = () => `category:tree:s:${treeShop()}:all`;

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');
const MEDIA_BUCKET = 'saleor-media';
const nodeCacheKey = (slug, shop) =>
  `category:tree:s:${shop || treeShop()}:${slug}`;

// ============================================================================
// Payload fetch + shape adapter
// ============================================================================
// The shaping code below consumes Strapi-shaped nodes
// ({id,title,slug,link,order,icon_image,parent,children}). Payload stores
// the same data under slightly different names (name/iconImage, parent-only
// self-relation), so ONE adapter normalizes at the boundary and nothing
// downstream changes.

/** Payload upload doc → Strapi-like media ({url, alternativeText, formats}). */
function toTreeMedia(doc) {
  if (!doc || typeof doc !== "object" || !doc.url) return null;
  const formats = {};
  for (const [key, s] of Object.entries(doc.sizes || {})) {
    if (s?.url) formats[key] = { url: s.url, width: s.width || null };
  }
  return {
    url: doc.url,
    alternativeText: doc.alt || null,
    formats,
  };
}

/** Shallow node (no children yet — linked after the flat fetch). */
function toTreeNode(doc) {
  const parent = doc?.parent;
  const parentObj =
    parent && typeof parent === "object"
      ? {
          id: parent.id,
          title: parent.name || parent.title || "",
          slug: parent.slug || "",
          parent: null,
        }
      : null;
  return {
    id: doc.id,
    title: doc.name || doc.title || "",
    slug: doc.slug || "",
    link: doc.link || null,
    order: doc.order,
    icon_image: toTreeMedia(doc.iconImage),
    parent: parentObj,
    parentId: parentObj?.id ?? (typeof parent === "number" || typeof parent === "string" ? parent : null),
    children: [],
  };
}

/** Link flat nodes into parent→children (Payload only stores the parent side). */
function linkChildren(flat) {
  const byId = new Map(flat.map((n) => [n.id, n]));
  for (const node of flat) {
    const pid = node.parentId ?? node.parent?.id;
    if (pid != null && byId.has(pid) && pid !== node.id) {
      byId.get(pid).children.push(node);
      if (!node.parent || typeof node.parent !== "object") {
        const p = byId.get(pid);
        node.parent = { id: p.id, title: p.title, slug: p.slug, parent: p.parent || null };
      }
    }
  }
  return flat;
}

function isMissingCollection(error) {
  return error?.response?.status === 404;
}

async function fetchAllPayloadCategories() {
  const tenantId = await currentTenantId();
  const docs = await payloadCircuitBreaker.execute(() =>
    listPayloadCategories(tenantId),
  );
  return linkChildren((docs || []).map(toTreeNode));
}

async function fetchPayloadCategoryNode(slug) {
  const flat = await fetchAllPayloadCategories();
  const node = flat.find((n) => n.slug === slug) || null;
  if (!node) return null;
  // Attach the category-page doc (hero + featured) for the detail view.
  try {
    const tenantId = await currentTenantId();
    const pageDoc = await fetchPayloadCategoryPageDoc(slug, tenantId);
    if (pageDoc) node.category_page = pageDoc;
  } catch {
    /* page is optional */
  }
  return node;
}

/** Manual order first (empty last), title second — deterministic rail. */
function byOrderTitle(a, b) {
  const ao = Number.isFinite(a?.order) ? a.order : Number.MAX_SAFE_INTEGER;
  const bo = Number.isFinite(b?.order) ? b.order : Number.MAX_SAFE_INTEGER;
  if (ao !== bo) return ao - bo;
  return String(a?.title || "").localeCompare(String(b?.title || ""));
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
// Saleor product counts (subtree-aware) + node products
// ============================================================================

let productCountsCache = null;
let productCountsCacheAt = 0;
const COUNTS_TTL_MS = 5 * 60 * 1000;

function activeChannelSlug() {
  try {
    return RequestContextStore.get()?.channelSlug || DEFAULT_SALEOR_CHANNEL;
  } catch {
    // No request scope (e.g. cache warming) → default channel.
    return DEFAULT_SALEOR_CHANNEL;
  }
}

/**
 * Map Saleor category numeric id → product count INCLUDING descendants.
 * Single light query (id + path per product); path root→leaf already
 * contains every ancestor id (see view-ddl category_path).
 */
async function getCategoryProductCounts() {
  const now = Date.now();
  if (productCountsCache && now - productCountsCacheAt < COUNTS_TTL_MS) {
    return productCountsCache;
  }
  const empty = new Map();
  try {
    const channel = activeChannelSlug();
    const result = await saleorDb.execute(
      sql`SELECT category_id, category_path FROM products_search_view WHERE channel_slug = ${channel}`,
    );
    const counts = new Map();
    for (const row of result.rows || []) {
      let path = row.category_path;
      if (typeof path === "string") {
        try { path = JSON.parse(path); } catch { path = []; }
      }
      const ids = new Set();
      if (Array.isArray(path)) {
        for (const n of path) {
          if (n?.id != null) ids.add(Number(n.id));
        }
      }
      if (row.category_id != null) ids.add(Number(row.category_id));
      for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
    }
    productCountsCache = counts;
    productCountsCacheAt = now;
    return counts;
  } catch (error) {
    logger.warn("[CategoryTree] Product counts unavailable", {
      error: error.message,
    });
    return empty;
  }
}

function countFor(node, saleorMap, counts) {
  const ref = node?.slug ? saleorMap.get(String(node.slug).toLowerCase()) : null;
  if (!ref) return 0;
  return counts.get(Number(ref.id)) || 0;
}

/**
 * Preview products per L0 root (for section strips) — ONE query, grouped
 * in JS by deepest matching Saleor category rolled up to its L0.
 * Cached with the tree; failures yield empty previews (never fatal).
 */
const PREVIEW_PER_L0 = 6;
async function getL0Previews(shapedRoots) {
  const out = new Map(shapedRoots.map((r) => [r.slug, []]));
  try {
    // saleorId → strapi slug for every matched node in the tree
    const saleorToSlug = new Map();
    const slugToL0 = new Map();
    const walk = (node, l0slug) => {
      slugToL0.set(node.slug, l0slug);
      if (node.saleor?.id != null) saleorToSlug.set(Number(node.saleor.id), node.slug);
      for (const c of node.children || []) walk(c, l0slug);
    };
    for (const r of shapedRoots) walk(r, r.slug);

    const channel = activeChannelSlug();
    const result = await saleorDb.execute(
      sql`SELECT id, name, slug, min_price, currency, thumbnail_url, category_path
          FROM products_search_view WHERE channel_slug = ${channel}
          ORDER BY created_at DESC LIMIT 800`,
    );
    for (const row of result.rows || []) {
      let path = row.category_path;
      if (typeof path === "string") {
        try { path = JSON.parse(path); } catch { path = []; }
      }
      const ids = [];
      if (Array.isArray(path)) {
        for (let i = path.length - 1; i >= 0; i--) {
          if (path[i]?.id != null) ids.push(Number(path[i].id));
        }
      }
      if (row.category_id != null) ids.unshift(Number(row.category_id));
      let l0slug = null;
      for (const id of ids) {
        const s = saleorToSlug.get(id);
        if (s && slugToL0.has(s)) { l0slug = slugToL0.get(s); break; }
      }
      if (!l0slug || (out.get(l0slug) || []).length >= PREVIEW_PER_L0) continue;
      const price = parseFloat(row.min_price) || 0;
      out.get(l0slug).push({
        id: row.id,
        name: row.name,
        slug: row.slug,
        price,
        currency: row.currency || null,
        image: row.thumbnail_url ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.thumbnail_url}` : null,
      });
    }
  } catch (error) {
    logger.warn("[CategoryTree] Preview products unavailable", {
      error: error.message,
    });
  }
  return out;
}

/**
 * First N enriched products of a Saleor category (subtree-aware, same
 * engine as the listing pages). Cached upstream with the node detail.
 */
async function fetchNodeProducts(saleorGlobalId) {
  try {
    const result = await searchProducts({
      categories: [saleorGlobalId],
      first: 12,
      sortBy: "created_at",
      sortDir: "DESC",
    });
    const products = (result?.data?.products || []).map((p) => ({
      id: p.id,
      globalId: p.globalId || null,
      name: p.name,
      slug: p.slug,
      price: p.price,
      originalPrice: p.originalPrice ?? null,
      currency: p.currency ?? null,
      image: p.image || null,
    }));
    return { products, total: result?.data?.total ?? products.length };
  } catch (error) {
    logger.warn("[CategoryTree] Node products unavailable", {
      error: error.message,
    });
    return { products: [], total: 0 };
  }
}

// ============================================================================
// Shaping
// ============================================================================

function mediaUrl(media) {
  if (!media?.url) return null;
  // Pass through responsive formats (url + width only — keeps payload lean).
  const formats = {};
  for (const [key, f] of Object.entries(media.formats || {})) {
    if (f?.url) formats[key] = { url: f.url, width: f.width || null };
  }
  return {
    url: media.url,
    alternativeText: media.alternativeText || null,
    formats,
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
function shapeL1(node, saleorMap, counts) {
  // Sort raw nodes (they carry `order`) before shaping strips it.
  const rawChildren = Array.isArray(node.children)
    ? [...node.children].sort(byOrderTitle)
    : [];
  const l2 = rawChildren.map((c) => ({
    ...shapeLeaf(c),
    saleor: matchSaleor(c, saleorMap),
    productCount: counts ? countFor(c, saleorMap, counts) : 0,
  }));
  return {
    id: node.id,
    title: node.title || "",
    slug: node.slug || "",
    link: node.link || null,
    icon: mediaUrl(node.icon_image),
    saleor: matchSaleor(node, saleorMap),
    productCount: counts ? countFor(node, saleorMap, counts) : 0,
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
export function buildTree(flatNodes, saleorMap, counts) {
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
    productCount: counts ? countFor(root, saleorMap, counts) : 0,
    children: ([...(root.children || [])].sort(byOrderTitle)).map((c) => {
      const full = c?.id != null && byId.has(c.id) ? byId.get(c.id) : c;
      return shapeL1(full || {}, saleorMap, counts);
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
    const entry = await payloadCircuitBreaker.execute(() =>
      fetchPayloadCategoryOverview(),
    );
    if (!entry || (!entry.hero_title && !entry.hero_subtitle && !entry.hero_image)) {
      return null;
    }
    return {
      heroTitle: entry.hero_title || "",
      heroSubtitle: entry.hero_subtitle || "",
      heroImage: mediaUrl(toTreeMedia(entry.hero_image)),
    };
  } catch (error) {
    if (isMissingCollection(error)) return null;
    logger.warn("[CategoryTree] Overview fetch failed — continuing without it", {
      error: error.message,
    });
    return null;
  }
}

export async function fetchCategoryTree() {
  try {
    const cached = await redisClient.get(TREE_CACHE_KEY());
    if (cached) return JSON.parse(cached);
  } catch {
    /* cache miss is fine */
  }

  let flat = [];
  try {
    flat = await fetchAllPayloadCategories();
  } catch (error) {
    if (isMissingCollection(error)) {
      logger.warn(
        `[CategoryTree] Payload "categories" collection missing (HTTP ${error.response?.status}). Returning empty tree.`,
      );
      return EMPTY_TREE;
    }
    logger.debug("[CategoryTree] Payload CMS unreachable — serving cached/empty tree", {
      error: error.message,
    });
    // The Payload service is optional in this stack (content lives in Strapi
    // / is absent entirely). A dead host must not throw — return the empty
    // tree so category pages degrade gracefully.
    return EMPTY_TREE;
  }

  const saleorMap = await getSaleorCategoryMap();
  const counts = await getCategoryProductCounts();
  const overview = await fetchCategoryOverview();
  const roots = buildTree(flat, saleorMap, counts);
  const previews = await getL0Previews(roots);
  for (const r of roots) r.preview = previews.get(r.slug) || [];
  const tree = { data: roots, overview };

  try {
    await redisClient.setex(TREE_CACHE_KEY(), CACHE_TTL, JSON.stringify(tree));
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
    node = await fetchPayloadCategoryNode(slug);
  } catch (error) {
    if (isMissingCollection(error)) {
      logger.warn(`[CategoryTree] Payload "categories" collection missing — no node for "${slug}".`);
      return null;
    }
    logger.error("[CategoryTree] Failed to fetch category node", {
      slug,
      error: error.message,
    });
    throw new Error("Failed to fetch category node from Payload CMS");
  }
  if (!node) return null;

  const saleorMap = await getSaleorCategoryMap();
  const counts = await getCategoryProductCounts();
  const page = shapePage(node.category_page);

  // Enrich featured saleor_ids (single Saleor batch — same as layout.service)
  if (page && page.featuredIds.length > 0) {
    try {
      // No explicit channel → resolves from the request context (tenant-safe).
      const productsMap = await fetchProductsFromSaleor(page.featuredIds);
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

  const nodeSaleor = matchSaleor(node, saleorMap);

  // Category products (same engine as the listing pages — enriched,
  // subtree-aware, cached with the node; layout.service philosophy).
  let nodeProducts = [];
  let nodeTotal = 0;
  if (nodeSaleor?.globalId) {
    ({ products: nodeProducts, total: nodeTotal } = await fetchNodeProducts(
      nodeSaleor.globalId,
    ));
  }

  const detail = {
    id: node.id,
    title: node.title || "",
    slug: node.slug || "",
    link: node.link || null,
    icon: mediaUrl(node.icon_image),
    saleor: nodeSaleor,
    productCount: counts ? countFor(node, saleorMap, counts) : nodeTotal,
    breadcrumb: buildBreadcrumb(node),
    page,
    products: nodeProducts,
    totalProducts: nodeTotal,
    children: [...(node.children || [])]
      .sort(byOrderTitle)
      .map((c) => shapeL1(c, saleorMap, counts)),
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
// shopId='*' (default) purges across shops — the admin purge panel is
// platform-global by design. Pass an explicit shop to scope the purge.
export async function clearCategoryCache(slug, shopId = '*') {
  try {
    if (slug) {
      if (shopId === '*') {
        // Cross-shop slug purge: scan every shop segment for this slug.
        let total = 0;
        let cursor = "0";
        do {
          const [nextCursor, keys] = await redisClient.scan(
            cursor, "MATCH", `category:tree:s:*:${slug}`, "COUNT", 100,
          );
          cursor = nextCursor;
          if (keys.length > 0) total += await redisClient.del(...keys);
        } while (cursor !== "0");
        // Legacy unscoped key (pre-fleet).
        total += await redisClient.del(`category:tree:${slug}`);
        logger.info(`[CACHE PURGE] Deleted ${total} category keys for slug across shops: ${slug}`);
      } else {
        const deleted = await redisClient.del(nodeCacheKey(slug, shopId));
        logger.info(`[CACHE PURGE] Deleted ${deleted} category keys for slug: ${slug}`);
      }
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
