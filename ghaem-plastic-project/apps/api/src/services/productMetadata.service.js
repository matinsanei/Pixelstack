// مسیر: apps/api/src/services/productMetadata.service.js

import ProductMetadata from '../models/productMetadata.model.js';
// ⚠️ لطفاً مسیر این دو فایل را بر اساس ساختار پروژه خودتان بررسی و اصلاح کنید
import { executeGraphQL } from './saleor.client.js'; 
import { logger } from '../utils/logger.js';     

/**
 * اطلاعات اضافی یک محصول را آپدیت یا ایجاد می‌کند
 * @param {string} saleorId - شناسه‌ی محصول در Saleor
 * @param {object} newAttributes - داده‌های جدید برای اضافه/آپدیت شدن
 * @returns {object} - داکیومنت آپدیت شده
 */
export const updateMetadataForProduct = async (saleorId, newAttributes) => {
  // از findOneAndUpdate با آپشن upsert: true استفاده می‌کنیم
  // اگر محصولی با این saleorId وجود نداشت، یکی جدید می‌سازد
  // اگر وجود داشت، آن را آپدیت می‌کند
  const updatedMetadata = await ProductMetadata.findOneAndUpdate(
    { saleorId },
    { $set: { attributes: newAttributes } },
    { new: true, upsert: true }
  );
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
  const channel = 'default-channel'; // یا هر کانالی که استفاده می‌کنی

  logger.info('[Sync] Starting product sync from Saleor...');

  do {
    const response = await executeGraphQL(SYNC_PRODUCTS_QUERY, { first: 100, after: cursor, channel });
    const products = response.data?.products?.edges || [];
    const pageInfo = response.data?.products?.pageInfo;

    if (products.length > 0) {
      // یک آرایه از دستورات برای ارسال به دیتابیس آماده می‌کنیم
      const operations = products.map(edge => ({
        updateOne: {
          filter: { saleorId: edge.node.id },
          // از $setOnInsert استفاده می‌کنیم تا فقط اگر داکیومنت جدیدی ساخته شد، این فیلدها را اضافه کند
          update: { $setOnInsert: { saleorId: edge.node.id, attributes: {} } },
          upsert: true // اگر وجود نداشت، بساز
        }
      }));

      // با یک دستور bulkWrite، تمام عملیات را به صورت بهینه انجام می‌دهیم
      const result = await ProductMetadata.bulkWrite(operations);
      totalProductsFetched += products.length;
      newRecordsCreated += result.upsertedCount || 0;
      logger.info(`[Sync] Fetched page with ${products.length} products. Created ${result.upsertedCount || 0} new metadata records.`);
    }

    hasNextPage = pageInfo?.hasNextPage || false;
    cursor = pageInfo?.endCursor || null;

  } while (hasNextPage);

  logger.info(`[Sync] Finished. Total products fetched: ${totalProductsFetched}. Total new records: ${newRecordsCreated}.`);
  return { totalProductsFetched, newRecordsCreated };
};