// مسیر: apps/api/src/services/products.service.js

import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';
// ✅ مدل متادیتا برای جستجوی فیلترها ایمپورت می‌شود
import ProductMetadata from '../models/productMetadata.model.js';

const productCache = new NodeCache({ stdTTL: 300 }); // ۵ دقیقه کش

const PRODUCTS_QUERY = `
  query GetProducts(
    $first: Int!
    $after: String
    $sortBy: ProductOrder
    $filter: ProductFilterInput
    $channel: String!
  ) {
    products(first: $first, after: $after, sortBy: $sortBy, filter: $filter, channel: $channel) {
      pageInfo {
        endCursor
        hasNextPage
      }
      edges {
        cursor
        node {
          id
          name
          slug
          rating
          isAvailable
          pricing {
            priceRange {
              start { gross { amount } }
              stop { gross { amount } }
            }
          }
          images {
            url
            alt
          }
          variants {
            quantityAvailable
          }
        }
      }
    }
  }
`;

const transformProduct = (productNode, cursor) => {
  if (!productNode) return null;
  const totalStock = productNode.variants?.reduce((total, v) => total + (v.quantityAvailable ?? 0), 0) ?? 0;
  const isActuallyAvailable = productNode.isAvailable && totalStock > 0;
  return {
    id: productNode.id,
    name: productNode.name,
    slug: productNode.slug,
    rating: productNode.rating,
    price: productNode.pricing?.priceRange?.start?.gross?.amount ?? 0,
    originalPrice: productNode.pricing?.priceRange?.stop?.gross?.amount ?? 0,
    image: productNode.images?.[0]?.url,
    stock: totalStock,
    isAvailable: isActuallyAvailable,
    cursor, 
  };
};


/**
 * ✅ بازنویسی شده: این تابع حالا یک موتور جستجوی ترکیبی است
 */
export const fetchProducts = async (params) => {
  const { filter = {}, sortBy = { field: 'CREATED_AT', direction: 'DESC' }, first = 20, after = null } = params;
  const cacheKey = `products_v2_${JSON.stringify(params)}`;
  const cachedResult = productCache.get(cacheKey);
  if (cachedResult) {
    logger.info(`[CACHE HIT] Serving products from cache for key: ${cacheKey}`);
    return cachedResult;
  }

  logger.info(`[FETCH] Fetching products with hybrid strategy. Params: ${JSON.stringify(params)}`);

  // ================= مرحله ۱: فیلتر در MongoDB =================
  const mongoQuery = {};
  const saleorFilter = { ...filter }; // یک کپی از فیلترها برای Saleor می‌سازیم

  // فیلترهای داینامیک را از آبجکت فیلتر جدا کرده و کوئری MongoDB را می‌سازیم
  if (saleorFilter.dynamicAttributes) {
    for (const [key, value] of Object.entries(saleorFilter.dynamicAttributes)) {
      if (value) {
        // به MongoDB میگوییم در فیلد attributes دنبال این کلید و مقدار بگرد
        mongoQuery[`attributes.${key}`] = value;
      }
    }
    delete saleorFilter.dynamicAttributes; // این فیلتر را از فیلتر Saleor حذف می‌کنیم
  }

  // اگر کوئری برای MongoDB وجود داشت، آن را اجرا کن
  if (Object.keys(mongoQuery).length > 0) {
    logger.info(`[MONGO FILTER] Executing query:`, mongoQuery);
    const matchingMetadata = await ProductMetadata.find(mongoQuery).select('saleorId').lean();
    
    // اگر هیچ محصولی در دیتابیس ما با این فیلترها پیدا نشد، نیازی به ادامه نیست
    if (matchingMetadata.length === 0) {
      logger.info(`[MONGO FILTER] No products matched. Returning empty result.`);
      return { success: true, data: { products: [], pageInfo: { hasNextPage: false, endCursor: null } } };
    }

    // شناسه‌ها را برای ارسال به Saleor آماده کن
    const saleorIds = matchingMetadata.map(meta => meta.saleorId);
    saleorFilter.ids = saleorIds;
  }

  // ================= مرحله ۲: گرفتن اطلاعات نهایی از Saleor =================
  try {
    const variables = { first, after, sortBy, filter: saleorFilter, channel: 'default-channel' };
    const response = await executeGraphQL(PRODUCTS_QUERY, variables);

    if (response.errors) {
      logger.error('[Service] GraphQL errors occurred:', JSON.stringify(response.errors, null, 2));
      throw new Error('Error fetching products from provider.');
    }

    const pageInfo = response.data.products.pageInfo;
    const products = response.data.products.edges.map(edge => transformProduct(edge.node, edge.cursor));
    
    const result = { success: true, data: { products, pageInfo } };
    productCache.set(cacheKey, result);
    return result;

  } catch (error) {
    logger.error(`[FATAL ERROR] in fetchProducts service:`, error);
    // در صورت بروز خطا، آبجکت خطا را برمی‌گردانیم تا controller آن را مدیریت کند
    throw new Error('An internal server error occurred while fetching products.');
  }
};