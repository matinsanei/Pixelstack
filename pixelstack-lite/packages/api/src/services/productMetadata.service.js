// src/services/productMetadata.service.js
// Lite version — syncs product metadata from Strapi instead of Saleor.

import { productMetadataRepository } from '../repositories/productMetadata.repository.js';
import axios from 'axios';
import { STRAPI_API_URL, STRAPI_API_TOKEN } from '../config/index.js';
import { logger } from '../utils/logger.js';

const strapiClient = axios.create({
  baseURL: `${STRAPI_API_URL}/api`,
  headers: STRAPI_API_TOKEN ? { Authorization: `Bearer ${STRAPI_API_TOKEN}` } : {},
  timeout: 10000,
});

/**
 * Update or create metadata for a product.
 */
export const updateMetadataForProduct = async (productId, newAttributes) => {
  const updatedMetadata = await productMetadataRepository.upsert(productId, newAttributes);
  return updatedMetadata;
};

/**
 * Sync products from Strapi and create metadata records.
 */
export const syncProductsFromStrapi = async () => {
  let page = 1;
  let totalProductsFetched = 0;
  let newRecordsCreated = 0;

  logger.info('[Sync] Starting product sync from Strapi...');

  try {
    let hasNextPage = true;

    while (hasNextPage) {
      const response = await strapiClient.get('/products', {
        params: {
          'pagination[page]': page,
          'pagination[pageSize]': 100,
          'fields[0]': 'id',
          'fields[1]': 'name',
          'fields[2]': 'slug',
        },
      });

      const products = response.data?.data || [];
      const meta = response.data?.meta?.pagination;

      if (products.length > 0) {
        const items = products.map(p => ({
          saleorId: String(p.id),
          attributes: { name: p.name, slug: p.slug },
        }));

        const result = await productMetadataRepository.bulkUpsert(items);
        totalProductsFetched += products.length;
        newRecordsCreated += result.length;
        logger.info(`[Sync] Page ${page}: ${products.length} products, ${result.length} new records.`);
      }

      hasNextPage = meta?.page < meta?.pageCount;
      page++;
    }
  } catch (error) {
    logger.error('[Sync] Error syncing products from Strapi:', error.message);
  }

  logger.info(`[Sync] Finished. Total: ${totalProductsFetched} products, ${newRecordsCreated} new records.`);
  return { totalProductsFetched, newRecordsCreated };
};

// Keep backward compatibility
export const syncProductsFromSaleor = syncProductsFromStrapi;
