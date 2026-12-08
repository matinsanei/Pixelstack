import { executeGraphQL } from '../saleor.client.js';
import { CHECKOUT_COMPLETE_MUTATION } from './queries.js';
import { logger } from '../../utils/logger.js';

export async function completeCheckout(checkoutId, paymentData = null) {
  try {
    const variables = { checkoutId };
    if (paymentData) {
      variables.paymentData = JSON.stringify(paymentData);
    }

    const response = await executeGraphQL(CHECKOUT_COMPLETE_MUTATION, variables);

    if (response.errors?.length > 0) {
      logger.error('[CART_SERVICE] checkoutComplete errors:', response.errors);
      throw new Error(response.errors[0].message);
    }

    if (response.data?.checkoutComplete?.errors?.length > 0) {
      const errs = response.data.checkoutComplete.errors;
      logger.error('[CART_SERVICE] checkoutComplete mutation errors:', errs);
      throw new Error(errs[0].message);
    }

    const order = response.data?.checkoutComplete?.order;
    if (order) {
      logger.info(`[CART_SERVICE] Checkout ${checkoutId} completed → Order ${order.number} (${order.id})`);
      return { orderId: order.id, orderNumber: order.number, status: order.status };
    }

    logger.warn('[CART_SERVICE] checkoutComplete returned no order', { checkoutId });
    return null;
  } catch (error) {
    logger.error('[CART_SERVICE] completeCheckout failed:', { checkoutId, error: error.message });
    throw error;
  }
}
