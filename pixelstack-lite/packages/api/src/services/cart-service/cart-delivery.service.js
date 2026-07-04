// apps/api/src/services/cart-service/cart-delivery.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import { CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION } from './queries.js';
import { fetchCartById } from './cart-fetch.service.js';

/**
 * 设置购物车配送方式
 * @param {string} checkoutId - 购物车ID
 * @param {string} deliveryMethodId - 配送方式ID
 * @returns {Promise<object>} 购物车信息
 */
export async function setCartDeliveryMethod(checkoutId, deliveryMethodId) {
  if (!checkoutId || !deliveryMethodId) {
    logger.warn('[CART_SERVICE] setCartDeliveryMethod called with missing parameters.');
    throw new Error('Checkout ID and delivery method ID are required.');
  }

  try {
    const response = await executeGraphQL(CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION, {
      checkoutId,
      deliveryMethodId,
    });

    if (response.errors || !response.data.checkoutDeliveryMethodUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update delivery method for checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to update delivery method');
    }

    logger.info(`[CART_SERVICE] Updated delivery method for checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in setCartDeliveryMethod', error);
    throw error;
  }
}