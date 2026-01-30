// مسیر: src/services/filters.service.js

import { executeGraphQL } from './saleor.client.js';
import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';
// ✅ استفاده از repository جدید
import { productMetadataRepository } from '../repositories/productMetadata.repository.js';
import ProductMetadata from '../models/productMetadata.model.js';

const filterCache = new NodeCache({ stdTTL: 3600 }); // ۱ ساعت کش

// ================= GraphQL Queries =================
const GET_CATEGORIES_QUERY = `
  query GetFilterCategories {
    categories(first: 100) {
      edges {
        node {
          id
          name
          slug
          products {
            totalCount
          }
        }
      }
    }
  }
`;

const GET_PRODUCT_PRICE_RANGE_QUERY = `
  query GetProductPriceRange($filter: ProductFilterInput, $channel: String!) {
    minPriceProduct: products(first: 1, sortBy: { field: MINIMAL_PRICE, direction: ASC }, filter: $filter, channel: $channel) {
      edges {
        node {
          pricing {
            priceRange {
              start { gross { amount } }
            }
          }
        }
      }
    }
    maxPriceProduct: products(first: 1, sortBy: { field: MINIMAL_PRICE, direction: DESC }, filter: $filter, channel: $channel) {
      edges {
        node {
          pricing {
            priceRange {
              start { gross { amount } }
            }
          }
        }
      }
    }
  }
`;


// ================= Dynamic Filters from MongoDB =================
/**
 * ✅ تابع جدید: به صورت داینامیک تمام فیلترهای ممکن را از MongoDB استخراج می‌کند
 * با timeout محافظت و fallback برای زمان‌های خراب
 */
const getDynamicFiltersFromDB = async () => {
  try {
    // تنظیم timeout برای aggregation (10 ثانیه)
    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Aggregation timeout')), 10000)
    );

    const aggregationPromise = ProductMetadata.aggregate([
      // مرحله ۱: تمام اتربیوت‌ها را به یک لیست از زوج‌های کلید-مقدار تبدیل کن
      { $project: { attributes: { $objectToArray: "$attributes" } } },
      // مرحله ۲: این لیست‌ها را باز کن (Unwind)
      { $unwind: "$attributes" },
      // مرحله ۳: بر اساس کلید و مقدار گروه‌بندی کن
      { $group: { _id: { key: "$attributes.k", value: "$attributes.v" } } },
      // مرحله ۴: دوباره بر اساس کلید گروه‌بندی کن تا مقادیر منحصر به فرد را در یک آرایه جمع کنی
      { $group: { _id: "$_id.key", values: { $addToSet: "$_id.value" } } }
    ]);

    const dynamicFilters = await Promise.race([aggregationPromise, timeoutPromise]);
    logger.info(`[DynamicFilters] Successfully fetched ${dynamicFilters.length} filter attributes`);
    return dynamicFilters;
  } catch (error) {
    logger.warn('[DynamicFilters] Failed to fetch dynamic filters (returning empty array):', error.message);
    // اگر MongoDB مشکل داشت، یک آرایه خالی برمی‌گردانیم تا درخواست fail نشود
    return [];
  }
};

// ================= Main Fetch Function =================
export const fetchFiltersMetadata = async (currentFilters = {}) => {
  const cacheKey = `filters_metadata_dynamic_v2`; // ورژن کلید کش را آپدیت می‌کنیم
  const cachedData = filterCache.get(cacheKey);
  if (cachedData) {
    logger.info(`[CACHE HIT] Serving dynamic filter metadata from cache.`);
    return cachedData;
  }

  logger.info(`[FETCH] Fetching new dynamic filter metadata...`);
  
  const channel = 'default-channel'; // ✅ یک متغیر برای نام کانال تعریف می‌کنیم
  const gqlFilterInput = {};
  if (currentFilters.categories?.length > 0) {
    gqlFilterInput.categories = currentFilters.categories.map(cat => cat.id);
  }

  const [
    categoryResponse, 
    priceRangeResponse,
    dynamicFiltersFromDB
  ] = await Promise.all([
    // ✅ کانال به فراخوانی‌ها اضافه می‌شود
    executeGraphQL(GET_CATEGORIES_QUERY, { channel }).catch(err => {
      logger.warn('[FETCH] Categories query failed:', err.message);
      return null;
    }),
    executeGraphQL(GET_PRODUCT_PRICE_RANGE_QUERY, { filter: gqlFilterInput, channel }).catch(err => {
      logger.warn('[FETCH] Price range query failed:', err.message);
      return null;
    }),
    getDynamicFiltersFromDB()
  ]);

  const minPrice = priceRangeResponse?.data?.minPriceProduct?.edges?.[0]?.node?.pricing?.priceRange?.start?.gross?.amount ?? 0;
  const maxPrice = priceRangeResponse?.data?.maxPriceProduct?.edges?.[0]?.node?.pricing?.priceRange?.start?.gross?.amount ?? 10000000;

  const dynamicAttributes = (dynamicFiltersFromDB || []).reduce((acc, filter) => {
    if (filter?.values && filter.values.length > 0) {
      acc[filter._id] = filter.values;
    }
    return acc;
  }, {});

  const metadata = {
    categories: (categoryResponse?.data?.categories?.edges || []).map(e => {
      if (!e?.node?.products) {
        return { id: e?.node?.id || '', name: e?.node?.name || '', slug: e?.node?.slug || '', count: 0 };
      }
      return {
        id: e.node.id, 
        name: e.node.name, 
        slug: e.node.slug, 
        count: e.node.products?.totalCount || 0
      };
    }).filter(Boolean) || [],
    priceRange: { min: minPrice, max: maxPrice },
    dynamicAttributes: dynamicAttributes
  };

  filterCache.set(cacheKey, metadata);
  return metadata;
};
