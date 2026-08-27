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
    const { gatewaySlug, shippingAddress, clientReferenceId } = req.body as {
      gatewaySlug?: string;
      shippingAddress?: any;
      clientReferenceId?: string;
      locale?: string;
    };
    // Storefront locale the user is browsing — persisted on the transaction so
    // gateway callback redirects land on the same-language page.
    const locale = req.body?.locale === 'en' ? 'en' : 'fa';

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
    const { ensureSaleorCustomer } = await import('../services/saleor-user.service.js');
    const { GET_CART_QUERY } = await import('../services/cart-service/queries.js');
    const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
    const { channelSlug: channel } = RequestContextStore.get();

    const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
    const { getSecret } = await import('../services/secret-store.service.js');
    const PAYMENT_APP_TOKEN = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
    if (!PAYMENT_APP_TOKEN) {
      throw new Error('SALEOR_ADMIN_AUTH_TOKEN not configured — set it via Admin Panel → Settings → Environment');
    }
    const paymentExecuteGraphQL = (query: string, variables: any) =>
      saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);

    const owner: CartOwner = userId
      ? { type: 'user', id: userId }
      : { type: 'guest', id: guestId };

    // Enforce OTP (Phone verification) on server-side for authenticated users
    if (userId) {
      const userRes = await db.execute(sql`SELECT is_verified FROM users WHERE id = ${userId}::uuid LIMIT 1`);
      if (userRes.rows.length === 0 || !userRes.rows[0]!.is_verified) {
        res.status(403).json({ error: 'Phone number verification (OTP) is required before checkout' });
        return;
      }
    }


    const checkoutFlow = await db.transaction(async (tx) => {
      // Lock cart row to prevent concurrent checkout (inside tx to hold lock)
      const lockResult = await tx.execute(sql`
        SELECT id FROM carts
        WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}
        LIMIT 1 FOR UPDATE
      `);
      if (lockResult.rows.length === 0) {
        return { error: 'No active cart session found', status: 400 };
      }

      const enrichedItems = await cartLocalService.getCartItemsEnriched(owner) as any[];

      if (!enrichedItems || enrichedItems.length === 0) {
        logger.warn(`[PaymentCheckout] Cart is empty for ${owner.type}:${ownerVal}`);
        return { error: 'Cart is empty', status: 400 };
      }

      const cartMetaResult = await tx.execute(sql`
        SELECT metadata FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
      `);
      const cartMeta = (cartMetaResult.rows[0] as any)?.metadata || {};

      // ═══ Dedupe ═══
      const fingerprint = enrichedItems
        .map((it) => `${it.variantId}:${it.quantity || 1}`)
        .sort()
        .join('|');

      const ownerScope = userId ? sql`AND user_id = ${userId}::uuid` : sql``;
      const dupOrderResult = await tx.execute(sql`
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
          `[PaymentCheckout] DUPLICATE CHECKOUT: reusing order ${existingOrder.id} (fingerprint ${fingerprint})`
        );
        const existingId = String(existingOrder.id);
        const existingResult = await paymentService.initiatePayment(
          existingId,
          gatewaySlug,
          String(existingOrder.currency || ''),
          locale
        );
        return {
          success: true,
          data: {
            orderId: existingId,
            orderNumber: String(existingOrder.order_number),
            transactionId: existingResult.transactionId,
            redirectUrl: existingResult.redirectUrl,
            status: existingResult.status,
            saleorTotal: Number(existingOrder.total_amount),
            saleorCurrency: String(existingOrder.currency),
            cartId: lockResult.rows[0]!.id
          }
        };
      }

      // Idempotency check with clientReferenceId
      if (clientReferenceId) {
        const existingOrder = await tx.execute(sql`
          SELECT id, order_number, currency FROM orders
          WHERE client_reference_id = ${clientReferenceId}
            AND payment_status IN ('unpaid', 'paid_but_saleor_failed')
            AND created_at > now() - interval '30 minutes'
          LIMIT 1
        `);
        if (existingOrder.rows.length > 0) {
          logger.warn(`[PaymentCheckout] IDEMPOTENT: clientReferenceId=${clientReferenceId} already exists`);
          const existingId = String(existingOrder.rows[0]!.id);
          const existingCurrency = String(existingOrder.rows[0]!.currency);
          const existingResult = await paymentService.initiatePayment(existingId, gatewaySlug, existingCurrency, locale);
          return {
            success: true,
            data: {
              orderId: existingId,
              orderNumber: String(existingOrder.rows[0]!.order_number),
              transactionId: existingResult.transactionId,
              redirectUrl: existingResult.redirectUrl,
              status: existingResult.status,
              saleorTotal: 0, saleorCurrency: existingCurrency,
              cartId: lockResult.rows[0]!.id
            }
          };
        }
      }

      // Synchronous User Synchronization (Architecture Phase)
      // Ensure the user is fully synced to Saleor before proceeding to actual payment.
      // We resolve saleorUser here once and reuse it below — never call ensureSaleorCustomer twice.
      let resolvedSaleorUser: { saleorUserId: string; email: string } | null = null;
      if (userId) {
        let userSyncRes = await db.execute(sql`SELECT saleor_id FROM users WHERE id = ${userId}::uuid LIMIT 1`);
        if (!userSyncRes.rows[0]?.saleor_id) {
          const { ensureSaleorCustomer } = await import('../services/saleor-user.service.js');
          try {
            resolvedSaleorUser = await ensureSaleorCustomer(userId);
            if (resolvedSaleorUser?.saleorUserId) {
              await tx.execute(sql`
                UPDATE users SET saleor_id = ${resolvedSaleorUser.saleorUserId} WHERE id = ${userId}::uuid
              `);
            } else {
              throw new Error('Customer sync returned empty id');
            }
          } catch (e: any) {
            logger.error(`[PaymentCheckout] Immediate user sync failed: ${e.message}`);
            return { error: 'Failed to synchronize user profile. Please try again.', status: 500 };
          }
        }
      }

      // ═══ Saleor-First ═══
      const lines = enrichedItems.map((item: any) => ({
        variantId: item.variantId,
        quantity: item.quantity || 1,
      }));

      // Fingerprint for Saleor checkout staleness — stored alongside checkoutId in metadata
      const fingerprintFor = (ls: any[]) => ls.map((l: any) => `${l.variantId}:${l.quantity || 1}`).sort().join('|');
      const currentFingerprint = fingerprintFor(lines as any[]);
      let checkoutResult: any = { checkoutId: cartMeta.saleorCheckoutId };

      if (!checkoutResult.checkoutId) {
        try {
          checkoutResult = await cartService.createCheckoutWithLines(lines, channel, userId);
          // Persist checkoutId + fingerprint together (guard against corrupt jsonb array)
          await tx.execute(sql`UPDATE carts SET metadata = CASE WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb ELSE COALESCE(metadata, '{}'::jsonb) END || ${JSON.stringify(JSON.stringify({ saleorCheckoutId: checkoutResult.checkoutId, saleorCheckoutFingerprint: currentFingerprint }))}::jsonb WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}`);
        } catch (checkoutErr: any) {
          const msg = String(checkoutErr?.message || '');
          if (/insufficient|INSUFFICIENT_STOCK|not enough stock/i.test(msg)) {
            logger.warn(`[PaymentCheckout] Stock mismatch during checkout creation. Correcting cart.`);
            return { error: 'موجودی یا قیمت یک یا چند کالا تغییر کرده است. سبد دوباره همگام شد. لطفا صفحه را رفرش کنید.', status: 409 };
          }
          throw checkoutErr;
        }
      } else {
        // Enterprise: fingerprint check before touching Saleor.
        // Stale checkout = 20% voucher applied to old (e.g. 21M) subtotal instead of current (5.4M).
        const storedFingerprint = (cartMeta as any)?.saleorCheckoutFingerprint as string | undefined;
        let isStale = false;
        if (storedFingerprint) {
          isStale = storedFingerprint !== currentFingerprint;
          if (isStale) logger.warn(`[PaymentCheckout] Fingerprint mismatch: stored=${storedFingerprint} vs current=${currentFingerprint}, checkout ${checkoutResult.checkoutId} stale`);
        } else {
          try {
            const existingRes: any = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutResult.checkoutId });
            const saleorLines: any[] = existingRes?.data?.checkout?.lines || [];
            isStale = saleorLines.length !== lines.length || saleorLines.some((sl: any, idx: number) => {
              const exp: any = (lines as any[])[idx];
              const saleorVid = String(sl.variant?.id || '');
              return (!saleorVid.endsWith(exp.variantId) && saleorVid !== exp.variantId) || sl.quantity !== exp.quantity;
            });
            if (isStale) logger.warn(`[PaymentCheckout] Legacy checkout ${checkoutResult.checkoutId} stale (${saleorLines.length} vs ${lines.length} lines)`);
          } catch (e: any) {
            logger.warn(`[PaymentCheckout] Legacy fingerprint fallback non-critical: ${e.message}`);
          }
        }
        if (isStale) {
          try {
            await paymentExecuteGraphQL(`mutation DeleteCheckout($id: ID!){ checkoutDelete(id: $id){ errors{ message } } }`, { id: checkoutResult.checkoutId }).catch(() => { });
          } catch { }
          const newRes: any = await cartService.createCheckoutWithLines(lines as any, channel, userId);
          checkoutResult.checkoutId = newRes.checkoutId;
          await tx.execute(sql`UPDATE carts SET metadata = CASE WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb ELSE COALESCE(metadata, '{}'::jsonb) END || ${JSON.stringify(JSON.stringify({ saleorCheckoutId: newRes.checkoutId, saleorCheckoutFingerprint: currentFingerprint }))}::jsonb WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}`);

          // ── CRITICAL: Re-apply voucher and capture updated discount ───────────
          // After checkout recreation the voucher must be re-applied BEFORE the
          // GET_CART_QUERY below, otherwise checkout.discount.amount stays 0 and
          // ZarinPal receives the undiscounted total.
          const voucherRow: any = (await tx.execute(sql`SELECT voucher_code FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1`)).rows[0];
          const vcode: string | null = voucherRow?.voucher_code || null;
          if (vcode) {
            try {
              const { CHECKOUT_ADD_PROMO_CODE_MUTATION: _ADD } = await import('../services/cart-service/queries.js');
              const reApplyRes: any = await paymentExecuteGraphQL(_ADD, { checkoutId: newRes.checkoutId, promoCode: vcode });
              const reApplyDiscount = Number(reApplyRes?.data?.checkoutAddPromoCode?.checkout?.discount?.amount || 0);
              logger.info(`[PaymentCheckout] Voucher '${vcode}' re-applied after stale recreation — discount: ${reApplyDiscount}`);
              // Sync the corrected discount back to local cart so GET /cart is accurate too
              if (reApplyDiscount > 0) {
                await tx.execute(sql`UPDATE carts SET voucher_discount_amount = ${reApplyDiscount.toString()} WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}`);
              }
            } catch (e: any) { logger.warn(`[PaymentCheckout] Re-apply voucher after recreate non-critical: ${e.message}`); }
          }
        }
      }

      const checkoutId = checkoutResult.checkoutId as string;

      let saleorEmail = typeof cartMeta.email === 'string' ? cartMeta.email : '';
      if (userId) {
        // Reuse resolvedSaleorUser from the sync step above (already fetched).
        // If it was already connected before this request, fetch it now (single call).
        if (!resolvedSaleorUser) {
          resolvedSaleorUser = await ensureSaleorCustomer(userId);
        }
        if (resolvedSaleorUser) {
          saleorEmail = resolvedSaleorUser.email;
          // attachCustomerToCheckout does FindUser + AttachCustomer = 2 serial GraphQL calls.
          // Replace with a single checkoutCustomerAttach using the saleorUserId we already have.
          try {
            await paymentExecuteGraphQL(`
              mutation AttachCustomer($checkoutId: ID!, $customerId: ID!) {
                checkoutCustomerAttach(id: $checkoutId, customerId: $customerId) {
                  checkout { id }
                  errors { message code }
                }
              }
            `, { checkoutId, customerId: resolvedSaleorUser.saleorUserId });
          } catch (attachErr: any) {
            logger.warn(`[PaymentCheckout] attachCustomer non-critical error: ${attachErr.message}`);
          }
        }
      }
      // ── Parallel Saleor mutations ───────────────────────────────────────────
      // Fire email update and shipping address update concurrently — they are
      // independent and don't depend on each other's results.
      const parallelMutations: Promise<any>[] = [];
      if (saleorEmail) {
        parallelMutations.push(
          paymentExecuteGraphQL(
            `mutation($id: ID!, $email: String!){ checkoutEmailUpdate(id: $id, email: $email){ errors { message } } }`,
            { id: checkoutId, email: saleorEmail },
          ).catch(() => {/* non-critical */ })
        );
      }
      if (shippingAddress) {
        const addressInput = {
          firstName: shippingAddress.firstName || 'Unknown',
          lastName: shippingAddress.lastName || 'User',
          streetAddress1: shippingAddress.streetAddress1 || 'N/A',
          city: shippingAddress.city || 'Tehran',
          postalCode: shippingAddress.postalCode || '1111111111',
          country: 'IR',
          phone: shippingAddress.phone || '',
        };
        parallelMutations.push(
          paymentExecuteGraphQL(
            `mutation($id: ID!, $address: AddressInput!){ checkoutShippingAddressUpdate(id: $id, shippingAddress: $address){ errors { message } } }`,
            { id: checkoutId, address: addressInput },
          ).catch(() => {/* non-critical */ })
        );
      }
      // Wait for email + address in parallel, then fetch checkout once
      if (parallelMutations.length > 0) await Promise.all(parallelMutations);

      // ── Authoritative checkout fetch ────────────────────────────────────────
      // GET_CART_QUERY includes discount { amount } and voucherCode — these fields
      // are the single source of truth for the voucher discount at payment time.
      // We preserve them explicitly because the delivery method mutation below
      // returns a subset of fields (no discount) and must NOT overwrite them.
      let checkoutRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
      let checkout = checkoutRes.data?.checkout;

      if (!checkout) {
        return { error: 'Failed to access Saleor checkout', status: 500 };
      }

      // Capture discount before delivery method update potentially overwrites checkout object
      let authorisedDiscount = Number(checkout.discount?.amount || 0);
      let authorisedVoucherCode: string | null = checkout.voucherCode || null;
      logger.info(`[PaymentCheckout] Checkout ${checkoutId} — discount: ${authorisedDiscount}, voucher: ${authorisedVoucherCode || 'none'}`);

      // If Saleor checkout has no voucher but cart row has one (e.g. voucher was
      // applied when checkoutId was null or stale), re-apply it now so Saleor
      // becomes the source of truth. This also fixes the shippingPrice==0
      // false-positive for free-shipping detection.
      if (!authorisedVoucherCode && !authorisedDiscount) {
        try {
          const needVoucherCheck = await tx.execute(sql`
            SELECT voucher_code FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
          `);
          const needCode = (needVoucherCheck.rows[0] as any)?.voucher_code as string | null;
          if (needCode) {
            const { CHECKOUT_ADD_PROMO_CODE_MUTATION: _ADD2 } = await import('../services/cart-service/queries.js');
            const reRes: any = await paymentExecuteGraphQL(_ADD2, { checkoutId, promoCode: needCode }, SALEOR_API_URL, PAYMENT_APP_TOKEN);
            const reErrs = reRes?.data?.checkoutAddPromoCode?.errors;
            if (!reErrs?.length) {
              const reCheckout = reRes?.data?.checkoutAddPromoCode?.checkout;
              authorisedDiscount = Number(reCheckout?.discount?.amount || 0);
              authorisedVoucherCode = reCheckout?.voucherCode || needCode;
              checkout.discount = reCheckout?.discount;
              checkout.voucherCode = reCheckout?.voucherCode;
              logger.info(`[PaymentCheckout] Voucher '${needCode}' late-applied to checkout ${checkoutId} — discount: ${authorisedDiscount}`);
            } else {
              logger.warn(`[PaymentCheckout] Late voucher apply errors for '${needCode}': ${JSON.stringify(reErrs)}`);
            }
          }
        } catch (e: any) {
          logger.warn(`[PaymentCheckout] Late voucher apply non-critical: ${e.message}`);
        }
      }

      // ── Symbolic Saleor Shipping ────────────────────────────────────────────
      // Set a Saleor delivery method so checkoutComplete succeeds for shippable
      // products. We use the first available method symbolically — actual logistics
      // cost and carrier are managed by the Node Logistics Engine (cartMeta.deliveryMethod).
      // IMPORTANT: after this mutation we merge only the fields we need (totalPrice,
      // shippingPrice, lines) and keep authorisedDiscount intact.
      if (checkout.availableShippingMethods?.length > 0) {
        const selectedMethod = checkout.availableShippingMethods[0];
        const dmRes = await paymentExecuteGraphQL(
          `mutation UpdateDelivery($checkoutId: ID!, $deliveryMethodId: ID!) {
            checkoutDeliveryMethodUpdate(id: $checkoutId, deliveryMethodId: $deliveryMethodId) {
              checkout {
                id
                lines { quantity totalPrice { gross { amount } } variant { name } }
                subtotalPrice { gross { amount } }
                totalPrice { gross { amount currency } }
                shippingPrice { gross { amount } }
                availableShippingMethods { id name }
              }
              errors { message }
            }
          }`,
          { checkoutId, deliveryMethodId: selectedMethod.id },
        );
        const dmCheckout = dmRes.data?.checkoutDeliveryMethodUpdate?.checkout;
        if (dmCheckout) {
          // Merge delivery-updated fields but PRESERVE discount/voucher from GET_CART_QUERY
          checkout = {
            ...dmCheckout,
            discount: checkout.discount,
            voucherCode: checkout.voucherCode,
          };
        }
      }

      // ═══ SINGLE SOURCE OF TRUTH: Saleor totalPrice + preserved discount ═══
      // checkout.totalPrice is the Saleor-computed gross total after all catalogue
      // promotions. Voucher discount (authorisedDiscount) was captured from
      // GET_CART_QUERY before any delivery mutation could clear it.
      const saleorTotalPrice = Number(checkout.totalPrice?.gross?.amount || 0);

      const realDeliveryMethod = cartMeta.deliveryMethod || { price: { amount: 0 }, isPostPaid: false, id: 'unknown', name: 'Unknown' };
      let actualShippingCost = realDeliveryMethod.price?.amount || 0;

      // Use authorisedDiscount (from GET_CART_QUERY, before dm mutation) as the
      // canonical voucher discount. Falls back to local cart row if Saleor had 0.
      const cartVoucherResult = await tx.execute(sql`
        SELECT voucher_code, voucher_discount_amount, voucher_discount_type
        FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
      `);
      const cartVoucherRow = cartVoucherResult.rows[0] as any;
      const localStoredDiscount = Number(cartVoucherRow?.voucher_discount_amount || 0);
      const localVoucherType: string | null = cartVoucherRow?.voucher_discount_type || null;
      // Prefer Saleor's live discount; fall back to locally stored if Saleor returned 0
      const saleorDiscountAmount = authorisedDiscount > 0 ? authorisedDiscount : localStoredDiscount;
      const appliedVoucherCode: string | null = authorisedVoucherCode || cartVoucherRow?.voucher_code || null;
      const saleorSubtotal = Number(checkout.subtotalPrice?.gross?.amount || 0);

      // Free Shipping voucher: strictly check voucher type, not just shippingPrice==0.
      // Saleor's symbolic shipping may be 0 for other reasons (e.g. zone with 0 price),
      // and VOUCHER with discount>0 must NOT zero the Node logistics cost.
      const saleorShippingPrice = Number(checkout.shippingPrice?.gross?.amount ?? -1);
      const isFreeShippingVoucher = localVoucherType === 'FREE_SHIPPING';
      if (isFreeShippingVoucher && saleorShippingPrice === 0 && actualShippingCost > 0) {
        logger.info(`[PaymentCheckout] Free shipping voucher '${appliedVoucherCode}' — zeroing shipping cost (was ${actualShippingCost})`);
        actualShippingCost = 0;
      }

      // ── Final total calculation ─────────────────────────────────────────────
      // SSOT is always decomposed: subtotal (gross, catalogue promo included)
      // - voucherDiscount + actualShippingCost (Node logistics, not Saleor's
      // symbolic shipping). This is the only path that guarantees post-paid
      // (پرداخت هنگام تحویل) and free-shipping vouchers are handled
      // consistently. The old branch that returned saleorTotalPrice directly
      // for non-voucher orders ignored actualShippingCost, which is why
      // "پست پیشتاز" 50k never appeared in the payable amount and orders
      // were stored with shipping_cost=50k but total=subtotal.
      const isPostPaid = !!realDeliveryMethod.isPostPaid;
      if (isPostPaid) {
        // Post-paid (e.g. Tipax) — shipping is not prepaid, never added to total
        if (actualShippingCost > 0) logger.info(`[PaymentCheckout] Post-paid delivery — excluding shipping ${actualShippingCost} from prepaid total`);
        actualShippingCost = 0;
      }
      // actualShippingCost already zeroed above for free-shipping voucher
      const realTotal = Math.max(0, saleorSubtotal - saleorDiscountAmount + actualShippingCost);
      logger.info(`[PaymentCheckout] Total: subtotal(${saleorSubtotal}) - discount(${saleorDiscountAmount}) + shipping(${actualShippingCost}${isPostPaid ? ' postPaid' : ''}) = ${realTotal}`);

      const saleorCurrency = checkout.totalPrice?.gross?.currency || 'IRR';

      // ── Security tolerance check ────────────────────────────────────────────
      // Saleor subtotal includes catalogue promotions; Node price may be the
      // post-catalogue-discount price. Allow 25% tolerance to accommodate both
      // pricing views (Node sees discounted price; Saleor may report undiscounted).
      // Any genuine sync error (e.g. price changed after cart was loaded) will
      // still trip this check at 25%+ divergence.
      let nodeCalculatedSubtotal = 0;
      for (const item of enrichedItems) {
        nodeCalculatedSubtotal += (item.product?.price || 0) * (item.quantity || 1);
      }

      if (nodeCalculatedSubtotal > 0 && Math.abs(saleorSubtotal - nodeCalculatedSubtotal) > nodeCalculatedSubtotal * 0.25) {
        logger.error(`[PaymentCheckout] AMOUNT MISMATCH: Saleor Subtotal (${saleorSubtotal}) vs Node Subtotal (${nodeCalculatedSubtotal}) diff >25%`);
        return { error: 'Cart total changed unexpectedly, please refresh', status: 409 };
      }

      if (realTotal <= 0) {
        return { error: 'Cart total must be greater than zero', status: 400 };
      }

      const timestamp = Date.now().toString(36).toUpperCase();
      const random = randomUUID().replace(/-/g, '').substring(0, 8).toUpperCase();
      const orderNumber = `ORD-${timestamp}-${random}`;

      // 3. Store transparent metadata
      const transparentMetadata = {
        ...(shippingAddress || {}),
        email: cartMeta.email || '',
        deliveryMethodSlug: realDeliveryMethod.id,
        deliveryMethodName: realDeliveryMethod.name,
        isPostPaid: realDeliveryMethod.isPostPaid,
        baseShippingCost: actualShippingCost,
        voucherCode: appliedVoucherCode,
        discountAmount: saleorDiscountAmount,
        saleorSubtotal,
        saleorTotalPrice,
        customMetadata: req.body.customMetadata || {}
      };

      const orderResult = await tx.execute(sql`
        INSERT INTO orders (user_id, order_number, client_reference_id, currency, subtotal, tax_amount, shipping_cost, discount_amount, voucher_code, total_amount, saleor_checkout_id, notes, shipping_address_id, metadata)
        VALUES (
          ${userId || null}::uuid,
          ${orderNumber},
          ${clientReferenceId || null},
          ${saleorCurrency},
          ${saleorSubtotal.toString()},
          '0',
          ${actualShippingCost.toString()},
          ${saleorDiscountAmount.toString()},
          ${appliedVoucherCode || null},
          ${realTotal.toString()},
          ${checkoutId},
          ${JSON.stringify(transparentMetadata)},
          NULL,
          ${JSON.stringify({ cart_fingerprint: fingerprint })}::jsonb
        )
        RETURNING id, order_number
      `);

      const orderId = String(orderResult.rows[0]!.id);

      // Bulk INSERT all order items in one statement — eliminates N serial round-trips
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

      if (orderItems.length > 0) {
        const itemValues = orderItems.map((item: { variantId: string | null; productName: string; quantity: number; unitPrice: number }) =>
          sql`(${orderId}::uuid, ${item.variantId || null}, ${item.productName}, ${item.quantity}, ${item.unitPrice.toString()}, ${(item.unitPrice * item.quantity).toString()})`
        );
        await tx.execute(
          sql`INSERT INTO order_items (order_id, variant_id, product_name, quantity, unit_price, total_price) VALUES ${sql.join(itemValues, sql`, `)}`
        );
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

      return {
        success: true,
        data: {
          orderId,
          orderNumber,
          saleorTotal: realTotal,
          saleorCurrency,
          checkoutId,
          cartId: lockResult.rows[0]!.id
        }
      };
    });

    if (checkoutFlow.error) {
      res.status(checkoutFlow.status || 400).json({ error: checkoutFlow.error });
      return;
    }

    // Now OUTSIDE the transaction, we call the payment gateway API
    // This removes network I/O from the Postgres lock holding
    const { orderId, saleorCurrency, checkoutId, transactionId } = checkoutFlow.data as any;

    // Idempotency: If the previous step returned an already-initiated transaction id, just use it!
    if (transactionId) {
      res.json({ success: true, data: checkoutFlow.data });
      return;
    }

    let result;
    try {
      result = await paymentService.initiatePayment(orderId, gatewaySlug as string, saleorCurrency, locale);
    } catch (payErr: any) {
      // Fallback: Delete the saleor checkout if the gateway fails, preventing dirty state.
      try {
        await paymentExecuteGraphQL(
          `mutation($id: ID!){ checkoutDelete(id: $id){ errors { message } } }`,
          { id: checkoutId },
        );
      } catch (delErr: any) { }

      throw payErr; // trigger outer error handler
    }

    checkoutFlow.data!.transactionId = result.transactionId;
    checkoutFlow.data!.redirectUrl = result.redirectUrl;
    checkoutFlow.data!.status = result.status;

    // Securely clear the cart only after payment initiation succeeded
    if (checkoutFlow.data!.cartId) {
      await db.execute(sql`
         UPDATE carts 
         SET items = '[]'::jsonb,
             metadata = COALESCE(metadata, '{}'::jsonb) - 'saleorCheckoutId' - 'deliveryMethod' - 'shippingAddress',
             voucher_code = NULL,
             voucher_discount_amount = '0',
             voucher_discount_type = NULL
         WHERE id = ${checkoutFlow.data!.cartId}::uuid
       `);
      delete checkoutFlow.data!.cartId;
    }

    res.json({
      success: true,
      data: checkoutFlow.data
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
      res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=missing_tx_id`);
      return;
    }

    // Redirect language = locale stored on the transaction at checkout time.
    const { db: txDb } = await import('../config/drizzle.js');
    const { sql: txSql } = await import('drizzle-orm');
    const txLocaleResult = await txDb.execute(txSql`
      SELECT metadata->>'locale' AS locale FROM payment_transactions WHERE id = ${txId}::uuid LIMIT 1
    `).catch(() => ({ rows: [] as any[] }));
    const txLocale = (txLocaleResult.rows[0] as any)?.locale === 'en' ? 'en' : 'fa';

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

                const { getSecret } = await import('../services/secret-store.service.js');
                const PAYMENT_APP_TOKEN = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
                if (!PAYMENT_APP_TOKEN) {
                  logger.warn('[PaymentCallback] SALEOR_ADMIN_AUTH_TOKEN not set — configure it via Admin Panel → Settings → Environment');
                } else {
                  const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
                  const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
                  const paymentExecuteGraphQL = (query: string, variables: any) =>
                    saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);

                  // ── Re-apply voucher if order was created with one ───────────────
                  // When saleor_checkout_id was null (guest or legacy flow) the fresh
                  // checkout has no promo; the authoritative code lives in order.notes
                  // (transparentMetadata.voucherCode) and orders.voucher_code.
                  const voucherToReapply: string | null =
                    (orderData.voucherCode as string) ||
                    (orderData.voucher_code as string) ||
                    (order as any)?.voucher_code ||
                    null;
                  if (voucherToReapply) {
                    try {
                      const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../services/cart-service/queries.js');
                      const voucherRes: any = await saleorGraphQLWithRetry(
                        CHECKOUT_ADD_PROMO_CODE_MUTATION,
                        { checkoutId: saleorResult.checkoutId, promoCode: voucherToReapply },
                        SALEOR_API_URL,
                        PAYMENT_APP_TOKEN,
                      );
                      const vErrors = voucherRes?.data?.checkoutAddPromoCode?.errors;
                      if (vErrors?.length) {
                        logger.warn(`[PaymentCallback] checkoutAddPromoCode voucher '${voucherToReapply}' errors: ${JSON.stringify(vErrors)}`);
                      } else {
                        const vDisc = voucherRes?.data?.checkoutAddPromoCode?.checkout?.discount?.amount ?? '0';
                        logger.info(`[PaymentCallback] Voucher '${voucherToReapply}' re-applied to checkout ${saleorResult.checkoutId} — discount: ${vDisc}`);
                      }
                    } catch (vErr: any) {
                      logger.warn(`[PaymentCallback] Voucher re-apply non-critical: ${vErr.message}`);
                    }
                  }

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

                  // === Point 4: Inject Logistics Metadata BEFORE checkoutComplete ===
                  const updateMetadataQuery = `
                    mutation UpdateCheckoutMetadata($id: ID!, $input: [MetadataInput!]!) {
                      updateMetadata(id: $id, input: $input) {
                        errors { message }
                      }
                    }
                  `;
                  try {
                    const metadataInput = [
                      { key: "LogisticsEngineProvider", value: String(orderData.deliveryMethodName || 'LOCAL_COURIER') },
                      { key: "ShippingCost", value: String(orderData.baseShippingCost || 0) },
                      { key: "IsPostPaid", value: String(orderData.isPostPaid ? "true" : "false") }
                    ];

                    await paymentExecuteGraphQL(updateMetadataQuery, {
                      id: saleorResult.checkoutId,
                      input: metadataInput
                    });
                    logger.info(`[PaymentCallback] Injected Node Logistics metadata into Saleor checkout ${saleorResult.checkoutId}`);
                  } catch (metaErr: any) {
                    logger.warn(`[PaymentCallback] Failed to inject metadata: ${metaErr.message}`);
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
                    // transactionCreate returned no transaction — could be a permission
                    // error (HANDLE_PAYMENTS required), a schema mismatch, or a null
                    // data response. Log the full raw result for diagnosis.
                    const txErrs = txResult.data?.transactionCreate?.errors;
                    const rawData = txResult.data ?? txResult.errors ?? txResult;
                    if (txErrs?.length) {
                      logger.error(`[PaymentCallback] transactionCreate errors: ${JSON.stringify(txErrs)}`);
                    } else {
                      logger.error(`[PaymentCallback] transactionCreate returned no transaction and no errors — likely a permission issue (HANDLE_PAYMENTS). Raw: ${JSON.stringify(rawData)}`);
                    }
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
                res.redirect(`${FRONTEND_URL}/${txLocale}/payment/failed?reason=paid_but_saleor_failed&txId=${txId}`);
                return;
              }

              logger.info(`[PaymentCallback] Saleor checkout ${saleorResult.checkoutId} linked to order ${order.id}`);
            } catch (saleorErr: any) {
              logger.error(`[PaymentCallback] Failed to create Saleor checkout: ${saleorErr.message}`);
            }
          }
        } // end claimed else
      }

      res.redirect(`${FRONTEND_URL}/${txLocale}/order-success?txId=${txId}`);
    } else {
      res.redirect(`${FRONTEND_URL}/${txLocale}/payment/failed?txId=${txId}`);
    }
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in callback:', error);
    res.redirect(`${FRONTEND_URL}/fa/payment/failed?reason=verification_error`);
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
