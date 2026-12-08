// src/services/reviewProductHelper.js
// Per-shop engine (never the default singleton). See saleorDbForContext.
import { saleorDbForContext } from '../config/saleor-db.js';
import { sql } from 'drizzle-orm';
import { toGlobalId } from '../utils/saleor-id.js';
import { logger } from '../utils/logger.js';

export const getSaleorProductIdBySlug = async (slug) => {
  // Fast lookup in the view
  const result = await saleorDbForContext().execute(sql`
    SELECT id FROM product_details_view WHERE slug = ${slug}
  `);
  if (result.rows.length === 0) throw new Error(`Product not found: ${slug}`);
  
  const numericId = result.rows[0].id;
  return toGlobalId('Product', numericId);
};
