// apps/api/src/services/cart-service/product.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import { PRODUCT_DETAIL_QUERY } from './queries.js';

/**
 * 根据Slug获取产品详情
 * @param {string} slug - 产品Slug
 * @param {string} channel - 销售渠道
 * @returns {Promise<object|null>}
 */
export async function fetchProductBySlug(slug, channel) {
  if (!slug || !channel) {
    logger.warn('[CART_SERVICE] fetchProductBySlug called without slug or channel.');
    return null;
  }

  try {
    const response = await executeGraphQL(PRODUCT_DETAIL_QUERY, { slug, channel });
    
    if (response.errors || !response.data.product) {
      logger.error(`[CART_SERVICE] Failed to fetch product with slug ${slug}`, { errors: response.errors });
      return null;
    }

    logger.info(`[CART_SERVICE] Successfully fetched product with slug ${slug}.`);
    return response.data.product;
  } catch (error) {
    logger.error(`[CART_SERVICE] Critical error in fetchProductBySlug for slug ${slug}`, error);
    throw error;
  }
}