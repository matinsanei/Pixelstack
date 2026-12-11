// src/services/productsSearch.service.js
// Per-shop engine (never the default singleton). See saleorDbForContext.
import { saleorDbForContext } from '../config/saleor-db.js';
import { mediaBaseUrl } from '../config/shop-settings.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';
import parseCategoryPath from '../utils/category-path.js';
import { toGlobalId, fromGlobalId } from '../utils/saleor-id.js';
import { computeLinePricing } from './tax.util.js';

const mediaBase = () => mediaBaseUrl();
const MEDIA_BUCKET = 'saleor-media';

/**
 * Product search via Materialized View with filtering and cursor pagination.
 */
export async function searchProducts(params) {
  const {
    search = '',
    categorySlug = null,
    categories = null,
    minPrice = null,
    maxPrice = null,
    attributes = {},
    sortBy = 'created_at',
    sortDir = 'DESC',
    first = 20,
    after = null,
  } = params;

  const { channelSlug } = RequestContextStore.get();
  // Channel filter is always applied — the view is multi-channel so without
  // this every product would appear once per channel in results.
  const conditions = [sql`channel_slug = ${channelSlug}`];

  // Text search — hybrid exact FTS + fuzzy fallback (pg_trgm).
  // Previously strict `search_vector @@ plainto_tsquery` required exact token match,
  // so a single-letter typo (e.g. "liban" vs "livane") returned 0 results.
  // Fuse.js in the old stack used threshold 0.4; we restore similar tolerance via:
  //   1) exact FTS (GIN-indexed, fast)
  //   2) ILIKE substring (covers Persian + English without extension)
  //   3) pg_trgm similarity() > 0.2 (typo tolerance per word; extension already present: pg_trgm 1.6)
  // All three are OR-ed so a typo still finds the product. Ranking stays via sortBy param.
  if (search) {
    const term = String(search).trim();
    if (term) {
      conditions.push(sql`(
        search_vector @@ plainto_tsquery('english', ${term})
        OR name ILIKE '%' || ${term} || '%'
        OR COALESCE(variant_names, '') ILIKE '%' || ${term} || '%'
        OR COALESCE(category_name, '') ILIKE '%' || ${term} || '%'
        OR similarity(COALESCE(name, ''), ${term}) > 0.2
        OR similarity(COALESCE(variant_names, ''), ${term}) > 0.2
        OR similarity(COALESCE(category_name, ''), ${term}) > 0.2
      )`);
    }
  }

  // Category filter — ID-based (enterprise, Digikala-style).
  // Canonical lookup is by Saleor Category Global ID (e.g. "Q2F0ZWdvcnk6NQ==" → 5).
  // The Persian slug in the URL is purely cosmetic / SEO and is never used
  // for filtering. Subtree-aware: selecting a category matches every product
  // whose category is that category OR any of its descendants (treebeard lft/rght).
  // Supports multi-select via OR (e.g. ?categories=Q...&categories=Q...).
  // Backward compat: if the value is not a valid Category Global ID, fall back to slug.
  const catIds = categories || (categorySlug ? [categorySlug] : null);
  if (catIds && catIds.length > 0) {
    const numericIds = [];
    const slugIds = [];
    for (const raw of catIds) {
      const numeric = fromGlobalId(raw);
      if (numeric !== null) numericIds.push(numeric);
      else slugIds.push(raw);
    }
    // Multi-select: product's category_id must be in the subtree of ANY selected category.
    // Use IN (SELECT ...) for correct OR semantics across different trees.
    const conds = [];
    if (numericIds.length > 0) {
      conds.push(sql`products_search_view.category_id IN (
        SELECT pc.id FROM public.product_category pc
        JOIN public.product_category sel ON pc.tree_id = sel.tree_id AND pc.lft >= sel.lft AND pc.rght <= sel.rght
        WHERE sel.id = ANY(ARRAY[${sql.raw(numericIds.join(','))}]::int[])
      )`);
    }
    if (slugIds.length > 0) {
      const slugList = sql.raw(slugIds.map(s => `'${s.replace(/'/g, "''")}'`).join(','));
      conds.push(sql`products_search_view.category_id IN (
        SELECT pc.id FROM public.product_category pc
        JOIN public.product_category sel ON pc.tree_id = sel.tree_id AND pc.lft >= sel.lft AND pc.rght <= sel.rght
        WHERE sel.slug = ANY(ARRAY[${slugList}]::text[])
      )`);
    }
    if (conds.length === 1) conditions.push(conds[0]);
    else if (conds.length > 1) conditions.push(sql`(${sql.join(conds, sql` OR `)})`);
  }

  // Price filter
  if (minPrice != null) {
    conditions.push(sql`min_price >= ${minPrice}`);
  }
  if (maxPrice != null) {
    conditions.push(sql`max_price <= ${maxPrice}`);
  }

  // Dynamic attribute filters (JSONB)
  // dynamic_attributes is a jsonb_object_agg(slug -> ARRAY of value names).
  // Object containment `@>` on the whole column is accelerated by the GIN index
  // idx_products_search_attrs. Semantics: OR within a single attribute (any
  // selected value matches) and AND across different attribute keys.
  // Example: { capacity: ["220 cc","360 cc"], color: ["white"] } →
  //   (dynamic_attributes @> '{"capacity":["220 cc"]}' OR dynamic_attributes @> '{"capacity":["360 cc"]}')
  //   AND dynamic_attributes @> '{"color":["white"]}'
  // Previously this was AND within an attribute (required ALL values), which
  // broke multi-select such as 220cc + 360cc — no product has both — returning 0 results.
  if (Object.keys(attributes).length > 0) {
    for (const [attrKey, attrValues] of Object.entries(attributes)) {
      if (Array.isArray(attrValues) && attrValues.length > 0) {
        if (attrValues.length === 1) {
          conditions.push(
            sql`dynamic_attributes @> ${JSON.stringify({ [attrKey]: attrValues })}::jsonb`
          );
        } else {
          const orConds = attrValues.map(
            (v) => sql`dynamic_attributes @> ${JSON.stringify({ [attrKey]: [v] })}::jsonb`
          );
          conditions.push(sql`(${sql.join(orConds, sql` OR `)})`);
        }
      }
    }
  }

  // Sort column validation
  const allowedSort = ['created_at', 'min_price', 'rating', 'name'];
  const sortCol = allowedSort.includes(sortBy) ? sortBy : 'created_at';
  const orderDir = sortDir === 'ASC' ? 'ASC' : 'DESC';
  const orderClause = sql.raw(`ORDER BY ${sortCol} ${orderDir} NULLS LAST, id ${orderDir}`);

  // Cursor pagination
  if (after) {
    const cmpOp = sql.raw(orderDir === 'ASC' ? '>' : '<');
    const legacyMatch = after.match(/^(\d{4}-\d{2}-\d{2}T[\d:.Z]+)_(\d+)$/);
    if (legacyMatch && sortCol === 'created_at') {
      const [, afterCreated, afterId] = legacyMatch;
      conditions.push(
        sql`(created_at, id) ${cmpOp} (${afterCreated}::timestamptz, ${Number(afterId)})`
      );
    } else {
      try {
        const decoded = JSON.parse(Buffer.from(after, 'base64url').toString('utf8'));
        const afterId = Number(decoded?.id);
        if (decoded && decoded.col === sortCol && Number.isFinite(afterId)) {
          if (sortCol === 'created_at' && typeof decoded.v === 'string' && Number.isFinite(Date.parse(decoded.v))) {
            conditions.push(sql`(created_at, id) ${cmpOp} (${decoded.v}::timestamptz, ${afterId})`);
          } else if (sortCol === 'min_price' || sortCol === 'rating') {
            if (decoded.v === null) {
              conditions.push(sql`(${sql.raw(sortCol)} IS NULL AND id ${cmpOp} ${afterId})`);
            } else if (typeof decoded.v !== 'boolean' && Number.isFinite(Number(decoded.v))) {
              const numVal = Number(decoded.v);
              conditions.push(sql`((${sql.raw(sortCol)}, id) ${cmpOp} (${numVal}, ${afterId}) OR ${sql.raw(sortCol)} IS NULL)`);
            }
          } else if (sortCol === 'name' && typeof decoded.v === 'string') {
            conditions.push(sql`(name, id) ${cmpOp} (${decoded.v}, ${afterId})`);
          }
        }
      } catch {
        // Ignore malformed cursor
      }
    }
  }

  // Build WHERE
  const whereClause = conditions.length > 0
    ? sql` WHERE ${sql.join(conditions, sql` AND `)}`
    : sql``;

  const limitClause = sql` LIMIT ${first}`;

  const query = sql`
    SELECT
      id, name, slug, seo_title, rating,
      total_stock, is_available,
      min_price, max_price, min_price_amount, max_price_amount, currency,
      thumbnail_url, thumbnail_alt,
      tax_rate, tax_class_name, charge_taxes, display_gross_prices, prices_entered_with_tax,
      created_at,
      to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at_cursor,
      category_id, category_name, category_slug, category_path
    FROM products_search_view
    ${whereClause}
    ${orderClause}
    ${limitClause}
  `;

  logger.debug('Products query:', query);
  const result = await saleorDbForContext().execute(query);

  const products = result.rows.map((row) => {
    const imagePath = row.thumbnail_url;
    const fullImageUrl = imagePath
      ? `${mediaBase()}/${MEDIA_BUCKET}/${imagePath}`
      : null;

    // Selling price = discounted_price_amount (fallback price_amount); the
    // compare-at is the undiscounted base of the cheapest-selling variant
    // (falling back to another variant's base when it exceeds the selling
    // price). Numeric conversion is required — pg returns numeric columns as
    // strings and the frontend price formatter + discount math need numbers.
    const sellingPrice = parseFloat(row.min_price) || 0;
    const minBase = parseFloat(row.min_price_amount) || 0;
    // Compare-at = the undiscounted base of the same price range. Only a real
    // per-variant discount produces a strikethrough — never another variant's
    // higher base (which would look like a fake discount on the cheapest one).
    const compareAtPrice = minBase > sellingPrice ? minBase : 0;

    // Tax config + net/gross pair — so listing cards honor the Saleor
    // "Show gross prices in storefront" toggle (gross shown when ON), staying
    // consistent with the product page and cart.
    const tax = {
      rate: row.tax_rate != null ? parseFloat(row.tax_rate) : null,
      taxClass: row.tax_class_name || null,
      chargeTaxes: !!row.charge_taxes,
      displayGrossPrices: !!row.display_gross_prices,
      pricesEnteredWithTax: !!row.prices_entered_with_tax,
    };
    const selling = computeLinePricing(sellingPrice, tax);
    const compareAt = compareAtPrice > 0 ? computeLinePricing(compareAtPrice, tax) : null;

    return {
      id: row.id,
      globalId: toGlobalId('Product', row.id),
      name: row.name,
      slug: row.slug,
      seoTitle: row.seo_title || null,
      rating: row.rating,
      price: sellingPrice,
      netPrice: selling.net,
      grossPrice: selling.gross,
      displayGrossPrices: tax.displayGrossPrices,
      tax,
      originalPrice: compareAtPrice,
      originalPriceGross: compareAt ? compareAt.gross : 0,
      currency: row.currency ?? null,
      image: fullImageUrl,
      thumbnail: {
        url: fullImageUrl,
        alt: row.thumbnail_alt || row.name,
      },
      stock: parseInt(row.total_stock, 10) || 0,
      isAvailable: row.is_available,
      updatedAt: row.created_at,
      category: parseCategoryPath(row),
      cursor: Buffer.from(
        JSON.stringify({
          col: sortCol,
          v: sortCol === 'created_at' ? (row.created_at_cursor || new Date(row.created_at).toISOString()) : row[sortCol],
          id: row.id,
        })
      ).toString('base64url'),
    };
  });

  // Count with same WHERE
  // Note: whereClause already contains channel_slug filter so the count
  // correctly reflects only the products visible in the active channel.
  const countQuery = sql`
    SELECT COUNT(*) as total FROM products_search_view ${whereClause}
  `;
  const countResult = await saleorDbForContext().execute(countQuery);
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
