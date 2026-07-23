import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { getGateway } from './gateway-registry.js';
import { buildCallbackUrl, buildReturnUrl } from './payment.utils.js';
import type { PaymentStatus } from './payment.interface.js';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';
const FRONTEND_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://pixelstack.cloud';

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

    if (currency) {
      gateways = gateways.filter((g: any) =>
        !g.supportedCurrencies || g.supportedCurrencies.includes(currency)
      );
    }

    return gateways;
  },

  async initiatePayment(orderId: string, gatewaySlug: string, currency = 'USD'): Promise<{
    transactionId: string;
    redirectUrl?: string;
    clientSecret?: string;
    status: string;
  }> {
    const gateway = await getGateway(gatewaySlug);
    if (!gateway) {
      throw new Error(`Payment gateway not found: ${gatewaySlug}`);
    }

    const orderResult = await db.execute(sql`
      SELECT id, total_amount, order_number FROM orders WHERE id = ${orderId}
    `);

    if (orderResult.rows.length === 0) {
      throw new Error(`Order not found: ${orderId}`);
    }

    const order = orderResult.rows[0]!;
    const amount = Number(order.total_amount);

    const txResult = await db.execute(sql`
      INSERT INTO payment_transactions (order_id, gateway_id, amount, currency, status)
      VALUES (${orderId}, ${gateway.dbId}, ${amount}, ${currency}, 'pending')
      RETURNING id
    `);

    const transactionId = String(txResult.rows[0]!.id);

    const callbackUrl = buildCallbackUrl(API_BASE_URL, gatewaySlug, transactionId);
    const returnUrl = buildReturnUrl(FRONTEND_URL, transactionId);

    const result = await gateway.adapter.createTransaction(
      {
        orderId,
        amount,
        currency,
        description: `Order ${order.order_number}`,
        callbackUrl,
        returnUrl,
      },
      gateway.config
    );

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

    const txResult = await db.execute(sql`
      SELECT t.id, t.order_id, t.gateway_tx_id, t.status
      FROM payment_transactions t
      WHERE t.id = ${txId}
      FOR UPDATE
    `);

    if (txResult.rows.length === 0) {
      throw new Error(`Transaction not found: ${txId}`);
    }

    const tx = txResult.rows[0]!;

    if (tx.status === 'success' || tx.status === 'failed') {
      logger.warn(`[PaymentService] DUPLICATE CALLBACK detected: txId=${txId} already ${tx.status} — returning cached result`);
      return { status: tx.status as PaymentStatus, orderId: String(tx.order_id) };
    }

    const verifyResult = await gateway.adapter.verifyTransaction(
      {
        gatewayTxId: String(tx.gateway_tx_id),
        callbackData,
      },
      gateway.config
    );

    await db.execute(sql`
      UPDATE payment_transactions
      SET status = ${verifyResult.status},
          paid_at = ${verifyResult.status === 'success' ? new Date().toISOString() : null},
          gateway_response = ${JSON.stringify(verifyResult.raw || {})}
      WHERE id = ${txId}
    `);

    if (verifyResult.status === 'success') {
      const txData = await db.execute(sql`
        SELECT amount FROM payment_transactions WHERE id = ${txId}
      `);
      const dbAmount = Number(txData.rows[0]?.amount || 0);
      const gatewayAmount = verifyResult.amount || dbAmount;

      // FINAL AMOUNT CHECK: gateway-reported amount must match DB amount
      if (Math.abs(gatewayAmount - dbAmount) > 0.01) {
        logger.error(`[PaymentService] AMOUNT MISMATCH: DB=${dbAmount}, gateway=${gatewayAmount} — marking as failed`);
        await db.execute(sql`
          UPDATE payment_transactions SET status = 'failed', gateway_response = ${JSON.stringify({ reason: 'amount_mismatch', db: dbAmount, gateway: gatewayAmount })}
          WHERE id = ${txId}
        `);
        return { status: 'failed', orderId: String(tx.order_id) };
      }

      await db.execute(sql`
        UPDATE orders
        SET payment_status = 'paid',
            paid_amount = ${dbAmount}
        WHERE id = ${tx.order_id}
      `);
    }

    await db.execute(sql`
      INSERT INTO payment_webhooks (gateway_id, transaction_id, event, payload)
      VALUES (${gateway.dbId}, ${txId}, ${'payment.' + verifyResult.status}, ${JSON.stringify(callbackData)})
    `);

    logger.info(`[PaymentService] Callback processed: ${txId} → ${verifyResult.status}`);

    return { status: verifyResult.status, orderId: String(tx.order_id) };
  },

  async handleWebhook(gatewaySlug: string, _headers: Record<string, string>, body: any): Promise<{ processed: boolean }> {
    const gateway = await getGateway(gatewaySlug);
    if (!gateway) {
      logger.warn(`[PaymentService] Webhook for unknown gateway: ${gatewaySlug}`);
      return { processed: false };
    }

    const txId = body.txId || body.transaction_id || body.data?.id;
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
    };
  },

  async refundPayment(txId: string, amount?: number, reason?: string): Promise<any> {
    const txResult = await db.execute(sql`
      SELECT t.*, g.slug as gateway_slug
      FROM payment_transactions t
      JOIN payment_gateways g ON t.gateway_id = g.id
      WHERE t.id = ${txId} AND t.status = 'success'
      FOR UPDATE OF t
    `);

    if (txResult.rows.length === 0) {
      throw new Error('Transaction not found or not eligible for refund');
    }

    const tx = txResult.rows[0]!;
    const gateway = await getGateway(String(tx.gateway_slug));
    if (!gateway || !gateway.adapter.refundTransaction) {
      throw new Error('Gateway does not support refunds');
    }

    const refundAmount = amount || Number(tx.amount);

    const result = await gateway.adapter.refundTransaction(
      {
        gatewayTxId: String(tx.gateway_tx_id),
        amount: refundAmount,
        reason,
      },
      gateway.config
    );

    if (result.status === 'success') {
      await db.execute(sql`
        UPDATE payment_transactions SET status = 'refunded' WHERE id = ${txId}
      `);
      await db.execute(sql`
        UPDATE orders SET payment_status = 'refunded' WHERE id = ${tx.order_id}
      `);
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
