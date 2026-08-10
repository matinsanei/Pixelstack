// مسیر: apps/api/src/services/productMetadata.service.js

import { productMetadataRepository } from '../repositories/productMetadata.repository.js';
import { executeGraphQL } from './saleor.client.js'; 
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';

/**
 * اطلاعات اضافی یک محصول را آپدیت یا ایجاد می‌کند
 * @param {string} saleorId - شناسه‌ی محصول در Saleor
 * @param {object} newAttributes - داده‌های جدید برای اضافه/آپدیت شدن
 * @returns {object} - داکیومنت آپدیت شده
 */
export const updateMetadataForProduct = async (saleorId, newAttributes) => {
  // استفاده از repository با Drizzle ORM
  const updatedMetadata = await productMetadataRepository.upsert(saleorId, newAttributes);
  return updatedMetadata;
};


/**
 * کوئری GraphQL برای خواندن محصولات به صورت صفحه‌بندی شده از Saleor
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
 * تمام محصولات را از Saleor می‌خواند و رکوردهای اولیه را در دیتابیس ایجاد می‌کند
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
      // استفاده از bulk upsert repository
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