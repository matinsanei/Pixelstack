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
 * Mock Gateway — for testing and development.
 * Always succeeds after configurable delay.
 */
export class MockGateway implements PaymentGatewayAdapter {
  readonly slug = 'mock';

  async createTransaction(
    input: CreateTransactionInput,
    config: PaymentGatewayConfig
  ): Promise<PaymentResult> {
    const delay = config.delayMs || 500;
    const failRate = config.failRate || 0;

    logger.info(`[MockGateway] Creating transaction: ${input.amount} ${input.currency}`);

    await new Promise(resolve => setTimeout(resolve, delay));

    if (Math.random() < failRate) {
      return {
        transactionId: generateTxRef('mock'),
        status: 'failed',
        raw: { simulated: true, reason: 'Random failure for testing' },
      };
    }

    const txRef = generateTxRef('mock');

    // In mock mode, redirect back to our return URL immediately
    const redirectUrl = `${input.callbackUrl}?txId=${txRef}&status=success&mock=true`;

    return {
      transactionId: txRef,
      gatewayTxId: txRef,
      redirectUrl,
      status: 'processing',
      raw: { simulated: true },
    };
  }

  async verifyTransaction(
    input: VerifyInput,
    _config: PaymentGatewayConfig
  ): Promise<VerifyResult> {
    // Mock gateway always verifies successfully
    const status = input.callbackData.status === 'failed' ? 'failed' : 'success';

    logger.info(`[MockGateway] Verifying transaction: ${input.gatewayTxId} → ${status}`);

    return {
      status,
      gatewayTxId: input.gatewayTxId,
      raw: { simulated: true },
    };
  }

  async healthCheck(_config: PaymentGatewayConfig): Promise<boolean> {
    return true;
  }
}
