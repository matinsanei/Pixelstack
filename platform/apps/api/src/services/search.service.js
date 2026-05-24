// src/services/search.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';
const MEDIA_BUCKET = 'saleor-media';

/**
 * جستجوی ترکیبی محصولات و دسته‌بندی‌ها با PostgreSQL Full‑Text Search
 * جایگزین Fuse.js – بدون وابستگی به مموری و با سرعت میلی‌ثانیه‌ای
 */
export const fetchSearchSuggestions = async (query) => {
  const searchTerm = query?.trim();
  if (!searchTerm || searchTerm.length < 2) {
    return [];
  }

  try {
    // ۱. جستجوی محصولات از Materialized View
    const productResults = await saleorDb.execute(sql`
      SELECT 
        id,
        name,
        slug,
        min_price AS price,
        thumbnail_url AS image,
        'product' AS type,
        ts_rank(search_vector, plainto_tsquery('english', ${searchTerm})) AS rank
      FROM products_search_view
      WHERE search_vector @@ plainto_tsquery('english', ${searchTerm})
      ORDER BY rank DESC
      LIMIT 7
    `);

    // ۲. جستجوی دسته‌بندی‌ها از جدول اصلی
    const categoryResults = await saleorDb.execute(sql`
      SELECT 
        id,
        name,
        slug,
        0 AS price,
        NULL AS image,
        'category' AS type,
        ts_rank(search_vector, plainto_tsquery('english', ${searchTerm})) AS rank
      FROM product_category
      WHERE search_vector @@ plainto_tsquery('english', ${searchTerm})
      ORDER BY rank DESC
      LIMIT 3
    `);

    // ۳. ترکیب و مرتب‌سازی نهایی
    const allResults = [
      ...productResults.rows.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        price: parseFloat(row.price) || 0,
        image: row.image ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.image}` : null,
        type: row.type,
      })),
      ...categoryResults.rows.map(row => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        price: 0,
        image: null,
        type: row.type,
      })),
    ].sort((a, b) => (b.type === 'product' ? 1 : 0) - (a.type === 'product' ? 1 : 0)); // اولویت با محصولات

    logger.info(`[Search] Found ${productResults.rows.length} products and ${categoryResults.rows.length} categories for "${searchTerm}"`);
    return allResults;
  } catch (error) {
    logger.error('[Search] Full‑text search failed:', error);
    return [];
  }
};

/**
 * دیگر نیازی به initializeSearchIndex نیست – این تابع خالی می‌ماند یا حذف می‌شود.
 */
export const initializeSearchIndex = async () => {
  logger.info('[Search] Full‑text search is ready (PostgreSQL GIN index). No warm‑up needed.');
};