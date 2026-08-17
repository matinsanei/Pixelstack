// src/services/search.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { toGlobalId } from '../utils/saleor-id.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');
const MEDIA_BUCKET = 'saleor-media';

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
    // 1. Product search — uses products_search_view which has search_vector (GIN indexed)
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
        ts_rank(search_vector, plainto_tsquery('english', ${searchTerm})) AS rank
      FROM products_search_view
      WHERE search_vector @@ plainto_tsquery('english', ${searchTerm})
      ORDER BY rank DESC
      LIMIT 7
    `);

    // 2. Category search — product_category has no search_vector, use ILIKE fallback
    const categoryResults = await saleorDb.execute(sql`
      SELECT
        id,
        name,
        slug,
        0 AS price,
        NULL AS currency,
        NULL AS image,
        'category' AS type,
        CASE
          WHEN lower(name) = lower(${searchTerm}) THEN 1.0
          WHEN lower(name) ILIKE '%' || lower(${searchTerm}) || '%' THEN 0.8
          ELSE 0.5
        END AS rank
      FROM product_category
      WHERE name ILIKE '%' || ${searchTerm} || '%'
      ORDER BY rank DESC
      LIMIT 3
    `);

    // 3. Merge and sort — products first, then categories
    const allResults = [
      ...productResults.rows.map(row => ({
        id: row.id,
        globalId: toGlobalId('Product', row.id),
        name: row.name,
        slug: row.slug,
        seoTitle: row.seo_title || null,
        price: parseFloat(row.price) || 0,
        currency: row.currency || null,
        image: row.image ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.image}` : null,
        type: row.type,
      })),
      ...categoryResults.rows.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        price: 0,
        currency: null,
        image: null,
        type: row.type,
      })),
    ].sort((a, b) => (b.type === 'product' ? 1 : 0) - (a.type === 'product' ? 1 : 0));

    logger.info(`[Search] Found ${productResults.rows.length} products and ${categoryResults.rows.length} categories for "${searchTerm}"`);
    return allResults;
  } catch (error) {
    logger.error('[Search] Full-text search failed:', error);
    return [];
  }
};

/**
 * دیگر نیازی به initializeSearchIndex نیست – این تابع خالی می‌ماند یا حذف می‌شود.
 */
export const initializeSearchIndex = async () => {
  logger.info('[Search] Full‑text search is ready (PostgreSQL GIN index). No warm‑up needed.');
};