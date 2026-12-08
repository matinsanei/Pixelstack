// apps/api/src/services/cart-service/transaction.service.js
import { executeGraphQL } from '../saleor.client.js';
import { logger } from '../../utils/logger.js';
import { TRANSACTION_INITIALIZE_MUTATION } from './queries.js';

/**
 * 初始化支付交易
 * @param {string} checkoutId - 购物车ID
 * @param {number} amount - 支付金额
 * @param {object} paymentGateway - 支付网关信息
 * @returns {Promise<object>} 交易信息
 */
export async function initializeSaleorTransaction(checkoutId, amount, paymentGateway) {
  if (!checkoutId || !amount || !paymentGateway) {
    logger.warn('[CART_SERVICE] initializeSaleorTransaction called with missing parameters.');
    throw new Error('Checkout ID, amount, and payment gateway are required.');
  }

  try {
    const response = await executeGraphQL(TRANSACTION_INITIALIZE_MUTATION, {
      checkoutId,
      amount,
      paymentGateway,
    });

    if (response.errors || !response.data.transactionInitialize.transaction) {
      logger.error(`[CART_SERVICE] Failed to initialize transaction for checkout ${checkoutId}`, {
        errors: response.errors,
      });
      throw new Error(response.errors?.[0]?.message || 'Failed to initialize transaction');
    }

    logger.info(`[CART_SERVICE] Initialized transaction for checkout ${checkoutId}`);
    return response.data.transactionInitialize.transaction;
  } catch (error) {
    logger.error('[CART_SERVICE] Critical error in initializeSaleorTransaction', error);
    throw error;
  }
}