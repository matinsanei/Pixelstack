// apps/api/src/services/cart-service/cart-fetch.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import { GET_CART_QUERY } from './queries.js';

/**
 * 根据ID获取购物车信息
 * @param {string} checkoutId - 购物车ID
 * @returns {Promise<object|null>}
 */
export async function fetchCartById(checkoutId) {
  if (!checkoutId) {
    logger.warn('[CART_SERVICE] fetchCartById called without a checkoutId.');
    return null;
  }

  try {
    const response = await executeGraphQL(GET_CART_QUERY, { id: checkoutId });
    
    if (response.errors || !response.data.checkout) {
      logger.error(`[CART_SERVICE] Failed to fetch cart ${checkoutId}`, { errors: response.errors });
      return null;
    }

    // Fix image URLs in cart items
    const checkout = response.data.checkout;
    if (checkout?.lines) {
      checkout.lines = checkout.lines.map(line => ({
        ...line,
        variant: {
          ...line.variant,
          product: {
            ...line.variant?.product,
            thumbnail: line.variant?.product?.thumbnail
          }
        }
      }));
    }

    logger.info(`[CART_SERVICE] Successfully fetched cart ${checkoutId}.`);
    return checkout;
  } catch (error) {
    logger.error(`[CART_SERVICE] Critical error in fetchCartById for ${checkoutId}`, error);
    throw error;
  }
}