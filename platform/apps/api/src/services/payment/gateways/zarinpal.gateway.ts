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

interface ZarinPalConfig {
  merchantId: string;
  sandbox?: boolean;
}

interface ZarinPalRequestResponse {
  data: {
    code: number;
    message: string;
    authority: string;
    fee: number;
  };
  errors: string[];
}

interface ZarinPalVerifyResponse {
  data: {
    code: number;
    message: string;
    ref_id: number;
    card_pan: string;
    fee: number;
  };
  errors: string[];
}

function getBaseUrl(sandbox: boolean): string {
  return sandbox
    ? 'https://sandbox.banktest.ir/zarinpal/api.zarinpal.com/pg/v4'
    : 'https://api.zarinpal.com/pg/v4';
}

function getGatewayUrl(sandbox: boolean): string {
  return sandbox
    ? 'https://sandbox.banktest.ir/zarinpal/www.zarinpal.com/pg/StartPay'
    : 'https://www.zarinpal.com/pg/StartPay';
}

export class ZarinPalGateway implements PaymentGatewayAdapter {
  readonly slug = 'zarinpal';

  async createTransaction(
    input: CreateTransactionInput,
    config: PaymentGatewayConfig
  ): Promise<PaymentResult> {
    const { merchantId, sandbox = true } = config as ZarinPalConfig;
    const baseUrl = getBaseUrl(sandbox);
    const authority = generateTxRef('zp');

    const amountInRials = Math.round(input.amount * 10);

    if (!amountInRials || amountInRials < 100) {
      throw new Error('Invalid payment amount');
    }

    const body = {
      merchant_id: merchantId,
      amount: amountInRials,
      callback_url: input.callbackUrl,
      description: input.description || `Payment for order`,
      metadata: {
        email: input.metadata?.email || '',
        mobile: input.metadata?.mobile || '',
      },
    };

    logger.info(`[ZarinPal] Creating transaction: ${amountInRials} IRR via ${sandbox ? 'sandbox' : 'production'}`);

    const createController = new AbortController();
    const createTimeout = setTimeout(() => createController.abort(), 10000);
    const response = await fetch(`${baseUrl}/payment/request.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: createController.signal,
    });
    clearTimeout(createTimeout);

    const result = (await response.json()) as ZarinPalRequestResponse;

    if (result.data?.code !== 100) {
      const errDetail = result.errors?.length ? JSON.stringify(result.errors) : result.data?.message || 'unknown';
      logger.error(`[ZarinPal] Payment request failed: code=${result.data?.code}, detail=${errDetail}`);
      return {
        transactionId: authority,
        status: 'failed',
        raw: result,
      };
    }

    const redirectUrl = `${getGatewayUrl(sandbox)}/${result.data.authority}`;

    logger.info(`[ZarinPal] Transaction created: authority=${result.data.authority}`);

    return {
      transactionId: authority,
      gatewayTxId: result.data.authority,
      redirectUrl,
      status: 'processing',
      raw: { authority: result.data.authority, fee: result.data.fee },
    };
  }

  async verifyTransaction(
    input: VerifyInput,
    config: PaymentGatewayConfig
  ): Promise<VerifyResult> {
    const { merchantId, sandbox = true } = config as ZarinPalConfig;
    const baseUrl = getBaseUrl(sandbox);

    const authority = input.callbackData.Authority || input.callbackData.authority || input.gatewayTxId;
    const status = input.callbackData.Status || input.callbackData.status;

    // NEVER trust callback status — always verify with ZarinPal API
    // Even if status=NOK, we must call verify to get the real state
    // (attacker could forge Status=NOK to kill a successful payment)

    const txResult = await (await import('../../../config/drizzle.js')).db.execute(
      (await import('drizzle-orm')).sql`
        SELECT amount FROM payment_transactions
        WHERE gateway_tx_id = ${authority} LIMIT 1
      `
    );

    const amountInRials = Math.round(Number(txResult.rows[0]?.amount || 0) * 10);

    if (amountInRials < 100) {
      logger.error(`[ZarinPal] Invalid amount for verification: ${amountInRials}`);
      return {
        status: 'failed',
        gatewayTxId: authority,
        raw: { reason: 'invalid_amount' },
      };
    }

    const body = {
      merchant_id: merchantId,
      amount: amountInRials,
      authority,
    };

    logger.info(`[ZarinPal] Verifying transaction: authority=${authority}, amount=${amountInRials} (ignoring callback status: ${status})`);

    const verifyController = new AbortController();
    const verifyTimeout = setTimeout(() => verifyController.abort(), 10000);
    const response = await fetch(`${baseUrl}/payment/verify.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: verifyController.signal,
    });
    clearTimeout(verifyTimeout);

    const result = (await response.json()) as ZarinPalVerifyResponse;

    if (result.data?.code === 100 || result.data?.code === 101) {
      logger.info(`[ZarinPal] Payment verified: ref_id=${result.data.ref_id}`);
      return {
        status: 'success',
        gatewayTxId: authority,
        amount: amountInRials / 10,
        raw: {
          ref_id: result.data.ref_id,
          card_pan: result.data.card_pan ? '****' + result.data.card_pan.slice(-4) : null,
          fee: result.data.fee,
        },
      };
    }

    logger.error(`[ZarinPal] Verification failed: ${result.errors || result.data?.message}`);
    return {
      status: 'failed',
      gatewayTxId: authority,
      raw: result,
    };
  }

  async healthCheck(config: PaymentGatewayConfig): Promise<boolean> {
    const { merchantId } = config as ZarinPalConfig;
    return !!merchantId;
  }
}
