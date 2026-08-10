// مسیر: src/services/filters.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { LEGACY_ATTRIBUTE_ALIASES } from '../config/attribute-aliases.js';
import { RequestContextStore } from '../core/request-context.js';

/**
 * استخراج مستقیم فیلترها از Materialized View
 *
 * dynamic_attributes حالا یک jsonb_object_agg(slug -> ARRAY of value names) است
 * بنابراین بحث عمیق facet ها با unnest آرایه انجام می‌شود و برای هر کلید،
 * نام نمایشی اتریبیوت از جدول attribute_attribute گرفته می‌شود.
 * همه‌چیز عمومی است — بدون وابستگی به نام/تعداد attributes.
 */
export const fetchFiltersFromView = async () => {
  const { channelSlug } = RequestContextStore.get();
  try {
    // 1. دسته‌بندی‌ها از View — scoped to active channel
    const categoriesQuery = await saleorDb.execute(sql`
      SELECT
        category_name AS name,
        category_slug AS slug,
        COUNT(*)::int AS count
      FROM products_search_view
      WHERE category_name IS NOT NULL AND channel_slug = ${channelSlug}
      GROUP BY category_name, category_slug
      ORDER BY count DESC
    `);

    // 2. محدوده قیمت — channel-scoped
    const priceRangeQuery = await saleorDb.execute(sql`
      SELECT
        MIN(min_price) AS min_price,
        MAX(max_price) AS max_price
      FROM products_search_view
      WHERE channel_slug = ${channelSlug}
    `);
    const minPrice = parseFloat(priceRangeQuery.rows[0]?.min_price || 0);
    const maxPrice = parseFloat(priceRangeQuery.rows[0]?.max_price || 10000000);

    // 3. Facets داینامیک — channel-scoped
    const attributesQuery = await saleorDb.execute(sql`
      WITH attribute_pairs AS (
        SELECT pair.key AS attribute_key, elem AS attribute_value, COUNT(*)::int AS count
        FROM products_search_view pv
        CROSS JOIN LATERAL jsonb_each(pv.dynamic_attributes) AS pair
        CROSS JOIN LATERAL jsonb_array_elements_text(pair.value) AS elem
        WHERE pv.dynamic_attributes IS NOT NULL AND pv.channel_slug = ${channelSlug}
        GROUP BY pair.key, elem
      )
      SELECT ap.attribute_key,
             COALESCE(aa.name, ap.attribute_key) AS label,
             jsonb_agg(
               jsonb_build_object('value', ap.attribute_value, 'count', ap.count)
               ORDER BY ap.attribute_value
             ) AS values
      FROM attribute_pairs ap
      LEFT JOIN public.attribute_attribute aa ON aa.slug = ap.attribute_key
      GROUP BY ap.attribute_key, label
      ORDER BY ap.attribute_key
    `);

    // تبدیل به فرمت API
    const categories = categoriesQuery.rows.map(row => ({
      id: row.slug,
      name: row.name,
      slug: row.slug,
      count: row.count,
    }));

    const attributes = attributesQuery.rows.map(row => ({
      key: row.attribute_key,
      label: row.label,
      values: row.values || [],
    }));

    return {
      success: true,
      data: {
        categories,
        priceRange: { min: minPrice, max: maxPrice },
        attributes,
        // Bridge for legacy filter keys (brands/materials/features) → dynamic slugs
        legacyAliases: LEGACY_ATTRIBUTE_ALIASES,
      },
    };
  } catch (error) {
    logger.error('[Filters] View query failed:', error);
    return {
      success: false,
      data: {
        categories: [],
        priceRange: { min: 0, max: 0 },
        attributes: [],
        legacyAliases: LEGACY_ATTRIBUTE_ALIASES,
      },
    };
  }
};