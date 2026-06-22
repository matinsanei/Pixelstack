// src/services/productDetails.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';
const MEDIA_BUCKET = 'saleor-media';

/**
 * تبدیل ردیف View به فرمت API جزئیات محصول
 */
const transformFromView = (row) => {
  if (!row) return null;

  const mediaArray = row.media_json || [];
  const variantsArray = row.variants_json || [];
  const attributesObj = row.attributes_json || {};

  // استخراج thumbnail (اولین تصویر)
  const firstImage = mediaArray.find(m => m.type === 'IMAGE') || mediaArray[0];
  const thumbnailUrl = firstImage
    ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${firstImage.url}`
    : null;

  // تبدیل media به فرمت API
  const media = mediaArray.map(m => ({
    url: `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${m.url}`,
    alt: m.alt || '',
    type: m.type,
  }));

  // تبدیل attributes از jsonb به آرایه
  const attributes = Object.entries(attributesObj).map(([name, value]) => ({
    name,
    value,
  }));

  // تبدیل variants
  const variants = variantsArray.map(v => {
    let variantName = v.name;
    if (!variantName || variantName.match(/^[A-Za-z0-9+/=]{20,}$/)) {
      variantName = row.name;
    }
    return {
      id: v.id,
      name: variantName,
      stock: v.quantity_available,
      price: v.price ? parseFloat(v.price) : 0,
    };
  });

  // 🔧 استخراج sku معتبر (همیشه رشته)
  const sku = (variantsArray?.[0]?.sku && typeof variantsArray[0].sku === 'string')
    ? variantsArray[0].sku
    : String(row.id);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    seoTitle: row.seo_title || '',
    seoDescription: row.seo_description || '',
    rating: row.rating,
    isAvailable: row.is_available,

    price: parseFloat(row.min_price) || 0,
    originalPrice: parseFloat(row.max_price) || 0,
    currency: row.currency || 'USD',

    thumbnail: { url: thumbnailUrl, alt: firstImage?.alt || row.name },
    media,
    attributes,
    variants,
    sku,

    category: row.category_id ? {
      id: row.category_id,
      name: row.category_name,
      slug: row.category_slug,
    } : null,
  };
};

/**
 * دریافت جزئیات محصول از Materialized View
 */
export const fetchProductDetails = async (slug, channel = 'default-channel') => {
  const cacheKey = `product_details_v1_${slug}`;
  const cached = await cacheService.get(cacheKey);

  if (cached) {
    logger.info(`[CACHE HIT] Serving product details for: ${slug}`);
    return cached;
  }

  try {
    const result = await saleorDb.execute(sql`
      SELECT * FROM product_details_view WHERE slug = ${slug}
    `);

    if (!result.rows.length) {
      logger.warn(`[FETCH] Product not found in View: ${slug}`);
      return null;
    }

    const product = transformFromView(result.rows[0]);
    await cacheService.set(cacheKey, product, 300);
    return product;
  } catch (error) {
    logger.error(`[ERROR] fetchProductDetails for ${slug}:`, error);
    throw error;
  }
};