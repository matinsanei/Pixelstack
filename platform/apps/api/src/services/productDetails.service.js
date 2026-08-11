// src/services/productDetails.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');
const MEDIA_BUCKET = 'saleor-media';

// ساخت URL کامل برای فایل‌های attribute (Saleor فقط مسیر نسبی ذخیره می‌کند،
// ولی گاهی URL مطلق هم در دیتابیس می‌نشیند — آن‌ها را دست‌نخورده پاس بده)
const buildFileUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${path}`;
};

// تبدیل value های هر attribute — fileUrl نسبی → URL کامل
const enrichValues = (values) => (values || []).map(v => ({
  ...v,
  fileUrl: buildFileUrl(v.fileUrl || null),
}));

// تبدیل attribute ها (هم سطح محصول هم سطح variant)
const enrichAttributes = (attrs) => (attrs || []).map(a => ({
  ...a,
  values: enrichValues(a.values),
}));

/**
 * تبدیل ردیف View به فرمت API جزئیات محصول
 */
const transformFromView = (row) => {
  if (!row) return null;

  const mediaArray = row.media_json || [];
  const variantsArray = row.variants_json || [];
  // Rich array: [{ slug, name, type, unit, visible, sortOrder, values: [...] }]
  const attributes = enrichAttributes(
    Array.isArray(row.attributes_json) ? row.attributes_json : []
  );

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
      attributes: enrichAttributes(v.attributes || []),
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
export const fetchProductDetails = async (slug) => {
  const { channelSlug } = RequestContextStore.get();
  // Cache key is channel-scoped — different channels may expose different products.
  const cacheKey = `product_details_v2_${channelSlug}_${slug}`;
  const cached = await cacheService.get(cacheKey);

  if (cached) {
    logger.info(`[CACHE HIT] Serving product details for: ${slug} (channel: ${channelSlug})`);
    return cached;
  }

  try {
    const result = await saleorDb.execute(sql`
      SELECT * FROM product_details_view
      WHERE slug = ${slug} AND channel_slug = ${channelSlug}
    `);

    if (!result.rows.length) {
      logger.warn(`[FETCH] Product not found in View: ${slug} (channel: ${channelSlug})`);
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

/**
 * دریافت اطلاعات variant ها بر اساس ID عددی (برای نمایش آیتم‌های سبد خرید)
 * @param {string[]} variantIds - آرایه‌ای از ID عددی variant ها (مثلاً ['401', '387'])
 * @returns {Object} نقشه variantId => اطلاعات محصول
 */
export const fetchProductsByVariantIds = async (variantIds) => {
  if (!variantIds || variantIds.length === 0) return {};

  const { channelSlug } = RequestContextStore.get();
  const cacheKey = `variant_products_v2_${channelSlug}_${variantIds.sort().join(',')}`;
  const cached = await cacheService.get(cacheKey);
  if (cached) return cached;

  try {
    const result = await saleorDb.execute(sql`
      SELECT p.name AS product_name, p.slug AS product_slug,
             cat.name AS category_name,
             v->>'id' AS variant_id, v->>'name' AS variant_name,
             v->>'price' AS price, v->>'currency' AS currency,
             v->>'quantity_available' AS stock,
             (SELECT pm.image FROM product_productmedia pm
              WHERE pm.product_id = p.id AND pm.type::text = 'IMAGE'
              ORDER BY pm.sort_order LIMIT 1) AS thumbnail_url
      FROM product_details_view p
      LEFT JOIN product_category cat ON p.category_id = cat.id,
           jsonb_array_elements(p.variants_json) v
      WHERE p.channel_slug = ${channelSlug}
        AND (v->>'id') = ANY(string_to_array(${variantIds.join(',')}, ','))
    `);

    const map = {};
    for (const row of result.rows) {
      const thumbUrl = row.thumbnail_url
        ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.thumbnail_url}`
        : null;

      map[String(row.variant_id)] = {
        productName: row.product_name,
        productSlug: row.product_slug,
        variantName: row.variant_name,
        price: parseFloat(row.price) || 0,
        currency: row.currency || 'USD',
        stock: parseInt(row.stock) || 0,
        thumbnail: thumbUrl,
        category: row.category_name || null,
      };
    }

    await cacheService.set(cacheKey, map, 300);
    return map;
  } catch (error) {
    logger.error('[ERROR] fetchProductsByVariantIds:', error);
    return {};
  }
};