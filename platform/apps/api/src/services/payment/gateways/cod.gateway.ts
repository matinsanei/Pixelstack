import { generateTxRef } from '../payment.utils.js';
import type {
  PaymentGatewayAdapter,
  PaymentGatewayConfig,
  CreateTransactionInput,
  PaymentResult,
  VerifyInput,
  VerifyResult,
} from '../payment.interface.js';
import { logger } from '../../../utils/logger.js';

/**
 * Cash on Delivery Gateway
 *
 * No external API call needed. The user pays when they receive the order.
 * Transaction is created with status "pending" until order is delivered.
 */
export class CodGateway implements PaymentGatewayAdapter {
  readonly slug = 'cod';

  async createTransaction(
    input: CreateTransactionInput,
    _config: PaymentGatewayConfig
  ): Promise<PaymentResult> {
    logger.info(`[CodGateway] Creating COD transaction: ${input.amount} ${input.currency}`);

    const txRef = generateTxRef('cod');

    // COD doesn't need a redirect — user stays on success page
    return {
      transactionId: txRef,
      gatewayTxId: txRef,
      status: 'pending',
      raw: { method: 'cash_on_delivery' },
    };
  }

  async verifyTransaction(
    input: VerifyInput,
    _config: PaymentGatewayConfig
  ): Promise<VerifyResult> {
    // COD is settled upon delivery by staff, never via public callback verification
    logger.warn(`[CodGateway] Rejected public callback verification for COD transaction: ${input.gatewayTxId}`);
    throw new Error('COD transactions cannot be verified via public callback');
  }

  async healthCheck(_config: PaymentGatewayConfig): Promise<boolean> {
    return true;
  }
}
