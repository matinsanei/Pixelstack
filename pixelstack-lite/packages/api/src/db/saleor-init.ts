// src/db/saleor-init.ts
// Saleor DB initialization — disabled in Lite mode.
// Materialized views are not needed since product data comes from Strapi.

import { logger } from '../utils/logger.js';

export async function ensureSaleorViews(): Promise<void> {
  logger.info('[SaleorInit] Skipped — Lite mode uses Strapi CMS for product data');
}
