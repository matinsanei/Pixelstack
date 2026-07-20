// src/services/saleorCustomer.service.js
// Lite version — no Saleor. Returns local user ID directly.

import { logger } from '../utils/logger.js';

/**
 * Get or create Saleor customer — no-op in Lite mode.
 * Returns the local user ID since there's no Saleor customer to create.
 */
export async function getOrCreateSaleorCustomer(userId) {
  logger.info(`[SaleorCustomer] getOrCreateSaleorCustomer called (no-op in Lite): ${userId}`);
  return userId;
}
