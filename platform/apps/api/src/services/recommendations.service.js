import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { fromGlobalId, toGlobalId } from '../utils/saleor-id.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';
const MEDIA_BUCKET = 'saleor-media';

const transformFromView = (row) => ({
  id: toGlobalId('Product', row.id),
  name: row.name,
  slug: row.slug,
  price: parseFloat(row.min_price) || 0,
  originalPrice: parseFloat(row.max_price) || 0,
  image: row.thumbnail_url ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.thumbnail_url}` : null,
  stock: row.total_stock,
  isAvailable: row.is_available,
  category: row.category_name || '',
  rating: row.rating || 4.5,
  reviewCount: 20,
});

export const fetchRelatedProducts = async (productId) => {
  const numericId = fromGlobalId(productId);
  if (!numericId) return [];

  const target = await saleorDb.execute(sql`
    SELECT category_slug, min_price, max_price, dynamic_attributes
    FROM products_search_view WHERE id = ${numericId}
  `);
  const t = target.rows[0];
  if (!t) return [];

  const attrs = JSON.stringify(t.dynamic_attributes || {});

  // Try category-filtered first; fall back to cross-category similarity
  let result;
  if (t.category_slug) {
    result = await saleorDb.execute(sql`
      SELECT p.*,
        (
          COALESCE((
            SELECT COUNT(*) FROM jsonb_each(${attrs}::jsonb) ta
            WHERE p.dynamic_attributes @> jsonb_build_object(ta.key, ta.value)
          ), 0) * 6
          +
          GREATEST(0, 40 - ABS(p.min_price - ${t.min_price || 0}) * 100.0 /
            NULLIF(GREATEST(${t.max_price || 0} - ${t.min_price || 0} + 1, 1), 0))
          +
          RANDOM() * 15
        ) AS relevance_score
      FROM products_search_view p
      WHERE p.category_slug = ${t.category_slug} AND p.id != ${numericId}
      ORDER BY relevance_score DESC
      LIMIT 10
    `);

    if (result.rows.length >= 4) {
      logger.info(`[Recommendations] Related: ${result.rows.length} in category ${t.category_slug}`);
      return result.rows.map(transformFromView);
    }
  }

  // Fallback: cross-category by attribute and price similarity
  result = await saleorDb.execute(sql`
    SELECT p.*,
      (
        COALESCE((
          SELECT COUNT(*) FROM jsonb_each(${attrs}::jsonb) ta
          WHERE p.dynamic_attributes @> jsonb_build_object(ta.key, ta.value)
        ), 0) * 8
        +
        GREATEST(0, 60 - ABS(p.min_price - ${t.min_price || 0}) * 100.0 /
          NULLIF(GREATEST(${t.max_price || 0} - ${t.min_price || 0} + 1, 1), 0))
        +
        RANDOM() * 10
      ) AS relevance_score
    FROM products_search_view p
    WHERE p.id != ${numericId}
    ORDER BY relevance_score DESC
    LIMIT 10
  `);

  logger.info(`[Recommendations] Related (fallback): ${result.rows.length} products`);
  return result.rows.map(transformFromView);
};

export const fetchBundleProducts = async (productId) => {
  const numericId = fromGlobalId(productId);
  if (!numericId) return [];

  const target = await saleorDb.execute(sql`
    SELECT category_slug FROM products_search_view WHERE id = ${numericId}
  `);
  const t = target.rows[0];
  if (!t) return [];

  let result;
  if (t.category_slug) {
    result = await saleorDb.execute(sql`
      SELECT *
      FROM products_search_view
      WHERE category_slug = ${t.category_slug} AND id != ${numericId}
      ORDER BY COALESCE(rating, 0) DESC, RANDOM()
      LIMIT 10
    `);

    if (result.rows.length >= 4) {
      logger.info(`[Recommendations] Bundle: ${result.rows.length} in category ${t.category_slug}`);
      return result.rows.map(transformFromView);
    }
  }

  result = await saleorDb.execute(sql`
    SELECT *
    FROM products_search_view
    WHERE id != ${numericId}
    ORDER BY COALESCE(rating, 0) DESC, RANDOM()
    LIMIT 10
  `);

  logger.info(`[Recommendations] Bundle (fallback): ${result.rows.length} products`);
  return result.rows.map(transformFromView);
};

export const fetchSuggestedProducts = async () => {
  const result = await saleorDb.execute(sql`
    SELECT * FROM products_search_view
    ORDER BY created_at DESC
    LIMIT 10
  `);

  logger.info(`[Recommendations] Suggested: ${result.rows.length} products`);
  return result.rows.map(transformFromView);
};
