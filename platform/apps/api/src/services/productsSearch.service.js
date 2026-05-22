// src/services/productsSearch.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

// آدرس پایه برای تصاویر (از متغیر محیطی یا مقدار پیش‌فرض)
const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud';
const MEDIA_BUCKET = 'saleor-media'; // bucket name in MinIO

/**
 * کوئری مستقیم به Materialized View با فیلتر و جستجو
 */
export async function searchProducts(params) {
  const {
    search = '',
    categorySlug = null,
    minPrice = null,
    maxPrice = null,
    attributes = {},       // { brand: 'Saleor Loom', material: 'Cotton' }
    sortBy = 'created_at',
    sortDir = 'DESC',
    first = 20,
    after = null,          // cursor (created_at, id)
  } = params;

  // --- ساخت WHERE شرط‌ها ---
  const conditions = [];

  // جستجوی متنی
  if (search) {
    conditions.push(
      sql`search_vector @@ plainto_tsquery('english', ${search})`
    );
  }

  // فیلتر دسته‌بندی
  if (categorySlug) {
    conditions.push(sql`category_slug = ${categorySlug}`);
  }

  // فیلتر قیمت
  if (minPrice != null) {
    conditions.push(sql`min_price >= ${minPrice}`);
  }
  if (maxPrice != null) {
    conditions.push(sql`max_price <= ${maxPrice}`);
  }

  // فیلتر ویژگی‌های داینامیک (jsonb contains)
  if (Object.keys(attributes).length > 0) {
    conditions.push(
      sql`dynamic_attributes @> ${JSON.stringify(attributes)}::jsonb`
    );
  }

  // صفحه‌بندی Cursor-based (اختیاری)
  if (after) {
    const [afterCreated, afterId] = after.split('_');
    conditions.push(
      sql`(created_at, id) < (${afterCreated}, ${afterId})`
    );
  }

  // ساخت صحیح عبارت WHERE (با template literal خالص Drizzle)
  const whereClause = conditions.length > 0
    ? sql` WHERE ${sql.join(conditions, sql` AND `)}`
    : sql``;

  // --- ساخت ORDER BY ---
  const orderDir = sortDir === 'ASC' ? sql`ASC` : sql`DESC`;
  const orderClause = sql` ORDER BY created_at ${orderDir}, id ${orderDir}`;

  // --- LIMIT ---
  const limitClause = sql` LIMIT ${first}`;

  // کوئری اصلی
  const query = sql`
    SELECT 
      id, name, slug, rating, 
      total_stock, is_available,
      min_price, max_price, currency,
      thumbnail_url, thumbnail_alt,
      created_at, category_name, category_slug
    FROM products_search_view
    ${whereClause}
    ${orderClause}
    ${limitClause}
  `;

  const result = await saleorDb.execute(query);

  // --- تبدیل نتیجه به فرمت API (با آدرس کامل تصاویر) ---
  const products = result.rows.map((row) => {
    const imagePath = row.thumbnail_url;
    const fullImageUrl = imagePath
      ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${imagePath}`
      : null;

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      rating: row.rating,
      price: row.min_price,
      originalPrice: row.max_price,
      image: fullImageUrl,                     // آدرس کامل
      thumbnail: {
        url: fullImageUrl,
        alt: row.thumbnail_alt || row.name,
      },
      stock: row.total_stock,
      isAvailable: row.is_available,
      cursor: `${new Date(row.created_at).toISOString()}_${row.id}`,
    };
  });

  // شمارش کل (با همان WHERE برای محاسبه hasNextPage)
  const countQuery = sql`
    SELECT COUNT(*) as total FROM products_search_view ${whereClause}
  `;
  const countResult = await saleorDb.execute(countQuery);
  const total = parseInt(countResult.rows[0]?.total || '0');

  const pageInfo = {
    hasNextPage: products.length === first,
    endCursor: products.length > 0 ? products[products.length - 1].cursor : null,
  };

  return {
    success: true,
    data: { products, pageInfo, total },
  };
}