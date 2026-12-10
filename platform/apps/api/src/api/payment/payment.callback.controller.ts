// src/api/payment/payment.callback.controller.ts
// GET /payments/callback/:gatewaySlug — browser redirect after gateway payment
// Extracted verbatim from payment.routes.ts — behavior preserved.

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import { safeErrorMessage } from './payment.constants.js';
import { FRONTEND_URL } from './payment.constants.js';
import { runAsShop, allShopIds } from '../../core/tenant-scope.js';
import { getShop } from '../../config/shops.js';

/**
 * Resolve the shop owning a payment transaction.
 *
 * Gateway callbacks are unauthenticated browser redirects on the platform
 * host (request context = 'default'). Under RLS a non-default shop's rows
 * are invisible there, so the shop MUST be established before touching the
 * transaction — otherwise every non-default shop's payment verification
 * silently 404s. The initiation-time `&shop=` URL stamp (payment.utils)
 * is trusted only after proving the tx row actually lives in that shop;
 * otherwise we scan known shops (small N, one indexed lookup each).
 *
 * Replay storms (user refresh, gateway retries) hit this path hard — the
 * resolved shop is cached in Redis for 1h so repeats are a single GET.
 */
const TX_SHOP_CACHE_TTL = 3600;
function txShopKey(txId: string): string {
  return `payment:txshop:${txId}`;
}
async function resolveTxShop(txId: string, hintedShop: string): Promise<string | null> {
  const { db } = await import('../../config/drizzle.js');
  const { sql } = await import('drizzle-orm');
  const { redisClient } = await import('../../services/cache.service.js');
  try {
    const cached = await redisClient.get(txShopKey(txId));
    if (cached && getShop(cached)) return cached;
  } catch {
    /* cache miss is fine */
  }
  const owns = async (shopId: string): Promise<boolean> => {
    try {
      const found: any = await runAsShop(shopId, () =>
        db.execute(sql`
          SELECT 1 FROM orders o
          JOIN payment_transactions t ON t.order_id = o.id
          WHERE t.id = ${txId}::uuid LIMIT 1
        `),
      );
      return (found.rows as any[]).length > 0;
    } catch {
      return false;
    }
  };
  const cacheShop = async (shopId: string): Promise<void> => {
    try {
      await redisClient.setex(txShopKey(txId), TX_SHOP_CACHE_TTL, shopId);
    } catch {
      /* best effort */
    }
  };
  if (hintedShop && getShop(hintedShop) && (await owns(hintedShop))) {
    await cacheShop(hintedShop);
    return hintedShop;
  }
  for (const shopId of allShopIds()) {
    if (shopId !== hintedShop && (await owns(shopId))) {
      await cacheShop(shopId);
      return shopId;
    }
  }
  return null;
}

export async function handlePaymentCallback(req: Request, res: Response): Promise<void> {
  const gatewaySlug = String(req.params.gatewaySlug);
  const txId = String(req.query.txId || '');
  if (!txId) {
    res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=missing_tx_id`);
    return;
  }
  const shop = await resolveTxShop(txId, String(req.query.shop || ''));
  if (!shop) {
    logger.warn(`[PaymentCallback] tx ${txId} not found in any shop — refusing to verify`);
    res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=unknown_transaction`);
    return;
  }
  return runAsShop(shop, () => handlePaymentCallbackInShop(req, res, gatewaySlug, txId));
}

async function handlePaymentCallbackInShop(req: Request, res: Response, gatewaySlug: string, txId: string): Promise<void> {
  try {
    const callbackData = req.query as Record<string, string>;
    // Per-shop storefront for the post-payment landing (falls back to the
    // platform default when the shop has no frontendUrl configured).
    const { paymentUrls } = await import('../../config/shop-settings.js');
    const shopFrontend = paymentUrls().frontendUrl || FRONTEND_URL;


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

      // Plain read (NO FOR UPDATE here): under PgBouncer transaction mode a
      // lock outside db.transaction() releases on return and serializes
      // nothing. The atomic claim UPDATE below is the real guard — it only
      // wins when the order is still unclaimed, so duplicate callbacks,
      // the finalizer and the reconciler can never double-build.
      const orderResult = await db.execute(sql`
        SELECT o.id, o.user_id, o.saleor_order_id, o.saleor_checkout_id, o.total_amount, o.currency, o.voucher_code, o.discount_amount
        FROM orders o
        JOIN payment_transactions t ON t.order_id = o.id
        WHERE t.id = ${txId}::uuid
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

      res.redirect(`${shopFrontend}/${txLocale}/order-success?txId=${txId}`);
    } else {
      res.redirect(`${shopFrontend}/${txLocale}/payment/failed?txId=${txId}`);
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

    const shop = await resolveTxShop(txId, String(req.body.shop || req.query.shop || ''));
    if (!shop) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }

    const result = await runAsShop(shop, () =>
      paymentService.handleCallback(gatewaySlug, txId, req.body),
    );
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback handler:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}

export async function handleWebhook(req: Request, res: Response): Promise<void> {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.body?.txId || req.body?.transaction_id || req.body?.data?.id || '');
    const hintedShop = String(req.query.shop || req.body?.shop || '');
    const rawBody = typeof (req as any).rawBody === 'string' ? (req as any).rawBody : undefined;

    const invoke = () =>
      paymentService.handleWebhook(
        gatewaySlug,
        req.headers as Record<string, string | string[] | undefined>,
        req.body,
        rawBody,
      );

    let result: { processed: boolean };
    if (txId) {
      const shop = await resolveTxShop(txId, hintedShop);
      result = shop ? await runAsShop(shop, invoke) : await invoke();
    } else {
      result = await invoke();
    }

    res.json({ success: true, processed: result.processed });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in webhook handler:', error);
    const status = error?.statusCode === 401 ? 401 : 400;
    res.status(status).json({ error: safeErrorMessage(error) });
  }
}
