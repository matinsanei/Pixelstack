// src/services/recommendations.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { fromGlobalId, toGlobalId } from '../utils/saleor-id.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';
const MEDIA_BUCKET = 'saleor-media';

/**
 * تبدیل یک ردیف از products_search_view به فرمت پیشنهاد
 */
const transformFromView = (row) => ({
  id: toGlobalId('Product', row.id),   // تبدیل به شناسه global برای فرانت‌اند
  name: row.name,
  slug: row.slug,
  price: parseFloat(row.min_price) || 0,
  originalPrice: parseFloat(row.max_price) || 0,
  image: row.thumbnail_url ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.thumbnail_url}` : null,
  stock: row.total_stock,
  isAvailable: row.is_available,
  category: row.category_name || '',
  rating: row.rating || 4.5,
  reviewCount: 20, // Mock
});

/**
 * دریافت محصولات مرتبط بر اساس دسته‌بندی (با حذف خود محصول)
 */
export const fetchRelatedProducts = async (productId) => {
  const numericId = fromGlobalId(productId);
  if (!numericId) {
    logger.warn(`Invalid Saleor ID: ${productId}`);
    return [];
  }

  // ۱. پیدا کردن category_slug از product_details_view
  const categoryResult = await saleorDb.execute(sql`
    SELECT category_slug FROM product_details_view WHERE id = ${numericId}
  `);

  const categorySlug = categoryResult.rows[0]?.category_slug;
  if (!categorySlug) {
    logger.warn(`No category found for product ${numericId}`);
    return [];
  }

  // ۲. گرفتن ۱۰ محصول دیگر از همان دسته (به‌جز خود محصول)
  const result = await saleorDb.execute(sql`
    SELECT * FROM products_search_view
    WHERE category_slug = ${categorySlug} AND id != ${numericId}
    ORDER BY created_at DESC
    LIMIT 10
  `);

  logger.info(`[Recommendations] Found ${result.rows.length} related products for category ${categorySlug}`);
  return result.rows.map(transformFromView);
};

/**
 * دریافت ۱۰ محصول جدید (پیشنهاد عمومی)
 */
export const fetchSuggestedProducts = async () => {
  const result = await saleorDb.execute(sql`
    SELECT * FROM products_search_view
    ORDER BY created_at DESC
    LIMIT 10
  `);

  logger.info(`[Recommendations] Fetched ${result.rows.length} suggested products.`);
  return result.rows.map(transformFromView);
};