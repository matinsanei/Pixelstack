// src/services/search.service.js
import { saleorDb } from '../config/saleor-db.js';
import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { toGlobalId } from '../utils/saleor-id.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');
const MEDIA_BUCKET = 'saleor-media';

// Identity-first ranking: people, then shops, then products, then categories.
const rankType = (t) =>
  t === "person" ? 0 : t === "shop" ? 1 : t === "product" ? 2 : 3;

/**
 * Full-text search for products (via materialized view) + categories (via ILIKE).
 * product_category has no search_vector column, so category search uses ILIKE.
 */
export const fetchSearchSuggestions = async (query) => {
  const searchTerm = query?.trim();
  if (!searchTerm || searchTerm.length < 2) {
    return [];
  }

  try {
    // 1. Product search — hybrid exact FTS + fuzzy fallback (pg_trgm).
    // Old Fuse.js stack (threshold 0.4) tolerated single-letter typos; strict FTS broke that.
    // We restore tolerance via OR of: FTS (GIN), ILIKE substring, and pg_trgm similarity>0.2.
    // pg_trgm is already installed on saleor-db (1.6). GIN trigram indexes are added in view-ddl.ts.
    // Rank is the greatest of ts_rank and similarity so typo matches still surface top.
    const productResults = await saleorDb.execute(sql`
      SELECT
        id,
        name,
        slug,
        seo_title,
        min_price AS price,
        currency,
        thumbnail_url AS image,
        'product' AS type,
        GREATEST(
          ts_rank(search_vector, plainto_tsquery('english', ${searchTerm})),
          COALESCE(similarity(COALESCE(name,''), ${searchTerm}), 0),
          COALESCE(similarity(COALESCE(variant_names,''), ${searchTerm}), 0) * 0.8,
          CASE WHEN name ILIKE '%' || ${searchTerm} || '%' THEN 0.5
               WHEN COALESCE(variant_names,'') ILIKE '%' || ${searchTerm} || '%' THEN 0.35
               ELSE 0 END
        ) AS rank
      FROM products_search_view
      WHERE
        search_vector @@ plainto_tsquery('english', ${searchTerm})
        OR name ILIKE '%' || ${searchTerm} || '%'
        OR COALESCE(variant_names,'') ILIKE '%' || ${searchTerm} || '%'
        OR COALESCE(category_name,'') ILIKE '%' || ${searchTerm} || '%'
        OR similarity(COALESCE(name,''), ${searchTerm}) > 0.2
        OR similarity(COALESCE(variant_names,''), ${searchTerm}) > 0.2
      ORDER BY rank DESC
      LIMIT 7
    `);

    // 2. Category search — ILIKE + trigram fuzzy. GIN trigram index added via view-ddl.ts.
    // NOTE: categories carry no price — NULL (never 0) so storefronts can't
    // render a bogus "0 Toman / $0" next to a category suggestion.
    const categoryResults = await saleorDb.execute(sql`
      SELECT
        id,
        name,
        slug,
        NULL AS price,
        NULL AS currency,
        NULL AS image,
        'category' AS type,
        GREATEST(
          CASE
            WHEN lower(name) = lower(${searchTerm}) THEN 1.0
            WHEN lower(name) ILIKE '%' || lower(${searchTerm}) || '%' THEN 0.8
            ELSE 0.0
          END,
          COALESCE(similarity(COALESCE(name,''), ${searchTerm}), 0)
        ) AS rank
      FROM product_category
      WHERE name ILIKE '%' || ${searchTerm} || '%'
         OR similarity(COALESCE(name,''), ${searchTerm}) > 0.2
      ORDER BY rank DESC
      LIMIT 3
    `);

    // 1.5 People + shops (platform DB). Fail-soft: social discovery must
    // never break product search — each block is independently guarded.
    let personResults = [];
    try {
      const clean = searchTerm.replace(/[%_]/g, "").slice(0, 40);
      if (clean.length >= 2) {
        const people = await db.execute(sql`
          SELECT username, display_name, avatar_url
          FROM platform_profiles
          WHERE username LIKE ${clean.toLowerCase() + "%"}
             OR lower(display_name) LIKE ${"%" + clean.toLowerCase() + "%"}
          ORDER BY
            CASE WHEN username = ${clean.toLowerCase()} THEN 0 ELSE 1 END,
            username
          LIMIT 3
        `);
        personResults = people.rows.map((row) => ({
          id: row.username,
          name: row.display_name || row.username,
          slug: row.username,
          price: null,
          currency: null,
          image: row.avatar_url || null,
          type: "person",
        }));
      }
    } catch (err) {
      logger.warn("[Search] people lookup failed (non-fatal):", err?.message || err);
    }

    let shopResults = [];
    try {
      const clean = searchTerm.replace(/[%_]/g, "").slice(0, 40);
      if (clean.length >= 2) {
        const shops = await db.execute(sql`
          SELECT id, brand
          FROM shop_registry
          WHERE id LIKE ${clean.toLowerCase() + "%"}
             OR lower(brand->>'name') LIKE ${"%" + clean.toLowerCase() + "%"}
          LIMIT 3
        `);
        shopResults = shops.rows.map((row) => ({
          id: row.id,
          name: row.brand?.name || row.id,
          slug: row.id,
          price: null,
          currency: null,
          image: null,
          type: "shop",
        }));
      }
    } catch (err) {
      logger.warn("[Search] shop lookup failed (non-fatal):", err?.message || err);
    }

    // 3. Merge and sort — people + shops first (identity), then products, then categories
    const allResults = [
      ...personResults,
      ...shopResults,
      ...productResults.rows.map(row => ({
        id: row.id,
        globalId: toGlobalId('Product', row.id),
        name: row.name,
        slug: row.slug,
        seoTitle: row.seo_title || null,
        price: row.price != null && row.price !== '' && Number.isFinite(parseFloat(row.price))
          ? parseFloat(row.price)
          : null,
        currency: row.currency || null,
        image: row.image ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.image}` : null,
        type: row.type,
      })),
      ...categoryResults.rows.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        price: null,
        currency: null,
        image: null,
        type: row.type,
      })),
    ].sort((a, b) => rankType(a.type) - rankType(b.type));

    logger.info(`[Search] Found ${personResults.length} people, ${shopResults.length} shops, ${productResults.rows.length} products and ${categoryResults.rows.length} categories for "${searchTerm}"`);
    return allResults;
  } catch (error) {
    logger.error('[Search] Full-text search failed:', error);
    return [];
  }
};

/**
* initializeSearchIndex is no longer needed - kept as a no-op or removed.
 */
export const initializeSearchIndex = async () => {
  logger.info('[Search] Full‑text search is ready (PostgreSQL GIN index). No warm‑up needed.');
};
