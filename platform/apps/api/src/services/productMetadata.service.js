// Path: apps/api/src/services/productMetadata.service.js

import { productMetadataRepository } from '../repositories/productMetadata.repository.js';
import { executeGraphQL } from './saleor.client.js'; 
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';

/**
* Creates or updates the extra metadata of a product
* @param {string} saleorId - the product ID in Saleor
* @param {object} newAttributes - new data to add/update
 * @returns {object} - the updated document
 */
export const updateMetadataForProduct = async (saleorId, newAttributes) => {
  // Use the repository via Drizzle ORM
  const updatedMetadata = await productMetadataRepository.upsert(saleorId, newAttributes);
  return updatedMetadata;
};


/**
* GraphQL query to page through products from Saleor
 */
const SYNC_PRODUCTS_QUERY = `
  query SyncProductsQuery($first: Int!, $after: String, $channel: String!) {
    products(first: $first, after: $after, channel: $channel) {
      edges {
        node {
          id
          name
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`;

/**
* Reads every product from Saleor and seeds the initial database records
 */
export const syncProductsFromSaleor = async () => {
  let hasNextPage = true;
  let cursor = null;
  let totalProductsFetched = 0;
  let newRecordsCreated = 0;
  const channel = RequestContextStore.get().channelSlug;

  logger.info('[Sync] Starting product sync from Saleor...');

  do {
    const response = await executeGraphQL(SYNC_PRODUCTS_QUERY, { first: 100, after: cursor, channel });
    const products = response.data?.products?.edges || [];
    const pageInfo = response.data?.products?.pageInfo;

    if (products.length > 0) {
      // Use the bulk-upsert repository
      const items = products.map(edge => ({
        saleorId: edge.node.id,
        attributes: {}
      }));

      const result = await productMetadataRepository.bulkUpsert(items);
      totalProductsFetched += products.length;
      newRecordsCreated += result.length;
      logger.info(`[Sync] Fetched page with ${products.length} products. Created ${result.length} metadata records.`);
    }

    hasNextPage = pageInfo?.hasNextPage || false;
    cursor = pageInfo?.endCursor || null;

  } while (hasNextPage);

  logger.info(`[Sync] Finished. Total products fetched: ${totalProductsFetched}. Total new records: ${newRecordsCreated}.`);
  return { totalProductsFetched, newRecordsCreated };
};
