// مسیر: src/services/filters.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

/**
 * استخراج مستقیم فیلترها از Materialized View
 * جایگزین fetchFiltersMetadata قدیمی
 */
export const fetchFiltersFromView = async () => {
  try {
    // ۱. دسته‌بندی‌ها از View
    const categoriesQuery = await saleorDb.execute(sql`
      SELECT 
        category_name AS name,
        category_slug AS slug,
        COUNT(*)::int AS count
      FROM products_search_view
      WHERE category_name IS NOT NULL
      GROUP BY category_name, category_slug
      ORDER BY count DESC
    `);

    // ۲. محدوده قیمت
    const priceRangeQuery = await saleorDb.execute(sql`
      SELECT 
        MIN(min_price) AS min_price,
        MAX(max_price) AS max_price
      FROM products_search_view
    `);
    const minPrice = parseFloat(priceRangeQuery.rows[0]?.min_price || 0);
    const maxPrice = parseFloat(priceRangeQuery.rows[0]?.max_price || 10000000);

    // ۳. ویژگی‌های داینامیک (کلیدها و مقادیر منحصربه‌فرد از jsonb)
    const attributesQuery = await saleorDb.execute(sql`
      WITH attribute_pairs AS (
        SELECT jsonb_each_text(dynamic_attributes) AS pair
        FROM products_search_view
        WHERE dynamic_attributes IS NOT NULL
      )
      SELECT 
        (pair).key AS attribute_key,
        ARRAY_AGG(DISTINCT (pair).value ORDER BY (pair).value) AS attribute_values
      FROM attribute_pairs
      GROUP BY (pair).key
      ORDER BY attribute_key
    `);

    // تبدیل به فرمت API
    const categories = categoriesQuery.rows.map(row => ({
      id: row.slug,
      name: row.name,
      slug: row.slug,
      count: row.count,
    }));

    const dynamicAttributes = {};
    attributesQuery.rows.forEach(row => {
      dynamicAttributes[row.attribute_key] = row.attribute_values;
    });

    return {
      success: true,
      data: {
        categories,
        priceRange: { min: minPrice, max: maxPrice },
        dynamicAttributes,
      },
    };
  } catch (error) {
    logger.error('[Filters] View query failed:', error);
    return {
      success: false,
      data: { categories: [], priceRange: { min: 0, max: 0 }, dynamicAttributes: {} },
    };
  }
};