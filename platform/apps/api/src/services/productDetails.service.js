// src/services/productDetails.service.js
// Per-shop engine (never the default singleton): request context decides
// which Saleor database is read. See saleorDbForContext.
import { saleorDbForContext } from '../config/saleor-db.js';
import { mediaBaseUrl } from '../config/shop-settings.js';
import { sql } from 'drizzle-orm';
import { cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';
import parseCategoryPath from '../utils/category-path.js';
import { computeLinePricing } from './tax.util.js';

import { fromGlobalId, toGlobalId } from '../utils/saleor-id.js';

const mediaBase = () => mediaBaseUrl();
const MEDIA_BUCKET = 'saleor-media';

// Detect whether a lookup value is a Saleor product Global ID (base64 of
// "Product:<int>"). Used to distinguish slug lookups from stable-ID lookups.
const parseGlobalId = (value) => {
  if (typeof value !== 'string' || value.length === 0) return null;
  try {
    const decoded = Buffer.from(value, 'base64').toString('utf8');
    if (!decoded.startsWith('Product:')) return null;
    return fromGlobalId(value);
  } catch {
    return null;
  }
};

// Build full URLs for attribute files (Saleor only stores a relative path,
// but absolute URLs are also stored in the database — pass them through untouched)
const buildFileUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${mediaBase()}/${MEDIA_BUCKET}/${path}`;
};

// Convert each attribute value - relative fileUrl -> full URL
const enrichValues = (values) => (values || []).map(v => ({
  ...v,
  fileUrl: buildFileUrl(v.fileUrl || null),
}));

// Convert attributes (both product-level and variant-level)
const enrichAttributes = (attrs) => (attrs || []).map(a => ({
  ...a,
  values: enrichValues(a.values),
}));

/**
 * Tax info resolved from the view's Saleor-config columns (rate per channel
 * country, per-channel tax flags). Nothing is hardcoded — every value
 * originates in Saleor's tax tables, denormalized into the materialized view.
 */
const buildTax = (row) => {
  const rate = row.tax_rate != null ? parseFloat(row.tax_rate) : null;
  return {
    rate, // percent (e.g. 10 = 10%), null = no flat rate resolved
    taxClass: row.tax_class_name || null,
    country: row.tax_country || null,
    chargeTaxes: !!row.charge_taxes,
    displayGrossPrices: !!row.display_gross_prices,
    pricesEnteredWithTax: !!row.prices_entered_with_tax,
    calculationStrategy: row.tax_calculation_strategy || null,
  };
};

/**
 * Net/gross price pair. Mirrors Saleor semantics:
 *   - prices_entered_with_tax=false → stored price is net, gross = net × (1+rate)
 *   - prices_entered_with_tax=true  → stored price is gross, net = gross ÷ (1+rate)
 * When taxes are not charged (charge_taxes=false) or no rate exists, net == gross.
 * compareAt (optional) is the already-computed net/gross of the undiscounted base.
 */
const buildPricing = (row, tax, compareAt = null) => {
  const { net, gross } = computeLinePricing(row.min_price, tax);
  const stop = compareAt && compareAt.gross > 0 ? compareAt : { net, gross };
  return {
    currency: row.currency ?? null,
    net: { amount: net },
    gross: { amount: gross },
    displayGrossPrices: tax.displayGrossPrices,
    priceRange: {
      start: { net: { amount: net }, gross: { amount: gross } },
      stop: { net: { amount: stop.net }, gross: { amount: stop.gross } },
    },
  };
};

/**
 * Convert a view row into the product-details API format
 */
const transformFromView = (row) => {
  if (!row) return null;

  const mediaArray = row.media_json || [];
  const variantsArray = row.variants_json || [];
  // Rich array: [{ slug, name, type, unit, visible, sortOrder, values: [...] }]
  const attributes = enrichAttributes(
    Array.isArray(row.attributes_json) ? row.attributes_json : []
  );

  // Extract the thumbnail (first image)
  const firstImage = mediaArray.find(m => m.type === 'IMAGE') || mediaArray[0];
  const thumbnailUrl = firstImage
    ? `${mediaBase()}/${MEDIA_BUCKET}/${firstImage.url}`
    : null;

  // Convert media to the API format
  const media = mediaArray.map(m => ({
    url: `${mediaBase()}/${MEDIA_BUCKET}/${m.url}`,
    alt: m.alt || '',
    type: m.type,
  }));

  // Convert variants
  const variants = variantsArray.map(v => {
    let variantName = v.name;
    if (!variantName || variantName.match(/^[A-Za-z0-9+/=]{20,}$/)) {
      variantName = row.name;
    }
    const variantPrice = v.price != null ? parseFloat(v.price) || 0 : 0;
    const variantBasePrice = v.price_amount != null ? parseFloat(v.price_amount) || 0 : null;
    // Per-variant net/gross — same Saleor tax math as the product-level pricing,
    // so a selected variant shows the tax-included (gross) price when the
    // storefront toggle (displayGrossPrices) is ON.
    const variantTax = buildTax(row);
    const variantSelling = computeLinePricing(variantPrice, variantTax);
    const variantBase = variantBasePrice != null
      ? computeLinePricing(variantBasePrice, variantTax)
      : null;
    return {
      id: v.id,
      name: variantName,
      stock: v.quantity_available,
      price: variantPrice,
      // Undiscounted base price (compare-at) — null when not on the channel
      priceUndiscounted: variantBasePrice,
      // Per-variant pricing (net/gross, same tax mode as product pricing)
      pricing: {
        price: {
          net: { amount: variantSelling.net },
          gross: { amount: variantSelling.gross },
        },
        priceUndiscounted: variantBase
          ? {
              net: { amount: variantBase.net },
              gross: { amount: variantBase.gross },
            }
          : {
              net: { amount: variantSelling.net },
              gross: { amount: variantSelling.gross },
            },
      },
      // Saleor "Limit quantity per checkout" for this variant (null = unlimited)
      quantityLimitPerCustomer: v.quantity_limit_per_customer != null
        ? parseInt(v.quantity_limit_per_customer, 10)
        : null,
      attributes: enrichAttributes(v.attributes || []),
    };
  });

  // Extract a valid sku (always a string)
  const sku = (variantsArray?.[0]?.sku && typeof variantsArray[0].sku === 'string')
    ? variantsArray[0].sku
    : String(row.id);

  // ── Selling vs compare-at price ──
  // min_price/min_price_amount are the SELLING prices (discounted_price_amount
  // falling back to price_amount); min_price_amount/max_price_amount are the
  // UNDISCOUNTED base prices. The compare-at is the base of the same price
  // range that drives the min selling price — only a real per-variant discount
  // produces a strikethrough (a sibling variant's higher base must never look
  // like a discount on the cheapest one).
  const sellingPrice = parseFloat(row.min_price) || 0;
  const minBase = parseFloat(row.min_price_amount) || 0;
  const compareAtPrice = minBase > sellingPrice ? minBase : 0;

  // ── Tax — driven entirely by Saleor's own configuration (no hardcoding) ──
  const tax = buildTax(row);

  // ── Pricing — net/gross computed from the entered price + tax config ──
  // Compare-at is also resolved to net/gross (same tax math) so the storefront
  // never scales prices itself — the API is the single source of tax math.
  const compareAt = compareAtPrice > 0 ? computeLinePricing(compareAtPrice, tax) : null;
  const pricing = buildPricing(row, tax, compareAt);

  // ── Category — full hierarchy (root → leaf path, parent, root) ──
  const category = parseCategoryPath(row);

  // ── Publication — Saleor's channel-listing publication controls ──
  // The view already filters is_published + scheduled-future products, so any
  // row here is published and past its publish date. available_for_purchase_at
  // gates PURCHASABILITY (not visibility) — the storefront disables add-to-cart
  // until now() >= available_for_purchase_at.
  const now = new Date();
  const availableForPurchaseAt = row.available_for_purchase_at
    ? new Date(row.available_for_purchase_at)
    : null;
  const isAvailableForPurchase =
    availableForPurchaseAt === null || availableForPurchaseAt <= now;

  return {
    id: row.id,
    globalId: toGlobalId('Product', row.id),
    name: row.name,
    slug: row.slug,
    description: row.description || '',
    // Raw EditorJS rich-text JSON (may be NULL for products without formatting).
    // The storefront prefers this over the flattened plaintext `description`.
    descriptionRich: row.description_json || null,
    seoTitle: row.seo_title || '',
    seoDescription: row.seo_description || '',
    rating: row.rating,
    isAvailable: row.is_available,
    isAvailableForPurchase,
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
    availableForPurchaseAt: availableForPurchaseAt
      ? availableForPurchaseAt.toISOString()
      : null,
    visibleInListings: !!row.visible_in_listings,

    // Backward-compatible price fields (selling price + compare-at base price)
    price: sellingPrice,
    originalPrice: compareAtPrice,
    currency: row.currency ?? null,

    // Compare-at in both tax modes (Saleor tax math — single source, no
    // storefront-side scaling). Mirrors productsSearch/recommendations/compare.
    originalPriceNet: compareAt ? compareAt.net : 0,
    originalPriceGross: compareAt ? compareAt.gross : 0,

    // Highest per-variant "Limit quantity per checkout" (null = unlimited).
    // The per-variant value is also exposed on each item in `variants` — the
    // product-level value is a convenience for single-select quantity caps.
    quantityLimitPerCustomer: (() => {
      const limits = variants
        .map(v => v.quantityLimitPerCustomer)
        .filter(v => v != null && v > 0);
      return limits.length ? Math.max(...limits) : null;
    })(),

    // Rich pricing + tax (Saleor-config-driven, no hardcoding)
    pricing,
    tax,

    thumbnail: { url: thumbnailUrl, alt: firstImage?.alt || row.name },
    media,
    attributes,
    variants,
    sku,

    category,
  };
};

/**
 * Get product details from the materialized view
 */
export const fetchProductDetails = async (lookup, channel) => {
  const { channelSlug } = RequestContextStore.get();
  // Cache key is channel-scoped — different channels may expose different products.
  // Bumped to v3: payload now carries descriptionRich (raw EditorJS JSON).
  const cacheKey = `product_details_v3_${channelSlug}_${lookup}`;
  const cached = await cacheService.get(cacheKey);

  if (cached) {
    logger.info(`[CACHE HIT] Serving product details for: ${lookup} (channel: ${channelSlug})`);
    return cached;
  }

  try {
    // The lookup may be either a Saleor slug (legacy/SEO) or the stable Saleor
    // GraphQL Global ID (Product:xxx → base64). The Global ID is the canonical
    // routing key; the slug is never used to resolve the product.
    const productId = parseGlobalId(lookup);

    const result = await saleorDbForContext().execute(sql`
      SELECT * FROM product_details_view
      WHERE ${productId !== null ? sql`id = ${productId}` : sql`slug = ${lookup}`}
        AND channel_slug = ${channelSlug}
    `);

    if (!result.rows.length) {
      logger.warn(`[FETCH] Product not found in View: ${lookup} (channel: ${channelSlug})`);
      return null;
    }

    const product = transformFromView(result.rows[0]);
    await cacheService.set(cacheKey, product, 300);
    return product;
  } catch (error) {
    logger.error(`[ERROR] fetchProductDetails for ${lookup}:`, error);
    throw error;
  }
};

/**
* Get variant info by numeric ID (for cart item rendering)
* @param {string[]} variantIds - array of numeric variant IDs (e.g. ['401', '387'])
 * @returns {Object} map of variantId => product info
 */
export const fetchProductsByVariantIds = async (variantIds) => {
  if (!variantIds || variantIds.length === 0) return {};

  const { channelSlug } = RequestContextStore.get();
  const cacheKey = `variant_products_v2_${channelSlug}_${variantIds.sort().join(',')}`;
  const cached = await cacheService.get(cacheKey);
  if (cached) return cached;

  try {
    const result = await saleorDbForContext().execute(sql`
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
        ? `${mediaBase()}/${MEDIA_BUCKET}/${row.thumbnail_url}`
        : null;

      map[String(row.variant_id)] = {
        productName: row.product_name,
        productSlug: row.product_slug,
        variantName: row.variant_name,
        price: parseFloat(row.price) || 0,
        currency: row.currency ?? null,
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
