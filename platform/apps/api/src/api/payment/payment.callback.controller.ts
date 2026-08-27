// src/api/payment/payment.callback.controller.ts
// GET /payments/callback/:gatewaySlug — browser redirect after gateway payment
// Extracted verbatim from payment.routes.ts — behavior preserved.

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import { safeErrorMessage } from './payment.constants.js';
import { FRONTEND_URL } from './payment.constants.js';

export async function handlePaymentCallback(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.query.txId || '');
    const callbackData = req.query as Record<string, string>;

    if (!txId) {
      res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=missing_tx_id`);
      return;
    }

    const { db: txDb } = await import('../../config/drizzle.js');
    const { sql: txSql } = await import('drizzle-orm');
    const txLocaleResult = await txDb.execute(txSql`
      SELECT metadata->>'locale' AS locale FROM payment_transactions WHERE id = ${txId}::uuid LIMIT 1
    `).catch(() => ({ rows: [] as any[] }));
    const txLocale = (txLocaleResult.rows[0] as any)?.locale === 'en' ? 'en' : 'fa';

    const result = await paymentService.handleCallback(gatewaySlug, txId, callbackData);

    if (result.status === 'success') {
      const { db } = await import('../../config/drizzle.js');
      const { sql } = await import('drizzle-orm');

      const orderResult = await db.execute(sql`
        SELECT o.id, o.user_id, o.saleor_order_id, o.saleor_checkout_id, o.total_amount, o.currency, o.voucher_code, o.discount_amount
        FROM orders o
        JOIN payment_transactions t ON t.order_id = o.id
        WHERE t.id = ${txId}::uuid
        FOR UPDATE OF o
        LIMIT 1
      `);

      const order = orderResult.rows[0] as any;

      if (order && order.saleor_order_id) {
        logger.warn(`[PaymentCallback] DUPLICATE CALLBACK: order ${order.id} already has Saleor order ${order.saleor_order_id} — skipping`);
      }

      if (order && !order.saleor_order_id) {
        // Async finalization marker: claim the order so no concurrent process
        // (duplicate callback, finalizer cron, reconciliation) double-builds the
        // Saleor order. The actual Saleor order construction (createCheckout →
        // attach → email → addresses → delivery → transaction → complete) now
        // happens asynchronously in the OrderFinalizer cron, so the customer
        // gets an instant redirect instead of blocking ~4s on Saleor here.
        const claimed = await db.execute(sql`
          UPDATE orders SET saleor_order_id = 'pending'
          WHERE id = ${order.id}::uuid AND (saleor_order_id IS NULL OR saleor_order_id = '')
          RETURNING id
        `);
        if ((claimed.rows as any[]).length === 0) {
          logger.warn(`[PaymentCallback] Order ${order.id} already claimed by another process — skipping`);
        } else {
          logger.info(`[PaymentCallback] Payment verified for order ${order.id} — marked pending, Saleor order finalizing async`);
        }
      }

      res.redirect(`${FRONTEND_URL}/${txLocale}/order-success?txId=${txId}`);
    } else {
      res.redirect(`${FRONTEND_URL}/${txLocale}/payment/failed?txId=${txId}`);
    }
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback:', error);
    res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=verification_error`);
  }
}

export async function handlePostCallback(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.body.txId || req.query.txId || '');

    if (!txId) {
      res.status(400).json({ error: 'txId is required' });
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, req.body);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback handler:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}

export async function handleWebhook(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);

    const result = await paymentService.handleWebhook(
      gatewaySlug,
      req.headers as Record<string, string>,
      req.body
    );
    res.json({ success: true, processed: result.processed });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in webhook handler:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}
