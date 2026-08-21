import { Router, Request, Response } from 'express';
import { paymentService } from '../services/payment/payment.service.js';
import { logger } from '../utils/logger.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';
import { paymentCheckoutRateLimit, paymentCallbackRateLimit } from '../middleware/rate-limiter.middleware.js';
import type { CartOwner } from '../types/cart.types.js';
import { RequestContextStore } from '../core/request-context.js';

const router = Router();
const DOMAIN = process.env.DOMAIN_NAME || '';
const FRONTEND_URL = process.env.FRONTEND_URL || (DOMAIN ? `https://${DOMAIN}` : '');

const SAFE_ERROR_MESSAGES: Record<string, string> = {
  'Cart is empty': 'Cart is empty',
  'gatewaySlug is required': 'Payment method is required',
  'orderId and gatewayId are required': 'Missing required fields',
  'txId is required': 'Transaction ID is required',
  'No active cart session found': 'No active cart session found',
  'Invalid payment amount': 'Invalid payment amount',
  'Insufficient stock': 'One or more items are out of stock. Please review your cart.',
  'Insufficient stock for the line.': 'One or more items are out of stock. Please review your cart.',
};

function safeErrorMessage(error: any): string {
  if (error.statusCode) return error.message;
  return SAFE_ERROR_MESSAGES[error.message] || 'An unexpected error occurred';
}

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
    res.status(500).json({ error: safeErrorMessage(error) });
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
    res.status(400).json({ error: safeErrorMessage(error) });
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
router.post('/checkout', optionalAuthMiddleware, paymentCheckoutRateLimit.middleware(), async (req: Request, res: Response) => {
  try {
    const { gatewaySlug, shippingAddress, currency, clientReferenceId, deliveryMethodSlug } = req.body as {
      gatewaySlug?: string;
      shippingAddress?: any;
      currency?: string;
      clientReferenceId?: string;
      deliveryMethodSlug?: string;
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
    const cartService = await import('../services/cart.service.js');
    const { ensureSaleorCustomer, attachCustomerToCheckout } = await import('../services/saleor-user.service.js');
    const { GET_CART_QUERY, CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION } = await import('../services/cart-service/queries.js');
    const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
    const { channelSlug: channel } = RequestContextStore.get();

    const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
    const PAYMENT_APP_TOKEN = process.env.SALEOR_PAYMENT_APP_TOKEN || '';
    if (!PAYMENT_APP_TOKEN) {
      throw new Error('SALEOR_PAYMENT_APP_TOKEN not configured');
    }
    const paymentExecuteGraphQL = (query: string, variables: any) =>
      saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);

    const owner: CartOwner = userId
      ? { type: 'user', id: userId }
      : { type: 'guest', id: guestId };

    // Lock cart row to prevent concurrent checkout
    const lockResult = await db.execute(sql`
      SELECT id FROM carts
      WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}
      LIMIT 1 FOR UPDATE
    `);
    if (lockResult.rows.length === 0) {
      res.status(400).json({ error: 'No active cart session found' });
      return;
    }

    const enrichedItems = await cartLocalService.getCartItemsEnriched(owner) as any[];

    if (!enrichedItems || enrichedItems.length === 0) {
      logger.warn(`[PaymentCheckout] Cart is empty for ${owner.type}:${ownerVal}`);
      res.status(400).json({ error: 'Cart is empty' });
      return;
    }

    const cartMetaResult = await db.execute(sql`
      SELECT metadata FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
    `);
    const cartMeta = (cartMetaResult.rows[0] as any)?.metadata || {};

    // ═══ Dedupe: same cart already has a recent unpaid order? ═══
    // Fingerprint the cart lines so a double-click / back+re-submit on the
    // same cart cannot create a second order, a second Saleor checkout, or a
    // second ZarinPal intent. Authenticated orders are scoped by user_id;
    // guest orders carry no owner column (user_id IS NULL), so fingerprint +
    // unpaid + recency is the pragmatic scope for guests.
    const fingerprint = enrichedItems
      .map((it) => `${it.variantId}:${it.quantity || 1}`)
      .sort()
      .join('|');

    const ownerScope = userId ? sql`AND user_id = ${userId}::uuid` : sql``;
    const dupOrderResult = await db.execute(sql`
      SELECT id, order_number, client_reference_id, total_amount, currency
      FROM orders
      WHERE payment_status = 'unpaid'
        AND metadata->>'cart_fingerprint' = ${fingerprint}
        AND created_at > now() - interval '30 minutes'
        ${ownerScope}
      ORDER BY created_at DESC
      LIMIT 1
    `);

    if (dupOrderResult.rows.length > 0) {
      const existingOrder = dupOrderResult.rows[0]!;
      logger.warn(
        `[PaymentCheckout] DUPLICATE CHECKOUT: reusing order ${existingOrder.id} (fingerprint ${fingerprint}) for ${owner.type}:${ownerVal}`
      );
      const existingResult = await paymentService.initiatePayment(
        String(existingOrder.id),
        gatewaySlug,
        currency || String(existingOrder.currency || '')
      );
      res.json({
        success: true,
        data: {
          orderId: String(existingOrder.id),
          orderNumber: String(existingOrder.order_number),
          transactionId: existingResult.transactionId,
          redirectUrl: existingResult.redirectUrl,
          status: existingResult.status,
          saleorTotal: Number(existingOrder.total_amount),
          saleorCurrency: String(existingOrder.currency),
        }
      });
      return;
    }

    // ═══ Saleor-First: create the authoritative checkout BEFORE payment ═══
    // Saleor is the single source of truth for money — we never compute totals
    // locally. checkoutCreate → set email/customer/address/delivery → read
    // checkout.totalPrice.gross → that exact amount goes to the gateway.
    const lines = enrichedItems.map((item: any) => ({
      variantId: item.variantId,
      quantity: item.quantity || 1,
    }));

    // Create the Saleor checkout — this is where Saleor reserves stock when the
    // reservation durations are enabled (Site settings). If stock is
    // insufficient, stop here with a clear message BEFORE the user is sent to
    // the gateway, so no money is taken for an impossible order.
    let checkoutResult;
    try {
      checkoutResult = await cartService.createCheckoutWithLines(lines, channel, userId);
    } catch (checkoutErr: any) {
      const msg = String(checkoutErr?.message || '');
      if (/insufficient|INSUFFICIENT_STOCK|not enough stock/i.test(msg)) {
        logger.warn(`[PaymentCheckout] Stock check failed for ${owner.type}:${ownerVal}: ${msg}`);
        res.status(409).json({ error: 'One or more items are out of stock. Please review your cart.' });
        return;
      }
      throw checkoutErr;
    }
    const checkoutId = checkoutResult.checkoutId;
    logger.info(`[PaymentCheckout] Created Saleor checkout ${checkoutId} for ${owner.type}:${ownerVal}`);

    // Customer + email
    let saleorEmail = typeof cartMeta.email === 'string' ? cartMeta.email : '';
    if (userId) {
      const saleorUser = await ensureSaleorCustomer(userId);
      if (saleorUser) {
        saleorEmail = saleorUser.email;
        await attachCustomerToCheckout(checkoutId, saleorEmail);
      }
    }
    if (saleorEmail) {
      try {
        await cartService.updateCartEmail(checkoutId, saleorEmail);
      } catch (e: any) {
        logger.error(`[PaymentCheckout] Failed to set checkout email: ${e.message}`);
      }
    }

    // Shipping address — frontend-sent wins, falls back to cart metadata
    const addr = shippingAddress && Object.keys(shippingAddress).length ? shippingAddress : cartMeta.shippingAddress;
    if (addr?.firstName) {
      const rawPostal = (addr.postalCode || '').replace(/\D/g, '');
      const saleorAddress = {
        firstName: addr.firstName,
        lastName: addr.lastName || '',
        streetAddress1: addr.streetAddress1 || '',
        streetAddress2: '',
        city: addr.city || 'Tehran',
        postalCode: rawPostal.length >= 10 ? rawPostal.slice(0, 10) : rawPostal.padEnd(10, '0'),
        country: 'IR',
        countryArea: '',
        phone: addr.phone || '',
      };
      try {
        await cartService.updateCartAddresses(checkoutId, saleorAddress);
      } catch (addrErr: any) {
        logger.error(`[PaymentCheckout] Failed to set checkout address: ${addrErr.message}`);
      }
    }

    // Read the checkout (Saleor's real shipping methods + totals)
    let checkoutRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
    let checkout = checkoutRes.data?.checkout;
    if (!checkout) throw new Error('Failed to fetch Saleor checkout');

    // Delivery method — fuzzy match against Saleor's real methods
    const availableMethods = checkout.availableShippingMethods || [];
    const deliverySlug = (deliveryMethodSlug || cartMeta.deliveryMethod?.id || 'LOCAL_COURIER').toUpperCase();
    if (availableMethods.length > 0) {
      const SLUG_KEYWORDS: Record<string, string[]> = {
        LOCAL_COURIER: ['local', 'courier', 'express', 'پیک'],
        NATIONAL_FREIGHT: ['national', 'freight', 'standard', 'postal', 'پست', 'باربری'],
        IN_PERSON: ['in-person', 'pickup', 'store', 'walk', 'حضوری'],
      };
      const keywords = SLUG_KEYWORDS[deliverySlug] ?? [];
      const selectedMethod =
        availableMethods.find((m: any) =>
          keywords.some((kw) => m.name.toLowerCase().includes(kw))
        ) ?? availableMethods[0];
      await paymentExecuteGraphQL(CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION, {
        checkoutId,
        deliveryMethodId: selectedMethod.id,
      });
      // Re-fetch so the total includes shipping
      checkoutRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
      checkout = checkoutRes.data?.checkout;
    }

    // ═══ Authoritative money from Saleor (amount) ═══
    const saleorTotal = Number(checkout.totalPrice?.gross?.amount || 0);
    // Currency always comes from the Saleor checkout (channel currency).
    // The client-sent currency is honoured only when provided — never defaulted.
    const saleorCurrency = currency || checkout.totalPrice?.gross?.currency;
    const saleorSubtotal = Number(checkout.subtotalPrice?.gross?.amount || 0);
    const saleorShipping = Number(checkout.shippingPrice?.gross?.amount || 0);

    if (saleorTotal <= 0) {
      res.status(400).json({ error: 'Cart total must be greater than zero' });
      return;
    }

    const timestamp = Date.now().toString(36).toUpperCase();
    const random = randomUUID().replace(/-/g, '').substring(0, 8).toUpperCase();
    const orderNumber = `ORD-${timestamp}-${random}`;

    // Idempotency check: if clientReferenceId provided and order exists, return it
    if (clientReferenceId) {
      const existingOrder = await db.execute(sql`
        SELECT id, order_number FROM orders
        WHERE client_reference_id = ${clientReferenceId}
        LIMIT 1
      `);
      if (existingOrder.rows.length > 0) {
        logger.warn(`[PaymentCheckout] IDEMPOTENT: clientReferenceId=${clientReferenceId} already exists, returning existing order`);
        const existingId = String(existingOrder.rows[0]!.id);
        const existingResult = await paymentService.initiatePayment(existingId, gatewaySlug, saleorCurrency);
        res.json({
          success: true,
          data: {
            orderId: existingId,
            orderNumber: String(existingOrder.rows[0]!.order_number),
            transactionId: existingResult.transactionId,
            redirectUrl: existingResult.redirectUrl,
            status: existingResult.status,
            saleorTotal,
            saleorCurrency,
          }
        });
        return;
      }
    }

    // Local order is a mirror/ledger; the money is Saleor's (Saleor owns tax).
    const orderResult = await db.execute(sql`
      INSERT INTO orders (user_id, order_number, client_reference_id, currency, subtotal, tax_amount, shipping_cost, total_amount, saleor_checkout_id, notes, shipping_address_id)
      VALUES (
        ${userId || null}::uuid,
        ${orderNumber},
        ${clientReferenceId || null},
        ${saleorCurrency},
        ${saleorSubtotal.toString()},
        '0',
        ${saleorShipping.toString()},
        ${saleorTotal.toString()},
        ${checkoutId},
        ${JSON.stringify({ ...(shippingAddress || {}), email: cartMeta.email || '', deliveryMethodSlug: deliveryMethodSlug || 'LOCAL_COURIER', customMetadata: req.body.customMetadata || {} })},
        NULL
      )
      RETURNING id, order_number
    `);

    const orderId = String(orderResult.rows[0]!.id);

    // Record the cart fingerprint on the new order so the Guard 1 dedupe above
    // can find it on subsequent submissions of the same cart. orders.metadata
    // is unused for this order today, so it is the semantically correct place
    // (the callback reads `notes`, which stays untouched).
    await db.execute(sql`
      UPDATE orders
      SET metadata = jsonb_set(metadata, '{cart_fingerprint}', ${JSON.stringify(fingerprint)}::jsonb)
      WHERE id = ${orderId}::uuid
    `);

    // Order items mirror the Saleor lines (zip by index — same order as lines)
    const orderItems = (checkout.lines || []).map((line: any, i: number) => {
      const qty = line.quantity || enrichedItems[i]?.quantity || 1;
      const lineTotal = Number(line.totalPrice?.gross?.amount || 0);
      const unitPrice = qty > 0 ? lineTotal / qty : 0;
      return {
        variantId: enrichedItems[i]?.variantId ?? null,
        productName: line.variant?.name || enrichedItems[i]?.product?.name || '',
        quantity: qty,
        unitPrice,
      };
    });

    await db.transaction(async (tx) => {
      for (const item of orderItems) {
        await tx.execute(sql`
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
        await tx.execute(sql`
          INSERT INTO order_status_history (order_id, status, changed_by, comment)
          VALUES (${orderId}::uuid, 'pending', ${userId}::uuid, 'Order created (Saleor checkout)')
        `);
      } else {
        await tx.execute(sql`
          INSERT INTO order_status_history (order_id, status, comment)
          VALUES (${orderId}::uuid, 'pending', 'Order created (guest, Saleor checkout)')
        `);
      }
    });

    const result = await paymentService.initiatePayment(orderId, gatewaySlug, saleorCurrency).catch(async (payErr) => {
      // Payment initiation failed → roll back the local order AND delete the
      // Saleor checkout so no orphan checkout is left behind.
      logger.error(`[PaymentCheckout] Payment initiation failed, rolling back order ${orderId}: ${payErr.message}`);
      await db.transaction(async (tx) => {
        await tx.execute(sql`DELETE FROM order_status_history WHERE order_id = ${orderId}::uuid`);
        await tx.execute(sql`DELETE FROM order_items WHERE order_id = ${orderId}::uuid`);
        await tx.execute(sql`DELETE FROM orders WHERE id = ${orderId}::uuid`);
      });
      try {
        await paymentExecuteGraphQL(
          `mutation($id: ID!){ checkoutDelete(id: $id){ errors { message } } }`,
          { id: checkoutId },
        );
      } catch (delErr: any) {
        logger.warn(`[PaymentCheckout] Could not delete Saleor checkout ${checkoutId}: ${delErr.message}`);
      }
      throw payErr;
    });

    res.json({
      success: true,
      data: {
        orderId,
        orderNumber,
        transactionId: result.transactionId,
        redirectUrl: result.redirectUrl,
        status: result.status,
        saleorTotal,
        saleorCurrency,
      }
    });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in checkout+pay:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
});

/**
 * GET /payments/callback/:gatewaySlug — Gateway browser redirect after payment
 * ZarinPal redirects user here with ?Authority=xxx&Status=OK (GET).
 */
router.get('/callback/:gatewaySlug', paymentCallbackRateLimit.middleware(), async (req: Request, res: Response) => {
  try {
    const gatewaySlug = String(req.params.gatewaySlug);
    const txId = String(req.query.txId || '');
    const callbackData = req.query as Record<string, string>;

    if (!txId) {
      res.redirect(`${FRONTEND_URL}/en/payment/failed?reason=missing_tx_id`);
      return;
    }

    const result = await paymentService.handleCallback(gatewaySlug, txId, callbackData);

    if (result.status === 'success') {
      const { db } = await import('../config/drizzle.js');
      const { sql } = await import('drizzle-orm');

      // Resolve gateway display name from DB for accurate Saleor ledger labelling.
      // Falls back to the URL slug if the transaction row is not yet readable.
      const gatewayNameResult = await db.execute(sql`
        SELECT g.name FROM payment_transactions t
        JOIN payment_gateways g ON t.gateway_id = g.id
        WHERE t.id = ${txId}::uuid
        LIMIT 1
      `);
      const gatewayDisplayName = String(
        (gatewayNameResult.rows[0] as any)?.name || gatewaySlug
      );

      const orderResult = await db.execute(sql`
        SELECT o.id, o.user_id, o.saleor_order_id, o.saleor_checkout_id, o.total_amount, o.currency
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
        // Claim this order immediately to prevent duplicate checkout creation
        const claimed = await db.execute(sql`
          UPDATE orders SET saleor_order_id = 'pending'
          WHERE id = ${order.id}::uuid AND (saleor_order_id IS NULL OR saleor_order_id = '')
          RETURNING id
        `);
        if ((claimed.rows as any[]).length === 0) {
          logger.warn(`[PaymentCallback] Order ${order.id} already claimed by another process — skipping`);
        } else {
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
              const { RequestContextStore } = await import('../core/request-context.js');
              const { channelSlug: callbackChannel } = RequestContextStore.get();
              // Saleor-First: reuse the pre-payment checkout when it exists;
              // otherwise fall back to creating one (legacy/guest orders without one).
              const saleorResult = order.saleor_checkout_id
                ? { checkoutId: String(order.saleor_checkout_id) }
                : await cartService.createCheckoutWithLines(lines, callbackChannel, userId);
              let orderCreated = false;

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

              let saleorEmail = `guest@${DOMAIN}`;
              if (userId) {
                const saleorUser = await ensureSaleorCustomer(userId);
                if (saleorUser) {
                  saleorEmail = saleorUser.email;
                  await attachCustomerToCheckout(saleorResult.checkoutId, saleorEmail);
                }
              } else {
                if (orderData.email) {
                  saleorEmail = orderData.email;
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

              // DON'T store checkoutId here — wait for checkoutComplete to get the real Order ID

              try {
                const { TRANSACTION_CREATE_MUTATION, CHECKOUT_COMPLETE_MUTATION } = await import('../services/cart-service/queries.js');

                const PAYMENT_APP_TOKEN = process.env.SALEOR_PAYMENT_APP_TOKEN || '';
                if (!PAYMENT_APP_TOKEN) {
                  logger.warn('[PaymentCallback] SALEOR_PAYMENT_APP_TOKEN not set, skipping Saleor order creation');
                } else {
                  const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
                  const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
                  const paymentExecuteGraphQL = (query: string, variables: any) =>
                    saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);

                  const checkoutQuery = await paymentExecuteGraphQL(`
                  query GetCheckoutInfo($id: ID!) {
                    checkout(id: $id) {
                      totalPrice { gross { amount currency } }
                      availableShippingMethods { id name }
                    }
                  }
                `, { id: saleorResult.checkoutId });

                  // Report the amount actually charged at the gateway (integer
                  // Rials) so Saleor's transaction record matches payment.
                  const rawTotal = Number(order.total_amount) || checkoutQuery.data?.checkout?.totalPrice?.gross?.amount || 0;
                  const saleorTotal = Math.round(rawTotal);
                  const saleorCurrency =
                    checkoutQuery.data?.checkout?.totalPrice?.gross?.currency || order.currency;
                  logger.info(`[PaymentCallback] Saleor checkout total: ${saleorTotal} ${saleorCurrency}`);

                  // ── Delivery method synchronization ──────────────────────────────────────
                  // Saleor's checkout state machine requires a valid delivery method before
                  // checkoutComplete for any product with is_shipping_required=True.
                  // We fetch available methods, fuzzy-match against the stored
                  // deliveryMethodSlug, and call checkoutDeliveryMethodUpdate first.
                  const availableShippingMethods: Array<{ id: string; name: string }> =
                    checkoutQuery.data?.checkout?.availableShippingMethods || [];

                  if (availableShippingMethods.length > 0) {
                    const deliverySlug = (orderData.deliveryMethodSlug || 'LOCAL_COURIER').toUpperCase();
                    const SLUG_KEYWORDS: Record<string, string[]> = {
                      LOCAL_COURIER: ['local', 'courier', 'express', 'پیک'],
                      NATIONAL_FREIGHT: ['national', 'freight', 'standard', 'postal', 'پست', 'باربری'],
                      IN_PERSON: ['in-person', 'pickup', 'store', 'walk', 'حضوری'],
                    };
                    const keywords = SLUG_KEYWORDS[deliverySlug] ?? [];
                    const selectedMethod =
                      availableShippingMethods.find(m =>
                        keywords.some(kw => m.name.toLowerCase().includes(kw))
                      ) ?? availableShippingMethods[0]!;

                    try {
                      const { CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION } =
                        await import('../services/cart-service/queries.js');
                      const dmResult = await paymentExecuteGraphQL(
                        CHECKOUT_DELIVERY_METHOD_UPDATE_MUTATION,
                        { checkoutId: saleorResult.checkoutId, deliveryMethodId: selectedMethod.id },
                      );
                      const dmErrors = dmResult.data?.checkoutDeliveryMethodUpdate?.errors;
                      if (dmErrors?.length) {
                        logger.warn(`[PaymentCallback] checkoutDeliveryMethodUpdate errors: ${JSON.stringify(dmErrors)}`);
                      } else {
                        logger.info(`[PaymentCallback] Delivery method set: "${selectedMethod.name}" (${selectedMethod.id})`);
                      }
                    } catch (dmErr: any) {
                      logger.warn(`[PaymentCallback] Delivery method update non-critical error: ${dmErr.message}`);
                    }
                  } else {
                    logger.info(`[PaymentCallback] No shipping methods available — checkout may be digital-only`);
                  }

                  const txResult: any = await paymentExecuteGraphQL(TRANSACTION_CREATE_MUTATION, {
                    id: saleorResult.checkoutId,
                    transaction: {
                      name: gatewayDisplayName,
                      message: `Payment completed via ${gatewayDisplayName}.`,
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

                    // Retry checkoutComplete up to 3 times
                    let completeResult: any = null;
                    for (let attempt = 0; attempt < 3; attempt++) {
                      completeResult = await paymentExecuteGraphQL(CHECKOUT_COMPLETE_MUTATION, {
                        checkoutId: saleorResult.checkoutId,
                      });
                      const saleorOrder = completeResult.data?.checkoutComplete?.order;
                      if (saleorOrder) {
                        orderCreated = true;
                        // Store the REAL Saleor Order ID (not checkout ID) and clear the
                        // pre-payment checkout id so the order is the final reference.
                        await db.execute(sql`
                        UPDATE orders SET saleor_order_id = ${saleorOrder.id}, saleor_checkout_id = NULL
                        WHERE id = ${order.id}::uuid
                      `);
                        logger.info(`[PaymentCallback] Saleor order #${saleorOrder.number} created for order ${order.id} (attempt ${attempt + 1})`);

                        // Inject custom delivery metadata (tracking code, logistics, etc) to Saleor source of truth
                        if (orderData.customMetadata && Object.keys(orderData.customMetadata).length > 0) {
                          try {
                            const pubMeta = [];
                            const privMeta = [];
                            for (const [k, v] of Object.entries(orderData.customMetadata)) {
                              if (k.startsWith('secret_')) privMeta.push({ key: k, value: String(v) });
                              else pubMeta.push({ key: k, value: String(v) });
                            }

                            if (pubMeta.length > 0) {
                              await paymentExecuteGraphQL(
                                `mutation UpdateMeta($id: ID!, $input: [MetadataInput!]!) { updateMetadata(id: $id, input: $input) { metadataErrors { message } } }`,
                                { id: saleorOrder.id, input: pubMeta }
                              );
                            }
                            if (privMeta.length > 0) {
                              await paymentExecuteGraphQL(
                                `mutation UpdatePrivMeta($id: ID!, $input: [MetadataInput!]!) { updatePrivateMetadata(id: $id, input: $input) { metadataErrors { message } } }`,
                                { id: saleorOrder.id, input: privMeta }
                              );
                            }
                            logger.info(`[PaymentCallback] Custom metadata injected to Saleor Order ${saleorOrder.id}`);
                          } catch (metaErr: any) {
                            logger.warn(`[PaymentCallback] Failed to set order metadata: ${metaErr.message}`);
                          }
                        }

                        // Remove the just-paid lines from the local cart so they can't be
                        // re-ordered (multi-tab safety). Items added in another tab during
                        // payment are kept. Authenticated users only — guest carts are
                        // cookie-scoped and ephemeral.
                        if (order.user_id) {
                          try {
                            const paidResult = await db.execute(sql`
                            SELECT variant_id FROM order_items WHERE order_id = ${order.id}::uuid
                          `);
                            const paidVariantIds = (paidResult.rows as any[])
                              .map((r) => String(r.variant_id))
                              .filter(Boolean);
                            if (paidVariantIds.length > 0) {
                              const cartLocalService = await import('../services/cartLocal.service.js');
                              await cartLocalService.removeCartVariantIds(
                                { type: 'user', id: String(order.user_id) },
                                paidVariantIds,
                              );
                            }
                          } catch (cartErr: any) {
                            logger.warn(`[PaymentCallback] Failed to clear paid items from cart: ${cartErr.message}`);
                          }
                        }
                        break;
                      }
                      const errs = completeResult.data?.checkoutComplete?.errors;
                      logger.warn(`[PaymentCallback] checkoutComplete attempt ${attempt + 1} failed: ${JSON.stringify(errs)}`);
                      if (attempt < 2) await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
                    }
                  } else {
                    const txErrs = txResult.data?.transactionCreate?.errors;
                    logger.warn(`[PaymentCallback] transactionCreate failed: ${JSON.stringify(txErrs)}`);
                  }
                }
              } catch (txErr: any) {
                logger.error(`[PaymentCallback] Saleor transaction flow failed (non-critical): ${txErr.message}`);
              }

              // ═══ Fallback: payment taken but Saleor order finalization failed ═══
              // Never rollback — keep history. Mark PAID_BUT_SALEOR_FAILED and, for
              // authenticated users, auto-credit the wallet so the money is not lost.
              if (!orderCreated) {
                logger.error(`[PaymentCallback] PAYMENT TAKEN BUT SALEOR ORDER FAILED — order ${order.id}, tx ${txId}`);
                await db.execute(sql`
                UPDATE payment_transactions SET status = 'paid_but_saleor_failed'
                WHERE id = ${txId}::uuid
              `);
                await db.execute(sql`
                UPDATE orders SET payment_status = 'paid_but_saleor_failed'
                WHERE id = ${order.id}::uuid
              `);
                if (userId) {
                  try {
                    const { WalletService } = await import('../modules/wallet/wallet.service.js');
                    await new WalletService().credit(String(userId), {
                      amount: Number(order.total_amount),
                      category: 'refund',
                      description: 'Payment succeeded but order finalization failed',
                      referenceId: order.id,
                    });
                    logger.info(`[PaymentCallback] Credited ${order.total_amount} to wallet for user ${userId}`);
                  } catch (wErr: any) {
                    logger.error(`[PaymentCallback] Wallet credit failed: ${wErr.message}`);
                  }
                }
                res.redirect(`${FRONTEND_URL}/en/payment/failed?reason=paid_but_saleor_failed&txId=${txId}`);
                return;
              }

              logger.info(`[PaymentCallback] Saleor checkout ${saleorResult.checkoutId} linked to order ${order.id}`);
            } catch (saleorErr: any) {
              logger.error(`[PaymentCallback] Failed to create Saleor checkout: ${saleorErr.message}`);
            }
          }
        } // end claimed else
      }

      res.redirect(`${FRONTEND_URL}/en/order-success?txId=${txId}`);
    } else {
      res.redirect(`${FRONTEND_URL}/en/payment/failed?txId=${txId}`);
    }
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback:', error);
    res.redirect(`${FRONTEND_URL}/en/payment/failed?reason=verification_error`);
  }
});

/**
 * POST /payments/callback/:gatewaySlug — Gateway callback (server-side verification)
 */
router.post('/callback/:gatewaySlug', paymentCallbackRateLimit.middleware(), async (req: Request, res: Response) => {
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
});

/**
 * POST /payments/webhook/:gatewaySlug — Webhook from gateway
 */
router.post('/webhook/:gatewaySlug', paymentCallbackRateLimit.middleware(), async (req: Request, res: Response) => {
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
    res.status(500).json({ error: safeErrorMessage(error) });
  }
});

export default router;
