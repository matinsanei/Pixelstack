import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { getGateway } from './gateway-registry.js';
import { buildCallbackUrl, buildReturnUrl, verifyWebhookSignatureAndTimestamp } from './payment.utils.js';
import type { PaymentStatus } from './payment.interface.js';

const DOMAIN = process.env.DOMAIN_NAME || '';
// PUBLIC_API_URL / PAYMENT_CALLBACK_URL are the browser-visible base URLs for
// building gateway callback links. API_BASE_URL is internal (docker service
// name) and must NOT be used here. Fleet: resolved per request below (the
// module constants stay as legacy fallbacks for background jobs).
const API_BASE_URL =
  process.env.PAYMENT_CALLBACK_URL ||
  process.env.PUBLIC_API_URL ||
  process.env.API_BASE_URL ||
  'http://custom-api:3000';
const FRONTEND_URL = process.env.NEXT_PUBLIC_BASE_URL || (DOMAIN ? `https://${DOMAIN}` : '');

// Fail-closed: mock gateway is allowed only in explicit development or test environments.
const isMockGatewayAllowed = (): boolean =>
  process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test';

export const paymentService = {
  async getAvailableGateways(currency?: string): Promise<any[]> {
    const result = await db.execute(sql`
      SELECT id, slug, name, description, icon, supported_currencies, supports, sort_order
      FROM payment_gateways
      WHERE is_active = true
      ORDER BY sort_order ASC, name ASC
    `);

    let gateways = result.rows.map((row: any) => ({
      id: String(row.id),
      slug: row.slug,
      name: row.name,
      description: row.description,
      icon: row.icon,
      supportedCurrencies: row.supported_currencies,
      supports: row.supports,
      sortOrder: row.sort_order,
    }));

    if (!isMockGatewayAllowed()) {
      gateways = gateways.filter((g: any) => g.slug !== 'mock');
    }

    if (currency) {
      gateways = gateways.filter((g: any) =>
        !g.supportedCurrencies ||
        g.supportedCurrencies.length === 0 ||
        g.supportedCurrencies.includes(currency)
      );
    }

    return gateways;
  },

  /** Validate that a gateway exists and is allowed in this environment.
   *  Call before mutating checkout state so a rejected gateway cannot leave
   *  a deleted Saleor checkout cached on the cart. */
  async assertGatewayEligible(gatewaySlug: string): Promise<void> {
    const gateway = await getGateway(gatewaySlug);
    if (!gateway) {
      throw new Error(`Payment gateway not found: ${gatewaySlug}`);
    }
    if (gateway.adapter.slug === 'mock' && !isMockGatewayAllowed()) {
      throw new Error('Mock payment gateway is disabled in this environment');
    }
  },

  async initiatePayment(orderId: string, gatewaySlug: string, currency?: string, locale: string = 'fa'): Promise<{
    transactionId: string;
    redirectUrl?: string;
    clientSecret?: string;
    status: string;
  }> {
    await paymentService.assertGatewayEligible(gatewaySlug);
    const gateway = await getGateway(gatewaySlug);
    if (!gateway) {
      throw new Error(`Payment gateway not found: ${gatewaySlug}`);
    }

    const orderResult = await db.execute(sql`
      SELECT id, total_amount, order_number, currency FROM orders WHERE id = ${orderId}
    `);

    if (orderResult.rows.length === 0) {
      throw new Error(`Order not found: ${orderId}`);
    }

    // Idempotency: check if there's already a pending transaction for this order.
    // Limited to the last 15 minutes so an abandoned/stale 'pending' transaction
    // (e.g. a gateway page the user closed) does not trap the order forever —
    // only a genuinely in-flight payment intent is reused.
    const existingTx = await db.execute(sql`
      SELECT id, status, redirect_url FROM payment_transactions
      WHERE order_id = ${orderId} AND gateway_id = ${gateway.dbId} AND status IN ('pending', 'processing')
        AND created_at > now() - interval '15 minutes'
        AND (${gateway.adapter.slug === 'cod'} OR redirect_url IS NOT NULL)
      ORDER BY created_at DESC LIMIT 1
    `);

    if (existingTx.rows.length > 0) {
      const existing = existingTx.rows[0]!;
      logger.info(`[PaymentService] Idempotent: returning existing transaction ${existing.id} for order ${orderId}`);
      return {
        transactionId: String(existing.id),
        redirectUrl: existing.redirect_url as string || undefined,
        status: String(existing.status),
      };
    }

    const order = orderResult.rows[0]!;
    // Round to the integer the gateway actually transacts (ZarinPal deals in
    // whole Rials) so the ledger, the gateway request/verify and Saleor's
    // amountCharged all agree — no fractional drift.
    const amount = Math.round(Number(order.total_amount));
    const effectiveCurrency = currency || (order.currency ? String(order.currency) : null);

    const txResult = await db.execute(sql`
      INSERT INTO payment_transactions (order_id, gateway_id, amount, currency, status, metadata)
      VALUES (${orderId}, ${gateway.dbId}, ${amount}, ${effectiveCurrency}, 'pending',
              ${JSON.stringify({ locale: locale === 'en' ? 'en' : 'fa' })}::jsonb)
      RETURNING id
    `);

    const transactionId = String(txResult.rows[0]!.id);

    // Fleet: callback/return URLs resolve per request's shop (fallbacks keep
    // background-job behavior identical to before).
    const { paymentUrls: shopPaymentUrls } = await import('../../config/shop-settings.js');
    const urls = shopPaymentUrls();
    const callbackUrl = buildCallbackUrl(urls.callbackUrl || API_BASE_URL, gatewaySlug, transactionId);
    const returnUrl = buildReturnUrl(urls.frontendUrl || FRONTEND_URL, transactionId);

    let result;
    try {
      result = await gateway.adapter.createTransaction(
        {
          orderId,
          amount,
          // Empty string is resolved by the gateway adapter to its own default;
          // the real currency always comes from Saleor via order.currency.
          currency: effectiveCurrency || '',
          description: `Order ${order.order_number}`,
          callbackUrl,
          returnUrl,
        },
        gateway.config
      );
    } catch (createErr) {
      await db.execute(sql`
        UPDATE payment_transactions
        SET status = 'failed'
        WHERE id = ${transactionId}
      `).catch(() => {});
      throw createErr;
    }

    await db.execute(sql`
      UPDATE payment_transactions
      SET gateway_tx_id = ${result.gatewayTxId || null},
          status = ${result.status},
          redirect_url = ${result.redirectUrl || null},
          gateway_response = ${JSON.stringify(result.raw || {})}
      WHERE id = ${transactionId}
    `);

    logger.info(`[PaymentService] Initiated payment: ${transactionId} via ${gatewaySlug} (${result.status})`);

    return {
      transactionId,
      redirectUrl: result.redirectUrl,
      clientSecret: result.clientSecret,
      status: result.status,
    };
  },

  async handleCallback(gatewaySlug: string, txId: string, callbackData: Record<string, any>): Promise<{
    status: PaymentStatus;
    orderId: string;
  }> {
    const gateway = await getGateway(gatewaySlug);
    if (!gateway) {
      throw new Error(`Payment gateway not found: ${gatewaySlug}`);
    }

    // Wrap the entire callback processing in a single transaction.
    // This holds the FOR UPDATE row lock for the duration of the external verify call,
    // ensuring that concurrent replays wait and see the final status, fully preventing
    // double-processing TOCTOU described in the audit report.
    return await db.transaction(async (tx) => {
      const txResult = await tx.execute(sql`
        SELECT t.id, t.order_id, t.gateway_id, t.gateway_tx_id, t.status, t.amount
        FROM payment_transactions t
        WHERE t.id = ${txId}
        FOR UPDATE
      `);

      if (txResult.rows.length === 0) {
        throw new Error(`Transaction not found: ${txId}`);
      }

      const row = txResult.rows[0]!;

      if (String(row.gateway_id) !== String(gateway.dbId)) {
        throw new Error(`Payment gateway mismatch for transaction ${txId}`);
      }
      if (gateway.adapter.slug === 'cod') {
        throw new Error('COD transactions cannot be settled via public callback');
      }
      if (gateway.adapter.slug === 'mock' && !isMockGatewayAllowed()) {
        throw new Error('Mock payment gateway is disabled in this environment');
      }

      if (row.status === 'success' || row.status === 'failed') {
        return { status: row.status as PaymentStatus, orderId: String(row.order_id) };
      }

      await tx.execute(sql`UPDATE payment_transactions SET status = 'processing' WHERE id = ${txId}`);

      // External verification (inside transaction to hold the lock)
      let verifyResult;
      try {
        verifyResult = await gateway.adapter.verifyTransaction(
          { gatewayTxId: String(row.gateway_tx_id), callbackData },
          gateway.config
        );
      } catch (verifyErr: any) {
        // Revert stuck 'processing' status to 'failed'
        logger.error(`[PaymentService] Gateway verify failed for ${txId}: ${verifyErr.message}`);
        await tx.execute(sql`UPDATE payment_transactions SET status = 'failed' WHERE id = ${txId}`);
        return { status: 'failed' as PaymentStatus, orderId: String(row.order_id) };
      }

      await tx.execute(sql`
        UPDATE payment_transactions
        SET status = ${verifyResult.status},
            paid_at = ${verifyResult.status === 'success' ? new Date().toISOString() : null},
            gateway_response = ${JSON.stringify(verifyResult.raw || {})}
        WHERE id = ${txId}
      `);

      if (verifyResult.status === 'success') {
        const dbAmount = Number(row.amount || 0);
        // Correct the amount mismatch check logic: verifyResult.amount from ZarinPal adapter 
        // normally matches but if the adapter starts returning real amounts, we check correctly.
        const gatewayAmount = verifyResult.amount || dbAmount;

        if (Math.abs(gatewayAmount - dbAmount) > 0.01) {
          logger.error(`[PaymentService] AMOUNT MISMATCH: DB=${dbAmount}, gateway=${gatewayAmount}`);
          await tx.execute(sql`UPDATE payment_transactions SET status = 'failed', gateway_response = ${JSON.stringify({ reason: 'amount_mismatch', db: dbAmount, gateway: gatewayAmount })} WHERE id = ${txId}`);
          // Don't return early; we still want to log the webhook event below
          verifyResult.status = 'failed';
        } else {
          await tx.execute(sql`UPDATE orders SET payment_status = 'paid', paid_amount = ${dbAmount}, status = CASE WHEN status = 'pending' THEN 'processing' ELSE status END WHERE id = ${String(row.order_id)}`);
        }
      }

      await tx.execute(sql`
        INSERT INTO payment_webhooks (gateway_id, transaction_id, event, payload)
        VALUES (${gateway.dbId}, ${txId}, ${'payment.' + verifyResult.status}, ${JSON.stringify(callbackData)})
      `);

      const finalStatus = verifyResult.status === 'success' ? 'success' : 'failed';
      logger.info(`[PaymentService] Callback processed: ${txId} → ${finalStatus}`);
      return { status: finalStatus, orderId: String(row.order_id) };
    });
  },

  async handleWebhook(
    gatewaySlug: string,
    headers: Record<string, string | string[] | undefined>,
    body: any,
    rawBody?: string,
  ): Promise<{ processed: boolean }> {
    const gateway = await getGateway(gatewaySlug);
    if (!gateway) {
      logger.warn(`[PaymentService] Webhook for unknown gateway: ${gatewaySlug}`);
      return { processed: false };
    }

    const envSecretKey = `PAYMENT_WEBHOOK_SECRET_${gatewaySlug.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
    const webhookSecret = String(
      gateway.config?.webhookSecret ||
        gateway.config?.webhook_secret ||
        gateway.config?.secretKey ||
        process.env[envSecretKey] ||
        process.env.PAYMENT_WEBHOOK_SECRET ||
        '',
    );

    const payload = typeof rawBody === 'string' ? rawBody : JSON.stringify(body ?? {});
    const verification = verifyWebhookSignatureAndTimestamp(headers, payload, webhookSecret);
    if (!verification.valid) {
      logger.warn(
        `[PaymentService] Rejected webhook for ${gatewaySlug}: ${verification.reason}`,
      );
      const err: any = new Error(`Webhook signature verification failed: ${verification.reason}`);
      err.statusCode = 401;
      throw err;
    }

    const txId = body?.txId || body?.transaction_id || body?.data?.id;
    if (!txId) {
      logger.warn(`[PaymentService] Webhook missing transaction ID`);
      return { processed: false };
    }

    await this.handleCallback(gatewaySlug, txId, body);
    return { processed: true };
  },

  async getTransactionStatus(txId: string): Promise<any> {
    const result = await db.execute(sql`
      SELECT t.*, g.slug as gateway_slug, g.name as gateway_name
      FROM payment_transactions t
      JOIN payment_gateways g ON t.gateway_id = g.id
      WHERE t.id = ${txId}
    `);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0]!;
    return {
      id: String(row.id),
      orderId: String(row.order_id),
      gatewaySlug: row.gateway_slug,
      gatewayName: row.gateway_name,
      amount: Number(row.amount),
      currency: row.currency,
      status: row.status,
      paidAt: row.paid_at,
      createdAt: row.created_at,
      locale: (row.metadata as any)?.locale === 'en' ? 'en' : 'fa',
    };
  },

  async refundPayment(txId: string, amount?: number, reason?: string): Promise<any> {
    const txData = await db.transaction(async (tx) => {
      const txResult = await tx.execute(sql`
        SELECT t.*, g.slug as gateway_slug
        FROM payment_transactions t
        JOIN payment_gateways g ON t.gateway_id = g.id
        WHERE t.id = ${txId} AND t.status = 'success'
        FOR UPDATE OF t
      `);

      if (txResult.rows.length === 0) {
        throw new Error('Transaction not found or not eligible for refund');
      }

      const row = txResult.rows[0]!;
      await tx.execute(sql`UPDATE payment_transactions SET status = 'processing' WHERE id = ${txId}`);

      return { gatewayTxId: String(row.gateway_tx_id), amount: Number(row.amount), orderId: String(row.order_id), gatewaySlug: String(row.gateway_slug) };
    });

    const gateway = await getGateway(txData.gatewaySlug);
    if (!gateway || !gateway.adapter.refundTransaction) {
      await db.execute(sql`UPDATE payment_transactions SET status = 'success' WHERE id = ${txId}`);
      throw new Error('Gateway does not support refunds');
    }

    const refundAmount = amount || txData.amount;
    const result = await gateway.adapter.refundTransaction({ gatewayTxId: txData.gatewayTxId, amount: refundAmount, reason }, gateway.config);

    if (result.status === 'success') {
      await db.transaction(async (tx) => {
        await tx.execute(sql`UPDATE payment_transactions SET status = 'refunded' WHERE id = ${txId}`);
        await tx.execute(sql`UPDATE orders SET payment_status = 'refunded' WHERE id = ${txData.orderId}`);
      });
    } else {
      await db.execute(sql`UPDATE payment_transactions SET status = 'success' WHERE id = ${txId}`);
    }

    logger.info(`[PaymentService] Refund ${result.status}: ${txId} (${refundAmount})`);
    return result;
  },

  async listTransactions(page = 1, limit = 20, status?: string): Promise<{ transactions: any[]; total: number }> {
    const offset = (page - 1) * limit;

    const countResult = status
      ? await db.execute(sql`SELECT COUNT(*) as total FROM payment_transactions t WHERE t.status = ${status}`)
      : await db.execute(sql`SELECT COUNT(*) as total FROM payment_transactions t`);

    const total = Number(countResult.rows[0]?.total || 0);

    const result = status
      ? await db.execute(sql`
          SELECT t.id, t.order_id, t.gateway_tx_id, t.amount, t.currency,
                 t.status, t.paid_at, t.created_at,
                 g.slug as gateway_slug, g.name as gateway_name,
                 o.order_number
          FROM payment_transactions t
          JOIN payment_gateways g ON t.gateway_id = g.id
          LEFT JOIN orders o ON t.order_id = o.id
          WHERE t.status = ${status}
          ORDER BY t.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `)
      : await db.execute(sql`
          SELECT t.id, t.order_id, t.gateway_tx_id, t.amount, t.currency,
                 t.status, t.paid_at, t.created_at,
                 g.slug as gateway_slug, g.name as gateway_name,
                 o.order_number
          FROM payment_transactions t
          JOIN payment_gateways g ON t.gateway_id = g.id
          LEFT JOIN orders o ON t.order_id = o.id
          ORDER BY t.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `);

    return {
      transactions: result.rows.map((row: any) => ({
        id: String(row.id),
        orderId: String(row.order_id),
        orderNumber: row.order_number,
        gatewaySlug: row.gateway_slug,
        gatewayName: row.gateway_name,
        gatewayTxId: row.gateway_tx_id,
        amount: Number(row.amount),
        currency: row.currency,
        status: row.status,
        paidAt: row.paid_at,
        createdAt: row.created_at,
      })),
      total,
    };
  },
};
