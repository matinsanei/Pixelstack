// مسیر: src/services/filters.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { LEGACY_ATTRIBUTE_ALIASES } from '../config/attribute-aliases.js';
import { RequestContextStore } from '../core/request-context.js';
import { toGlobalId, fromGlobalId } from '../utils/saleor-id.js';

/**
 * استخراج مستقیم فیلترها از Materialized View
 *
 * dynamic_attributes حالا یک jsonb_object_agg(slug -> ARRAY of value names) است
 * بنابراین بحث عمیق facet ها با unnest آرایه انجام می‌شود و برای هر کلید،
 * نام نمایشی اتریبیوت از جدول attribute_attribute گرفته می‌شود.
 * همه‌چیز عمومی است — بدون وابستگی به نام/تعداد attributes.
 */
export const fetchFiltersFromView = async (currentFilters = {}) => {
  const { channelSlug } = RequestContextStore.get();
  const filterCategoryIds = (() => {
    const rawCats = currentFilters?.categories || currentFilters?.categoryIds || [];
    const ids = [];
    for (const raw of rawCats) {
      const idStr = typeof raw === 'string' ? raw : String(raw?.id || raw);
      const numeric = fromGlobalId(idStr);
      if (numeric !== null) ids.push(numeric);
      else if (typeof raw === 'string' && raw) {
        // Fallback: try slug lookup via DB would be needed, but for now ignore slugs here;
        // the view's category_id IN will be handled via slug path separately if needed.
      }
    }
    return ids;
  })();
  try {
    // 1. دسته‌بندی‌ها — full category tree (parent + child) with channel-scoped,
    //    subtree-aggregated counts. Each category's count includes every product
    //    in its own subtree (via treebeard lft/rght), so a parent category
    //    correctly reflects its subcategories. parentId + level let the frontend
    //    render either a flat list or a nested tree.
    const categoriesQuery = await saleorDb.execute(sql`
      WITH cat_counts AS (
        SELECT pc.id, count(*)::int AS cnt
        FROM products_search_view psv
        JOIN public.product_category pc ON pc.id = psv.category_id
        WHERE psv.channel_slug = ${channelSlug}
        GROUP BY pc.id
      )
      SELECT c.id, c.name, c.slug, c.parent_id, c.level,
        COALESCE(t.total_count, 0)::int AS count
      FROM public.product_category c
      LEFT JOIN LATERAL (
        SELECT sum(cc.cnt)::int AS total_count
        FROM cat_counts cc
        JOIN public.product_category pc ON pc.id = cc.id
        WHERE pc.tree_id = c.tree_id AND pc.lft >= c.lft AND pc.rght <= c.rght
      ) t ON true
      WHERE c.tree_id <> 0
        AND COALESCE(t.total_count, 0) > 0
      ORDER BY c.tree_id, c.lft
    `);

    // 2. محدوده قیمت — channel-scoped AND category-scoped when a category
    //    is selected. Without the category scope the slider max stays at the
    //    global max (one expensive product ruins low-price selection).
    const categoryFilterForPrice = filterCategoryIds.length > 0
      ? sql`AND category_id IN (
        SELECT pc2.id FROM public.product_category pc2
        JOIN public.product_category sel2 ON pc2.tree_id = sel2.tree_id AND pc2.lft >= sel2.lft AND pc2.rght <= sel2.rght
        WHERE sel2.id = ANY(ARRAY[${sql.raw(filterCategoryIds.join(','))}]::int[])
      )`
      : sql``;
    const priceRangeQuery = await saleorDb.execute(sql`
      SELECT
        MIN(min_price) AS min_price,
        MAX(max_price) AS max_price
      FROM products_search_view
      WHERE channel_slug = ${channelSlug}
      ${categoryFilterForPrice}
    `);
    const minPrice = parseFloat(priceRangeQuery.rows[0]?.min_price || 0);
    const maxPrice = parseFloat(priceRangeQuery.rows[0]?.max_price || 10000000);

    // 3. Facets داینامیک — channel-scoped, and category-filtered when a category is selected
    // When filterCategoryIds has values, only count attributes for products in those category subtrees.
    const categoryFilterForAttrs = filterCategoryIds.length > 0
      ? sql`AND pv.category_id IN (
        SELECT pc2.id FROM public.product_category pc2
        JOIN public.product_category sel2 ON pc2.tree_id = sel2.tree_id AND pc2.lft >= sel2.lft AND pc2.rght <= sel2.rght
        WHERE sel2.id = ANY(ARRAY[${sql.raw(filterCategoryIds.join(','))}]::int[])
      )`
      : sql``;

    const attributesQuery = await saleorDb.execute(sql`
      WITH attribute_pairs AS (
        SELECT pair.key AS attribute_key, elem AS attribute_value, COUNT(*)::int AS count
        FROM products_search_view pv
        CROSS JOIN LATERAL jsonb_each(pv.dynamic_attributes) AS pair
        CROSS JOIN LATERAL jsonb_array_elements_text(pair.value) AS elem
        WHERE pv.dynamic_attributes IS NOT NULL AND pv.channel_slug = ${channelSlug}
        ${categoryFilterForAttrs}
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

    // Enterprise (Digikala-style): id is Saleor Category Global ID (e.g. Q2F0ZWdvcnk6NQ==),
    // slug remains for backward compat but filtering is ID-based.
    const categories = categoriesQuery.rows.map(row => ({
      id: toGlobalId('Category', row.id),
      categoryId: toGlobalId('Category', row.id),
      name: row.name,
      slug: row.slug,
      parentId: row.parent_id != null ? toGlobalId('Category', row.parent_id) : null,
      level: row.level,
      count: row.count || 0,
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