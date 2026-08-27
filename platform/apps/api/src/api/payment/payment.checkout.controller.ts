// src/api/payment/payment.checkout.controller.ts
// POST /payments/checkout — Create order + initiate payment in one shot
// Extracted verbatim from the monolithic payment.routes.ts (1157 lines).
// No behavior change — only file location changed for maintainability.

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import type { CartOwner } from '../../types/cart.types.js';
import { RequestContextStore } from '../../core/request-context.js';
import { safeErrorMessage } from './payment.constants.js';

// Result of the checkout transaction. `error`/`status` are set on failure;
// `data` (order + totals) is set on success. Extended after `initiatePayment`
// with the gateway `transactionId`, `redirectUrl` and `status`.
interface CheckoutFlowData {
  orderId: string;
  orderNumber: string;
  saleorTotal: number;
  saleorCurrency: string;
  checkoutId: string;
  cartId?: string;
  transactionId?: string;
  redirectUrl?: string;
  status?: string;
}
interface CheckoutFlowResult {
  success?: boolean;
  data?: CheckoutFlowData;
  error?: string;
  status?: number;
}

// SSOT payable total. Saleor's `totalPrice.gross.amount` already equals
// (subtotal − voucher discount + saleorShipping). We replace Saleor's symbolic
// shipping with Node's real shipping cost (zeroed for free/post-paid delivery),
// guaranteeing the amount sent to the gateway always matches the displayed cart
// total regardless of voucher late-application or shipping type.
function computePayableTotal(
  saleorTotalPrice: number,
  saleorShippingPrice: number,
  actualShippingCost: number,
): number {
  return Math.max(0, saleorTotalPrice - saleorShippingPrice + actualShippingCost);
}

