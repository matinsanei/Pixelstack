// src/services/seo.service.js
import { saleorDb } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import { fromGlobalId } from '../utils/saleor-id.js';

const MEDIA_BASE_URL = process.env.NEXT_PUBLIC_MEDIA_URL || (process.env.DOMAIN_NAME ? `https://media.` : '');
const MEDIA_BUCKET = 'saleor-media';

export const getProductForSeo = async (productId) => {
  const numericId = fromGlobalId(productId);
  if (!numericId || isNaN(numericId)) {
    logger.warn(`[SEO] Invalid product ID: ${productId}`);
    return null;
  }

  try {
    const result = await saleorDb.execute(sql`
      SELECT
        id, name, slug,
        description,
        seo_description,
        thumbnail_url,
        min_price AS price,
        currency
      FROM product_details_view
      WHERE id = ${numericId}
    `);

    if (!result.rows.length) {
      return null;
    }

    const row = result.rows[0];

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      // اولویت با seo_description، اگر خالی بود description، اگر آن هم خالی بود رشته خالی
      description: row.seo_description || row.description || '',
      imageUrl: row.thumbnail_url
        ? `${MEDIA_BASE_URL}/${MEDIA_BUCKET}/${row.thumbnail_url}`
        : null,
      price: parseFloat(row.price) || 0,
      currency: row.currency || 'IRR',
    };
  } catch (error) {
    logger.error(`[SEO] Query failed: ${error.message}`);
    return null;
  }
};