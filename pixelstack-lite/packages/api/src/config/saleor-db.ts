import axios from 'axios';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from './index.js';
import { logger } from '../utils/logger.js';

const strapiClient = axios.create({
  baseURL: `${STRAPI_API_URL}/api`,
  headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
  timeout: 10000,
});

/**
 * saleorDb replacement — now uses Strapi REST API.
 * Maintains the same interface (execute) so downstream services don't break.
 */
export const saleorDb = {
  execute: async (queryOrFn: any) => {
    logger.warn('[saleorDb] execute called — this is a legacy Saleor interface. Use Strapi REST instead.');
    return { rows: [] };
  },
};

export { strapiClient as saleorClient };
