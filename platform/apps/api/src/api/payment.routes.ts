import { Router, Request, Response } from 'express';
import { paymentService } from '../services/payment/payment.service.js';
import { logger } from '../utils/logger.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';
import type { CartOwner } from '../types/cart.types.js';

const router = Router();

/**
 * GET /payments/gateways — List available payment gateways
 */
router.get('/gateways', async (req: Request, res: Response) => {
  try {
    const currency = req.query.currency as string | undefined;
    const gateways = await paymentService.getAvailableGateways(currency);
    res.json({ success: true, data: gateways });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error listing gateways:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /payments/initiate — Start a payment for an order
 */
router.post('/initiate', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { orderId, gatewayId } = req.body as { orderId?: string; gatewayId?: string };
    if (!orderId || !gatewayId) {
      res.status(400).json({ error: 'orderId and gatewayId are required' });
      return;
    }

    const result = await paymentService.initiatePayment(orderId, gatewayId);
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error initiating payment:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /payments/redirect/:txId — User redirect after gateway payment
 */
router.get('/redirect/:txId', async (req: Request, res: Response) => {
  try {
    const txId = String(req.params.txId);
    const gatewaySlug = String(req.query.gateway || '');
    const callbackData = req.query as Record<string, string>;

    if (!gatewaySlug) {
      const status = await paymentService.getTransactionStatus(txId);
      if (!status) {
        res.redirect('/payment/failed?reason=transaction_not_found');
        return;
      }
      const result = await paymentService.handleCallback(status.gatewaySlug, txId, callbackData);
      res.redirect(result.status === 'success' ? `/payment/success?txId=${txId}` : `/payment/failed?txId=${txId}`);
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, callbackData);
    res.redirect(result.status === 'success' ? `/payment/success?txId=${txId}` : `/payment/failed?txId=${txId}`);
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in redirect handler:', error);
    res.redirect('/payment/failed?reason=verification_error');
  }
});

/**
 * POST /payments/checkout — Create order + initiate payment in one shot
 * Used by the frontend checkout page. Creates a local order from the
 * user's cart, then immediately starts the payment flow.
 */
router.post('/checkout', optionalAuthMiddleware, async (req: Request, res: Response) => {
  try {
    const { gatewaySlug, shippingAddress, currency } = req.body as {
      gatewaySlug?: string;
      shippingAddress?: any;
      currency?: string;
    };
    const userId = (req as any).user?.userId;
    const guestId = (req as any).guestId;
    const ownerVal = userId || guestId;
    if (!ownerVal) {
      res.status(400).json({ error: 'No active cart session found' });
      return;
    }
    if (!gatewaySlug) {
      res.status(400).json({ error: 'gatewaySlug is required' });
      return;
    }

    const { db } = await import('../config/drizzle.js');
    const { sql } = await import('drizzle-orm');
    const { randomUUID } = await import('crypto');
    const cartLocalService = await import('../services/cartLocal.service.js');

    const owner: CartOwner = userId
      ? { type: 'user', id: userId }
      : { type: 'guest', id: guestId };

    const enrichedItems = await cartLocalService.getCartItemsEnriched(owner) as any[];

    if (!enrichedItems || enrichedItems.length === 0) {
      logger.warn(`[PaymentCheckout] Cart is empty for ${owner.type}:${ownerVal}`);
      const cartCheck = await db.execute(sql`
        SELECT id, items FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
      `);
      const rawCart = cartCheck.rows[0] as any;
      logger.warn(`[PaymentCheckout] Raw cart items: ${JSON.stringify(rawCart?.items || [])}`);
      res.status(400).json({ error: 'Cart is empty' });
      return;
    }

    const cartMetaResult = await db.execute(sql`
      SELECT metadata FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
    `);
    const cartMeta = (cartMetaResult.rows[0] as any)?.metadata || {};

    let subtotal = 0;
    const orderItems = enrichedItems.map((item: any) => {
      const price = item.product?.price || 0;
      const qty = item.quantity || 1;
      subtotal += price * qty;
      return {
        variantId: item.variantId,
        productName: item.product?.name || '',
        quantity: qty,
        unitPrice: price,
      };
    });

    const totalAmount = subtotal;
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = randomUUID().replace(/-/g, '').substring(0, 6).toUpperCase();
    const orderNumber = `ORD-${timestamp}-${random}`;

    const orderResult = await db.execute(sql`
      INSERT INTO orders (user_id, order_number, currency, subtotal, total_amount, notes, shipping_address_id)
      VALUES (
        ${userId || null}::uuid,
        ${orderNumber},
        ${currency || 'IRR'},
        ${subtotal.toString()},
        ${totalAmount.toString()},
        ${JSON.stringify({ ...(shippingAddress || {}), email: cartMeta.email || '' })},
        NULL
      )
      RETURNING id, order_number
    `);

    const orderId = String(orderResult.rows[0]!.id);

    for (const item of orderItems) {
      await db.execute(sql`
        INSERT INTO order_items (order_id, variant_id, product_name, quantity, unit_price, total_price)
        VALUES (
          ${orderId}::uuid,
          ${item.variantId || null},
          ${item.productName},
          ${item.quantity},
          ${item.unitPrice.toString()},
          ${(item.unitPrice * item.quantity).toString()}
        )
      `);
    }

    if (userId) {
      await db.execute(sql`
        INSERT INTO order_status_history (order_id, status, changed_by, comment)
        VALUES (${orderId}::uuid, 'pending', ${userId}::uuid, 'Order created')
      `);
    } else {
      await db.execute(sql`
        INSERT INTO order_status_history (order_id, status, comment)
        VALUES (${orderId}::uuid, 'pending', 'Order created (guest)')
      `);
    }

    const result = await paymentService.initiatePayment(orderId, gatewaySlug, currency || 'IRR');

    res.json({
      success: true,
      data: {
        orderId,
        orderNumber,
        transactionId: result.transactionId,
        redirectUrl: result.redirectUrl,
        status: result.status,
      }
    });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in checkout+pay:', error);
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /payments/callback/:gatewaySlug — Gateway browser redirect after payment
 * ZarinPal redirects user here with ?Authority=xxx&Status=OK (GET).
 */
router.get('/callback/:gatewaySlug', async (req: Request, res: Response) => {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.query.txId || '');
    const callbackData = req.query as Record<string, string>;

    if (!txId) {
      res.redirect('https://pixelstack.cloud/en/payment/failed?reason=missing_tx_id');
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, callbackData);

    if (result.status === 'success') {
      const { db } = await import('../config/drizzle.js');
      const { sql } = await import('drizzle-orm');

      const orderResult = await db.execute(sql`
        SELECT o.id, o.user_id, o.saleor_order_id, o.total_amount
        FROM orders o
        JOIN payment_transactions t ON t.order_id = o.id
        WHERE t.id = ${txId}::uuid
        LIMIT 1
      `);

      const order = orderResult.rows[0] as any;

      if (order && !order.saleor_order_id) {
        const itemsResult = await db.execute(sql`
          SELECT variant_id, quantity FROM order_items WHERE order_id = ${order.id}::uuid
        `);

        const lines = (itemsResult.rows as any[])
          .filter(r => r.variant_id)
          .map(r => ({ variantId: r.variant_id, quantity: r.quantity }));

        if (lines.length > 0) {
          try {
            const cartService = await import('../services/cart.service.js');
            const { ensureSaleorCustomer, attachCustomerToCheckout } = await import('../services/saleor-user.service.js');
            const userId = order.user_id ? String(order.user_id) : undefined;
            const saleorResult = await cartService.createCheckoutWithLines(lines, 'default-channel', userId);

            const orderMeta = await db.execute(sql`
              SELECT notes FROM orders WHERE id = ${order.id}::uuid
            `);
            const orderData = (() => {
              try { return JSON.parse((orderMeta.rows[0] as any)?.notes || '{}'); } catch { return {}; }
            })();
            const shippingAddress = {
              firstName: orderData.firstName || 'Customer',
              lastName: orderData.lastName || '',
              streetAddress1: orderData.streetAddress1 || '',
              city: orderData.city || '',
              postalCode: orderData.postalCode || '',
              phone: orderData.phone || '',
            };

            let saleorEmail = 'guest@pixelstack.cloud';
            if (userId) {
              const saleorUser = await ensureSaleorCustomer(userId);
              if (saleorUser) {
                saleorEmail = saleorUser.email;
                await attachCustomerToCheckout(saleorResult.checkoutId, saleorEmail);
              }
            } else {
              const guestMeta = await db.execute(sql`
                SELECT metadata FROM carts WHERE guest_id IS NOT NULL LIMIT 1
              `);
              const guestData = (guestMeta.rows[0] as any)?.metadata || {};
              if (guestData.email) {
                saleorEmail = guestData.email;
              }
            }

            await cartService.updateCartEmail(saleorResult.checkoutId, saleorEmail);

            if (shippingAddress.firstName) {
              const rawPostal = (shippingAddress.postalCode || '').replace(/\D/g, '');
              const saleorAddress = {
                firstName: shippingAddress.firstName,
                lastName: shippingAddress.lastName || '',
                streetAddress1: shippingAddress.streetAddress1 || '',
                streetAddress2: '',
                city: shippingAddress.city || 'Tehran',
                postalCode: rawPostal.length >= 10 ? rawPostal.slice(0, 10) : rawPostal.padEnd(10, '0'),
                country: 'IR',
                countryArea: '',
                phone: shippingAddress.phone || '',
              };
              try {
                await cartService.updateCartAddresses(saleorResult.checkoutId, saleorAddress);
                logger.info(`[PaymentCallback] Saleor addresses set for checkout ${saleorResult.checkoutId}`);
              } catch (addrErr: any) {
                logger.error(`[PaymentCallback] Failed to set addresses: ${addrErr.message}`);
              }
            }

            await db.execute(sql`
              UPDATE orders SET saleor_order_id = ${saleorResult.checkoutId}
              WHERE id = ${order.id}::uuid
            `);

            try {
              const { TRANSACTION_CREATE_MUTATION, CHECKOUT_COMPLETE_MUTATION } = await import('../services/cart-service/queries.js');

              const PAYMENT_APP_TOKEN = process.env.SALEOR_PAYMENT_APP_TOKEN || '';
              if (!PAYMENT_APP_TOKEN) {
                logger.warn('[PaymentCallback] SALEOR_PAYMENT_APP_TOKEN not set, skipping Saleor order creation');
              } else {
                const paymentExecuteGraphQL = async (query: string, variables: any) => {
                  const fetch = (await import('node-fetch')).default;
                  const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
                  const response = await fetch(SALEOR_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${PAYMENT_APP_TOKEN}` },
                    body: JSON.stringify({ query, variables }),
                  });
                  return response.json() as Promise<any>;
                };

                const checkoutQuery = await paymentExecuteGraphQL(`
                  query GetCheckoutTotal($id: ID!) {
                    checkout(id: $id) {
                      totalPrice { gross { amount currency } }
                    }
                  }
                `, { id: saleorResult.checkoutId });

                const saleorTotal = checkoutQuery.data?.checkout?.totalPrice?.gross?.amount || Number(order.total_amount);
                const saleorCurrency = checkoutQuery.data?.checkout?.totalPrice?.gross?.currency || 'USD';
                logger.info(`[PaymentCallback] Saleor checkout total: ${saleorTotal} ${saleorCurrency}`);

                const txResult: any = await paymentExecuteGraphQL(TRANSACTION_CREATE_MUTATION, {
                  id: saleorResult.checkoutId,
                  transaction: {
                    name: 'ZarinPal',
                    message: 'Payment completed via ZarinPal gateway.',
                    pspReference: txId,
                    amountCharged: {
                      currency: saleorCurrency,
                      amount: saleorTotal,
                    },
                  },
                });

                const tx = txResult.data?.transactionCreate?.transaction;
                if (tx?.id) {
                  logger.info(`[PaymentCallback] Saleor transaction injected: ${tx.id}`);

                  const completeResult = await paymentExecuteGraphQL(CHECKOUT_COMPLETE_MUTATION, {
                    checkoutId: saleorResult.checkoutId,
                  });

                  const saleorOrder = completeResult.data?.checkoutComplete?.order;
                  if (saleorOrder) {
                    logger.info(`[PaymentCallback] Saleor order #${saleorOrder.number} created for order ${order.id}`);
                  } else {
                    const errs = completeResult.data?.checkoutComplete?.errors;
                    logger.warn(`[PaymentCallback] checkoutComplete: ${JSON.stringify(errs)}`);
                  }
                } else {
                  const txErrs = txResult.data?.transactionCreate?.errors;
                  logger.warn(`[PaymentCallback] transactionCreate failed: ${JSON.stringify(txErrs)}`);
                }
              }
            } catch (txErr: any) {
              logger.error(`[PaymentCallback] Saleor transaction flow failed (non-critical): ${txErr.message}`);
            }

            logger.info(`[PaymentCallback] Saleor checkout ${saleorResult.checkoutId} linked to order ${order.id}`);
          } catch (saleorErr: any) {
            logger.error(`[PaymentCallback] Failed to create Saleor checkout: ${saleorErr.message}`);
          }
        }
      }

      res.redirect(`https://pixelstack.cloud/en/order-success?txId=${txId}`);
    } else {
      res.redirect(`https://pixelstack.cloud/en/payment/failed?txId=${txId}`);
    }
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback:', error);
    res.redirect('https://pixelstack.cloud/en/payment/failed?reason=verification_error');
  }
});

/**
 * POST /payments/callback/:gatewaySlug — Gateway callback (server-side verification)
 */
router.post('/callback/:gatewaySlug', async (req: Request, res: Response) => {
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
    res.status(400).json({ error: error.message });
  }
});

/**
 * POST /payments/webhook/:gatewaySlug — Webhook from gateway
 */
router.post('/webhook/:gatewaySlug', async (req: Request, res: Response) => {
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
    res.status(400).json({ error: error.message });
  }
});

/**
 * GET /payments/status/:txId — Check transaction status
 */
router.get('/status/:txId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const txId = String(req.params.txId);
    const status = await paymentService.getTransactionStatus(txId);
    if (!status) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    res.json({ success: true, data: status });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error getting status:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
