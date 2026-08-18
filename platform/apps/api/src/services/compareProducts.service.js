// src/services/compareProducts.service.js
import pg from 'pg';
import { logger } from '../utils/logger.js';
import { fromGlobalId, toGlobalId } from '../utils/saleor-id.js';
import { cacheService } from './cache.service.js';
import { computeLinePricing } from './tax.util.js';
import { RequestContextStore } from '../core/request-context.js';

const saleorPool = new pg.Pool({
  host: process.env.SALEOR_DB_HOST || 'saleor-db',
  port: parseInt(process.env.SALEOR_DB_PORT || '5432'),
  user: process.env.SALEOR_DB_USER || 'saleor',
  password: process.env.SALEOR_DB_PASSWORD,
  database: process.env.SALEOR_DB_NAME || 'saleor',
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');
const MEDIA_BUCKET = 'saleor-media';

export async function compareProductsService(ids) {
  const numericIds = ids
    .map(id => fromGlobalId(id))
    .filter(id => id !== null && !isNaN(id));

  if (numericIds.length === 0) {
    return { products: [], categories: [] };
  }

  // Cache key is channel-scoped so comparison results stay channel-accurate.
  const { channelSlug } = RequestContextStore.get();
  const sortedIds = [...numericIds].sort((a, b) => a - b);
  const cacheKey = `compare:${channelSlug}:${sortedIds.join(',')}`;

  const cached = await cacheService.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    const placeholders = numericIds.map((_, idx) => `$${idx + 1}`).join(', ');
    const queryText = `
      SELECT
        id,
        name,
        slug,
        min_price,
        max_price,
        min_price_amount,
        max_price_amount,
        tax_rate,
        tax_class_name,
        charge_taxes,
        display_gross_prices,
        prices_entered_with_tax,
        rating,
        thumbnail_url,
        attributes_json
      FROM product_details_view
      WHERE id IN (${placeholders}) AND channel_slug = $${numericIds.length + 1}
    `;

    const result = await saleorPool.query(queryText, [...numericIds, channelSlug]);

    const products = result.rows.map(row => {
      // Rich array from the view: [{ slug, name, type, unit, visible, values: [...] }]
      const rawAttrs = Array.isArray(row.attributes_json) ? row.attributes_json : [];

      const attributes = rawAttrs.map(attr => ({
        key: attr.slug,
        label: attr.name || attr.slug,
        value: (Array.isArray(attr.values) ? attr.values : [])
          .map(v => v.name)
          .join(', '),
        type: 'text',
        category: null,
      }));

      if (row.min_price !== null) {
        attributes.push({
          key: 'price',
          label: 'Price',
          value: parseFloat(row.min_price) || 0,
          type: 'price',
          category: 'General',
        });
      }

      if (row.rating !== null && row.rating > 0) {
        attributes.push({
          key: 'rating',
          label: 'Rating',
          value: row.rating,
          type: 'rating',
          category: 'General',
        });
      }

      const imageUrl = row.thumbnail_url
        ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.thumbnail_url}`
        : null;

      // Selling price (discounted) + undiscounted base as the compare-at —
      // only a real per-variant discount produces a strikethrough, never a
      // sibling variant's higher base (no fake discounts on multi-variant).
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
        id: toGlobalId('Product', row.id),   // برگرداندن به فرمت global
        name: row.name,
        slug: row.slug,
        image: imageUrl,
        price: sellingPrice,
        netPrice: selling.net,
        grossPrice: selling.gross,
        displayGrossPrices: tax.displayGrossPrices,
        tax,
        originalPrice: compareAtPrice,
        originalPriceGross: compareAt ? compareAt.gross : 0,
        rating: row.rating || 0,
        attributes,
      };
    });

    const categoriesSet = new Set();
    products.forEach(p => {
      p.attributes.forEach(attr => {
        if (attr.category) categoriesSet.add(attr.category);
      });
    });

    const response = {
      products,
      categories: Array.from(categoriesSet),
    };

    // کش به مدت ۵ دقیقه
    await cacheService.set(cacheKey, response, 300);
    return response;
  } catch (error) {
    logger.error('[Compare] Query failed:', error);
    throw error;
  }
}