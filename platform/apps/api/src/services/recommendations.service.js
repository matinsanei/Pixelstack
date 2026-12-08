// src/services/recommendations.service.js
// Per-shop engine (never the default singleton). See saleorDbForContext.
import { saleorDbForContext } from '../config/saleor-db.js';
import { mediaBaseUrl } from '../config/shop-settings.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { fromGlobalId, toGlobalId } from '../utils/saleor-id.js';
import { computeLinePricing } from './tax.util.js';

const mediaBase = () => mediaBaseUrl();
const MEDIA_BUCKET = 'saleor-media';

/**
 * Convert a products_search_view row into the recommendation format
 */
const transformFromView = (row) => {
  // Selling price (discounted) + undiscounted base as compare-at. Only a real
  // per-variant discount produces a strikethrough — a sibling variant's higher
  // base must never look like a discount on the cheapest one.
  const sellingPrice = parseFloat(row.min_price) || 0;
  const minBase = parseFloat(row.min_price_amount) || 0;
  const compareAtPrice = minBase > sellingPrice ? minBase : 0;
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
    id: toGlobalId('Product', row.id),   // Convert to a global ID for the frontend
    name: row.name,
    slug: row.slug,
    price: sellingPrice,
    netPrice: selling.net,
    grossPrice: selling.gross,
    displayGrossPrices: tax.displayGrossPrices,
    tax,
    originalPrice: compareAtPrice,
    originalPriceGross: compareAt ? compareAt.gross : 0,
    image: row.thumbnail_url ? `${mediaBase()}/${MEDIA_BUCKET}/${row.thumbnail_url}` : null,
    stock: row.total_stock,
    isAvailable: row.is_available,
    category: row.category_name || '',
    rating: row.rating || 4.5,
    reviewCount: 20, // Mock
  };
};

/**
* Get related products by category (excluding the product itself)
 */
export const fetchRelatedProducts = async (productId) => {
  const numericId = fromGlobalId(productId);
  if (!numericId) {
    logger.warn(`Invalid Saleor ID: ${productId}`);
    return [];
  }

  // 1. Find the category_slug from product_details_view
  const categoryResult = await saleorDbForContext().execute(sql`
    SELECT category_slug FROM product_details_view WHERE id = ${numericId}
  `);

  const categorySlug = categoryResult.rows[0]?.category_slug;
  if (!categorySlug) {
    logger.warn(`No category found for product ${numericId}`);
    return [];
  }

  // 2. Take 10 other products from the same category (excluding itself)
  const result = await saleorDbForContext().execute(sql`
    SELECT * FROM products_search_view
    WHERE category_slug = ${categorySlug} AND id != ${numericId}
    ORDER BY created_at DESC
    LIMIT 10
  `);

  logger.info(`[Recommendations] Found ${result.rows.length} related products for category ${categorySlug}`);
  return result.rows.map(transformFromView);
};

/**
 * Get 10 newest products (generic recommendation)
 */
export const fetchSuggestedProducts = async () => {
  const result = await saleorDbForContext().execute(sql`
    SELECT * FROM products_search_view
    ORDER BY created_at DESC
    LIMIT 10
  `);

  logger.info(`[Recommendations] Fetched ${result.rows.length} suggested products.`);
  return result.rows.map(transformFromView);
};
