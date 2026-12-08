// apps/api/src/services/cart-service/cart-address.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import {
  CHECKOUT_BILLING_ADDRESS_UPDATE_MUTATION,
  CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION,
} from './queries.js';
import { fetchCartById } from './cart-fetch.service.js';

/**
 * 更新账单和送货地址
 * @param {string} checkoutId - 购物车ID
 * @param {object} address - 地址信息
 * @returns {Promise<object>} 购物车信息
 */
export async function updateCartAddresses(checkoutId, address) {
  if (!checkoutId || !address) {
    logger.warn('[CART_SERVICE] updateCartAddresses called with missing parameters.');
    throw new Error('Checkout ID and address are required.');
  }

  try {
    const billingResponse = await executeGraphQL(CHECKOUT_BILLING_ADDRESS_UPDATE_MUTATION, {
      checkoutId,
      billingAddress: address,
    });

    const billingInnerErrors = billingResponse.data?.checkoutBillingAddressUpdate?.errors;
    if (billingResponse.errors || billingInnerErrors?.length > 0 || !billingResponse.data?.checkoutBillingAddressUpdate?.checkout) {
      const detail = billingInnerErrors?.[0]?.message || billingResponse.errors?.[0]?.message || 'Failed to update billing address';
      logger.error(`[CART_SERVICE] Failed to update billing address for checkout ${checkoutId}`, {
        topErrors: billingResponse.errors,
        innerErrors: billingInnerErrors,
        address,
      });
      throw new Error(detail);
    }

    const shippingResponse = await executeGraphQL(CHECKOUT_SHIPPING_ADDRESS_UPDATE_MUTATION, {
      checkoutId,
      shippingAddress: address,
    });

    const shippingInnerErrors = shippingResponse.data?.checkoutShippingAddressUpdate?.errors;
    if (shippingResponse.errors || shippingInnerErrors?.length > 0 || !shippingResponse.data?.checkoutShippingAddressUpdate?.checkout) {
      const detail = shippingInnerErrors?.[0]?.message || shippingResponse.errors?.[0]?.message || 'Failed to update shipping address';
      logger.error(`[CART_SERVICE] Failed to update shipping address for checkout ${checkoutId}`, {
        topErrors: shippingResponse.errors,
        innerErrors: shippingInnerErrors,
      });
      throw new Error(detail);
    }

    logger.info(`[CART_SERVICE] Updated addresses for checkout ${checkoutId}`);
    const cart = await fetchCartById(checkoutId);
    return cart;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in updateCartAddresses', error);
    throw error;
  }
}