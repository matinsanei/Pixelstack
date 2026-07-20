// src/services/reviewProductHelper.js
// Lite version — looks up products via Strapi instead of saleorDb.
import axios from 'axios';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from '../config/index.js';
import { logger } from '../utils/logger.js';

const strapiClient = axios.create({
  baseURL: `${STRAPI_API_URL}/api`,
  headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
  timeout: 10000,
});

/**
 * Get Saleor product ID by slug — returns Strapi product ID in Lite mode.
 */
export const getSaleorProductIdBySlug = async (slug) => {
  try {
    const response = await strapiClient.get('/products', {
      params: { 'filters[slug][$eq]': slug, 'pagination[pageSize]': 1, 'fields[0]': 'id' },
    });
    const item = response.data?.data?.[0];
    if (!item) {
      logger.warn(`[ReviewProductHelper] Product not found for slug: ${slug}`);
      return null;
    }
    return String(item.id);
  } catch (error) {
    logger.error(`[ReviewProductHelper] Error looking up product: ${error.message}`);
    return null;
  }
};