export async function handleCheckout(req: Request, res: Response): Promise<void> {
  try {
    const { gatewaySlug, shippingAddress, clientReferenceId } = req.body as {
      gatewaySlug?: string;
      shippingAddress?: any;
      clientReferenceId?: string;
      locale?: string;
    };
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

    const { db } = await import('../../config/drizzle.js');
    const { sql } = await import('drizzle-orm');
    const { randomUUID } = await import('crypto');
    const cartLocalService = await import('../../services/cartLocal.service.js');
    const cartService = await import('../../services/cart.service.js');
    const { ensureSaleorCustomer } = await import('../../services/saleor-user.service.js');
    const { GET_CART_QUERY } = await import('../../services/cart-service/queries.js');
    const { saleorGraphQLWithRetry } = await import('../../services/payment/saleor-client.js');
    const { channelSlug: channel } = RequestContextStore.get();

    const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
    const { getSecret } = await import('../../services/secret-store.service.js');
    const PAYMENT_APP_TOKEN = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
    if (!PAYMENT_APP_TOKEN) {
      throw new Error('SALEOR_ADMIN_AUTH_TOKEN not configured — set it via Admin Panel → Settings → Environment');
    }
    const paymentExecuteGraphQL = (query: string, variables: any) =>
      saleorGraphQLWithRetry(query, variables, SALEOR_API_URL, PAYMENT_APP_TOKEN);

    const owner: CartOwner = userId
      ? { type: 'user', id: userId }
      : { type: 'guest', id: guestId };

    if (userId) {
      const userRes = await db.execute(sql`SELECT is_verified FROM users WHERE id = ${userId}::uuid LIMIT 1`);
      if (userRes.rows.length === 0 || !userRes.rows[0]!.is_verified) {
        res.status(403).json({ error: 'Phone number verification (OTP) is required before checkout' });
        return;
      }
    }

    const checkoutFlow: CheckoutFlowResult = await db.transaction(async (tx) => {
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

      const fingerprint = enrichedItems
        .map((it) => `${it.variantId}:${it.quantity || 1}`)
        .sort()
        .join('|');

      const ownerScope = userId ? sql`AND user_id = ${userId}::uuid` : sql``;
      const dupOrderResult = await tx.execute(sql`
        SELECT id, order_number, client_reference_id, total_amount, currency
        FROM orders
        WHERE payment_status = 'unpaid'
          AND NOT COALESCE((metadata->>'abandoned')::bool, false)
          AND metadata->>'cart_fingerprint' = ${fingerprint}
          AND created_at > now() - interval '30 minutes'
          ${ownerScope}
        ORDER BY created_at DESC
        LIMIT 1
      `);

      if (dupOrderResult.rows.length > 0) {
        const existingOrder = dupOrderResult.rows[0]!;
        logger.warn(
          `[PaymentCheckout] DUPLICATE CHECKOUT (fingerprint ${fingerprint}) — abandoning stale order ${existingOrder.id} and creating a fresh one`
        );
        // A previously-built order may carry an amount that no longer reflects the
        // current voucher/shipping state (e.g. it was created before a voucher was
        // late-applied, or before a pricing fix). Rather than reuse a stale
        // total_amount on the gateway, mark it abandoned (so it leaves the
        // duplicate-reuse query) and fall through to the fresh checkout path,
        // which recomputes the total from the live Saleor checkout.
        await tx.execute(sql`
          UPDATE orders SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"abandoned": true}'::jsonb
          WHERE id = ${String(existingOrder.id)}::uuid AND payment_status = 'unpaid'
        `);
      }

      if (clientReferenceId) {
        const existingOrder = await tx.execute(sql`
          SELECT id, order_number, currency FROM orders
          WHERE client_reference_id = ${clientReferenceId}
            AND payment_status IN ('unpaid', 'paid_but_saleor_failed')
            AND NOT COALESCE((metadata->>'abandoned')::bool, false)
            AND created_at > now() - interval '30 minutes'
          LIMIT 1
        `);
        if (existingOrder.rows.length > 0) {
          logger.warn(`[PaymentCheckout] IDEMPOTENT: clientReferenceId=${clientReferenceId} already exists — abandoning stale order and creating a fresh one`);
          // Same rationale as the fingerprint duplicate path: never reuse an order
          // whose stored total may be stale vs the current voucher/shipping state.
          await tx.execute(sql`
            UPDATE orders SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"abandoned": true}'::jsonb
            WHERE id = ${String(existingOrder.rows[0]!.id)}::uuid AND payment_status IN ('unpaid', 'paid_but_saleor_failed')
          `);
        }
      }

      let resolvedSaleorUser: { saleorUserId: string; email: string } | null = null;
      if (userId) {
        let userSyncRes = await db.execute(sql`SELECT saleor_id FROM users WHERE id = ${userId}::uuid LIMIT 1`);
        if (!userSyncRes.rows[0]?.saleor_id) {
          const { ensureSaleorCustomer } = await import('../../services/saleor-user.service.js');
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

      const lines = enrichedItems.map((item: any) => ({
        variantId: item.variantId,
        quantity: item.quantity || 1,
      }));

      const fingerprintFor = (ls: any[]) => ls.map((l: any) => `${l.variantId}:${l.quantity || 1}`).sort().join('|');
      const currentFingerprint = fingerprintFor(lines as any[]);
      let checkoutResult: any = { checkoutId: cartMeta.saleorCheckoutId };

      if (!checkoutResult.checkoutId) {
        try {
          checkoutResult = await cartService.createCheckoutWithLines(lines, channel, userId);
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

          const voucherRow: any = (await tx.execute(sql`SELECT voucher_code FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1`)).rows[0];
          const vcode: string | null = voucherRow?.voucher_code || null;
          if (vcode) {
            try {
              const { CHECKOUT_ADD_PROMO_CODE_MUTATION: _ADD } = await import('../../services/cart-service/queries.js');
              const reApplyRes: any = await paymentExecuteGraphQL(_ADD, { checkoutId: newRes.checkoutId, promoCode: vcode });
              const reApplyDiscount = Number(reApplyRes?.data?.checkoutAddPromoCode?.checkout?.discount?.amount || 0);
              logger.info(`[PaymentCheckout] Voucher '${vcode}' re-applied after stale recreation — discount: ${reApplyDiscount}`);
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
        if (!resolvedSaleorUser) {
          resolvedSaleorUser = await ensureSaleorCustomer(userId);
        }
        if (resolvedSaleorUser) {
          saleorEmail = resolvedSaleorUser.email;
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
      const parallelMutations: Promise<any>[] = [];
      if (saleorEmail) {
        parallelMutations.push(
          paymentExecuteGraphQL(
            `mutation($id: ID!, $email: String!){ checkoutEmailUpdate(id: $id, email: $email){ errors { message } } }`,
            { id: checkoutId, email: saleorEmail },
          ).catch(() => { })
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
          ).catch(() => { })
        );
      }
      if (parallelMutations.length > 0) await Promise.all(parallelMutations);

      let checkoutRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
      let checkout = checkoutRes.data?.checkout;

      if (!checkout) {
        return { error: 'Failed to access Saleor checkout', status: 500 };
      }

      let authorisedDiscount = Number(checkout.discount?.amount || 0);
      let authorisedVoucherCode: string | null = checkout.voucherCode || null;
      logger.info(`[PaymentCheckout] Checkout ${checkoutId} — discount: ${authorisedDiscount}, voucher: ${authorisedVoucherCode || 'none'}`);

      if (!authorisedVoucherCode && !authorisedDiscount) {
        try {
          const needVoucherCheck = await tx.execute(sql`
            SELECT voucher_code FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
          `);
          const needCode = (needVoucherCheck.rows[0] as any)?.voucher_code as string | null;
          if (needCode) {
            const { CHECKOUT_ADD_PROMO_CODE_MUTATION: _ADD2 } = await import('../../services/cart-service/queries.js');
            const reRes: any = await paymentExecuteGraphQL(_ADD2, { checkoutId, promoCode: needCode });
            const reErrs = reRes?.data?.checkoutAddPromoCode?.errors;
            if (!reErrs?.length) {
              // Re-fetch the whole checkout so totalPrice/subtotalPrice/shippingPrice
              // reflect the freshly-applied voucher. Without this, the amounts derived
              // from checkout.totalPrice stay stale (pre-voucher) and the amount sent
              // to the gateway would omit the discount (overcharging the customer).
              const freshRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
              const freshCheckout = freshRes?.data?.checkout;
              authorisedDiscount = Number(freshCheckout?.discount?.amount || 0);
              authorisedVoucherCode = freshCheckout?.voucherCode || needCode;
              if (freshCheckout) checkout = freshCheckout;
              logger.info(`[PaymentCheckout] Voucher '${needCode}' late-applied to checkout ${checkoutId} — discount: ${authorisedDiscount}`);
            } else {
              logger.warn(`[PaymentCheckout] Late voucher apply errors for '${needCode}': ${JSON.stringify(reErrs)}`);
            }
          }
        } catch (e: any) {
          logger.warn(`[PaymentCheckout] Late voucher apply non-critical: ${e.message}`);
        }
      }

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
          checkout = {
            ...dmCheckout,
            discount: checkout.discount,
            voucherCode: checkout.voucherCode,
          };
        }
      }

      const saleorTotalPrice = Number(checkout.totalPrice?.gross?.amount || 0);

      const realDeliveryMethod = cartMeta.deliveryMethod || { price: { amount: 0 }, isPostPaid: false, id: 'unknown', name: 'Unknown' };
      let actualShippingCost = realDeliveryMethod.price?.amount || 0;

      const cartVoucherResult = await tx.execute(sql`
        SELECT voucher_code, voucher_discount_amount, voucher_discount_type
        FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
      `);
      const cartVoucherRow = cartVoucherResult.rows[0] as any;
      const localStoredDiscount = Number(cartVoucherRow?.voucher_discount_amount || 0);
      const localVoucherType: string | null = cartVoucherRow?.voucher_discount_type || null;
      const saleorDiscountAmount: number = authorisedDiscount > 0 ? authorisedDiscount : localStoredDiscount;
      const appliedVoucherCode: string | null = authorisedVoucherCode || cartVoucherRow?.voucher_code || null;
      const saleorSubtotal = Number(checkout.subtotalPrice?.gross?.amount || 0);

      const saleorShippingPrice = Number(checkout.shippingPrice?.gross?.amount ?? -1);
      const isFreeShippingVoucher = localVoucherType === 'FREE_SHIPPING';
      if (isFreeShippingVoucher && saleorShippingPrice === 0 && actualShippingCost > 0) {
        logger.info(`[PaymentCheckout] Free shipping voucher '${appliedVoucherCode}' — zeroing shipping cost (was ${actualShippingCost})`);
        actualShippingCost = 0;
      }

      const isPostPaid = !!realDeliveryMethod.isPostPaid;
      if (isPostPaid) {
        if (actualShippingCost > 0) logger.info(`[PaymentCheckout] Post-paid delivery — excluding shipping ${actualShippingCost} from prepaid total`);
        actualShippingCost = 0;
      }
      const realTotal = Math.max(0, saleorSubtotal - saleorDiscountAmount + actualShippingCost);
      logger.info(`[PaymentCheckout] Total: subtotal(${saleorSubtotal}) - discount(${saleorDiscountAmount}) + shipping(${actualShippingCost}${isPostPaid ? ' postPaid' : ''}) = ${realTotal}`);

      const saleorCurrency = checkout.totalPrice?.gross?.currency || 'IRR';

      // ── Node gross subtotal (before voucher, after catalogue) for order storage ──
      // Saleor's subtotalPrice may already include voucher discount when a voucher
      // is applied (Saleor's totalPrice = subtotal - discount + shipping). To avoid
      // double-subtracting, we compute the authoritative pre-voucher gross from
      // enriched items and use it as the order's subtotal.
      let nodeGrossSubtotal = 0;
      for (const it of enrichedItems as any[]) {
        const p: any = it.product;
        const qty = it.quantity || 1;
        const unitGross = p?.grossPrice ?? p?.price ?? 0;
        nodeGrossSubtotal += unitGross * qty;
      }
      // Fallback to net+tax if gross not available
      if (nodeGrossSubtotal === 0) {
        let nodeNet = 0;
        for (const item of enrichedItems) nodeNet += (item.product?.price || 0) * (item.quantity || 1);
        nodeGrossSubtotal = nodeNet + (saleorSubtotal - nodeNet > 0 ? saleorSubtotal - nodeNet : 0);
      }

      let nodeCalculatedSubtotal = 0;
      for (const item of enrichedItems) {
        nodeCalculatedSubtotal += (item.product?.price || 0) * (item.quantity || 1);
      }

      if (nodeCalculatedSubtotal > 0 && Math.abs(saleorSubtotal - nodeCalculatedSubtotal) > nodeCalculatedSubtotal * 0.25) {
        // Allow 25% tolerance, but if Saleor subtotal is after voucher it will be
        // nodeGross - discount, which is >25% off when discount is 20% — so we
        // check against nodeGross as well.
        const diffVsNodeGross = Math.abs(saleorSubtotal - nodeGrossSubtotal);
        const diffVsNodeGrossWithDiscount = Math.abs(saleorSubtotal + saleorDiscountAmount - nodeGrossSubtotal);
        if (diffVsNodeGross > nodeGrossSubtotal * 0.25 && diffVsNodeGrossWithDiscount > nodeGrossSubtotal * 0.25) {
          logger.error(`[PaymentCheckout] AMOUNT MISMATCH: Saleor Subtotal (${saleorSubtotal}) vs Node Gross (${nodeGrossSubtotal}) diff >25%`);
          return { error: 'Cart total changed unexpectedly, please refresh', status: 409 };
        }
      }

      // ── SSOT total: use realTotal (subtotal − voucher − shipping) as final payable.
      // NOTE: we deliberately avoid computePayableTotal(saleorTotalPrice, ...) here because
      // saleorTotalPrice can be stale (pre-voucher) when:
      //   a) the delivery method update replaces checkout.totalPrice with a value from Saleor
      //      that hasn't seen the late-applied voucher yet, OR
      //   b) Saleor's checkoutDeliveryMethodUpdate totalPrice doesn't reflect discount.
      // realTotal = saleorSubtotal - saleorDiscountAmount + actualShippingCost is always
      // computed from the freshest checkout values and the actual Node shipping cost.
      const finalRealTotal = realTotal;

      // Cross-check: log divergence between the two approaches so we catch regressions.
      const saleorShippingPriceForTotal = Number(checkout.shippingPrice?.gross?.amount ?? 0);
      const computedTotal = computePayableTotal(saleorTotalPrice, saleorShippingPriceForTotal, actualShippingCost);
      if (Math.abs(computedTotal - finalRealTotal) > 1) {
        logger.warn(`[PaymentCheckout] Total divergence: realTotal=${finalRealTotal}, computePayableTotal=${computedTotal} (saleorTotal=${saleorTotalPrice}, saleorShip=${saleorShippingPriceForTotal}, actualShip=${actualShippingCost}). Using realTotal.`);
      }

      if (finalRealTotal <= 0) {
        return { error: 'Cart total must be greater than zero', status: 400 };
      }

      const timestamp = Date.now().toString(36).toUpperCase();
      const random = randomUUID().replace(/-/g, '').substring(0, 8).toUpperCase();
      const orderNumber = `ORD-${timestamp}-${random}`;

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
          ${nodeGrossSubtotal.toString()},
          '0',
          ${actualShippingCost.toString()},
          ${saleorDiscountAmount.toString()},
          ${appliedVoucherCode || null},
          ${finalRealTotal.toString()},
          ${checkoutId},
          ${JSON.stringify(transparentMetadata)},
          NULL,
          ${JSON.stringify({ cart_fingerprint: fingerprint })}::jsonb
        )
        RETURNING id, order_number
      `);

      const orderId = String(orderResult.rows[0]!.id);

      // Use Node's authoritative gross price (before voucher) for order items
      // — Saleor's line totalPrice may already be after voucher allocation when a
      // voucher is applied, which would make sum(line totals) != subtotal.
      const orderItems = (checkout.lines || []).map((line: any, i: number) => {
        const qty = line.quantity || enrichedItems[i]?.quantity || 1;
        const nodeProd: any = enrichedItems[i]?.product;
        const nodeUnitGross = nodeProd?.grossPrice ?? nodeProd?.price ?? null;
        const lineTotal = Number(line.totalPrice?.gross?.amount || 0);
        const fallbackUnit = qty > 0 ? lineTotal / qty : 0;
        const unitPrice = nodeUnitGross != null ? nodeUnitGross : fallbackUnit;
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
          saleorTotal: finalRealTotal,
          saleorCurrency,
          checkoutId,
          cartId: String(lockResult.rows[0]!.id)
        }
      };
    });

    if (checkoutFlow.error || !checkoutFlow.data) {
      res.status(checkoutFlow.status || 400).json({ error: checkoutFlow.error || 'Checkout failed' });
      return;
    }

    const flowData = checkoutFlow.data;
    const { orderId, saleorCurrency, checkoutId, transactionId } = flowData;

    if (transactionId) {
      res.json({ success: true, data: flowData });
      return;
    }

    let result;
    try {
      result = await paymentService.initiatePayment(orderId, gatewaySlug as string, saleorCurrency, locale);
    } catch (payErr: any) {
      try {
        await paymentExecuteGraphQL(
          `mutation($id: ID!){ checkoutDelete(id: $id){ errors { message } } }`,
          { id: checkoutId },
        );
      } catch (delErr: any) { }

      throw payErr;
    }

    flowData.transactionId = result.transactionId;
    flowData.redirectUrl = result.redirectUrl;
    flowData.status = result.status;

    if (flowData.cartId) {
      const { db: db2 } = await import('../../config/drizzle.js');
      const { sql: sql2 } = await import('drizzle-orm');
      await db2.execute(sql2`
         UPDATE carts 
         SET items = '[]'::jsonb,
             metadata = COALESCE(metadata, '{}'::jsonb) - 'saleorCheckoutId' - 'deliveryMethod' - 'shippingAddress',
             voucher_code = NULL,
             voucher_discount_amount = '0',
             voucher_discount_type = NULL
         WHERE id = ${flowData.cartId}::uuid
       `);
      delete flowData.cartId;
    }

    res.json({
      success: true,
      data: flowData
    });
  } catch (error: any) {
    logger.error('[PaymentRoutes] Error in checkout+pay:', error);
    res.status(400).json({ error: safeErrorMessage(error) });
  }
}
