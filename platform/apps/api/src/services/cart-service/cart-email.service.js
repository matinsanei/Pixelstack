// apps/api/src/services/cart-service/cart-email.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import { fetchCartById } from './cart-fetch.service.js';

/**
 * 更新购物车电子邮件
 * @param {string} checkoutId - 购物车ID
 * @param {string} email - 新电子邮件
 * @returns {Promise<object>} 购物车信息
 */
export async function updateCartEmail(checkoutId, email) {
  if (!checkoutId || !email) {
    logger.warn('[CART_SERVICE] updateCartEmail called with missing parameters.');
    throw new Error('Checkout ID and email are required.');
  }

  try {
    const response = await executeGraphQL(
      `mutation CheckoutEmailUpdate($id: ID!, $email: String!) {
        checkoutEmailUpdate(id: $id, email: $email) {
          checkout {
            id
            email
          }
          errors {
            field
            message
          }
        }
      }`,
      { id: checkoutId, email }
    );

    if (response.errors || !response.data.checkoutEmailUpdate.checkout) {
      logger.error(`[CART_SERVICE] Failed to update email for checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to update email');
    }

    logger.info(`[CART_SERVICE] Updated email for checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in updateCartEmail', error);
    throw error;
  }
}