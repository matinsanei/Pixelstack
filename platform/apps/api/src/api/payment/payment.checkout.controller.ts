// src/api/payment/payment.checkout.controller.ts
// POST /payments/checkout — Create order + initiate payment in one shot
// Saleor is the Single Source of Truth (SSOT) for ALL pricing calculations.
// Node.js NEVER recomputes subtotal, discount, or tax — it only:
//   1. Sends cart lines to Saleor
//   2. Reads saleorTotalPrice / subtotalPrice / shippingPrice from Saleor
//   3. Replaces Saleor's symbolic shipping with the real Node logistics cost
//   4. Zeroes shipping for postpaid or free-shipping vouchers (detected from Saleor data)

import { Request, Response } from 'express';
import { paymentService } from '../../services/payment/payment.service.js';
import { logger } from '../../utils/logger.js';
import type { CartOwner } from '../../types/cart.types.js';
import { RequestContextStore } from '../../core/request-context.js';
import { safeErrorMessage } from './payment.constants.js';
import { trackOrderCreated } from '../../services/metrics.service.js';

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
  created?: boolean;
  data?: CheckoutFlowData;
  error?: string;
  status?: number;
  code?: string;
  lines?: StockLine[];
}

// Per-line conflict outcome returned to the storefront on 409 conflicts.
interface StockLine {
  productName: string;
  requested: number;
  available: number;
  action: 'adjusted' | 'removed' | 'review' | 'unknown';
  reason: string;
}

// Top-level conflict codes (mirrors CheckoutConflictError codes).
const CONFLICT_CODES = ['INSUFFICIENT_STOCK', 'PRODUCT_UNAVAILABLE', 'QUANTITY_LIMIT'];

// Saleor codes meaning "this line can never be ordered" → remove from cart.
const UNAVAILABLE_SALEOR_CODES = new Set([
  'UNAVAILABLE_VARIANT_IN_CHANNEL',
  'PRODUCT_NOT_PUBLISHED',
  'PRODUCT_UNAVAILABLE_FOR_PURCHASE',
  'ZERO_QUANTITY',
]);

const normName = (s: any) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();


/**
 * Sync the local cart to Saleor-reported conflicts. Runs INSIDE the caller's
 * transaction (which already holds FOR UPDATE on the carts row):
 *  - INSUFFICIENT_STOCK → clamp quantity to availability (remove at zero)
 *  - unavailable codes → remove the line
 *  - QUANTITY_GREATER_THAN_LIMIT → flag for review (no auto-change)
 * Lines are matched by Saleor variant global ID first, product-name second.
 * Also clears the stale Saleor checkout pointer so retry starts fresh.
 *
 * @returns per-line outcomes + whether the cart actually changed.
 */
async function syncCartToAvailableStock(
  tx: any,
  sql: any,
  idMapper: { toGlobal: (id: string) => string; normalize: (id: string) => string },
  ownerType: 'user' | 'guest',
  ownerVal: string,
  conflictItems: Array<{ message: string; code: string; variantIds: string[]; productName: string; available: number }>,
  enrichedItems: any[],
): Promise<{ lines: StockLine[]; changed: boolean }> {
  const idCol = sql.identifier(ownerType === 'user' ? 'user_id' : 'guest_id');
  const cartRow: any = (await tx.execute(
    sql`SELECT items FROM carts WHERE ${idCol} = ${ownerVal} LIMIT 1`,
  )).rows[0];
  const items: any[] = Array.isArray(cartRow?.items) ? [...cartRow.items] : [];

  // Exact map: Saleor global variant ID → enriched cart line.
  const byGlobal = new Map<string, any>();
  for (const e of enrichedItems) {
    try {
      const g = idMapper.normalize(idMapper.toGlobal(String(e?.variantId)));
      if (g) byGlobal.set(g, e);
    } catch { /* skip unmappable lines */ }
  }
  const matchByName = (target: string) => enrichedItems.find((e: any) => {
    const n = normName(e?.product?.name || e?.productName);
    return !!target && !!n && (n.includes(target) || target.includes(n));
  });

  const lines: StockLine[] = [];
  let changed = false;
  const claimed = new Set<string>();

  const applyToLine = (match: any, si: any, action: StockLine['action'], available: number) => {
    const requested = Number(match.quantity || 1);
    const productName = (match?.product?.name || match?.productName || si.productName || '') as string;
    const vid = String(match.variantId);
    const idx = items.findIndex((it: any) => String(it?.variantId) === vid);
    if (action === 'removed') {
      if (idx >= 0 && !claimed.has(vid)) {
        items.splice(idx, 1);
        claimed.add(vid);
        changed = true;
      }
    } else if (action === 'adjusted') {
      if (idx >= 0) {
        items[idx] = { ...items[idx], quantity: available };
        changed = true;
      }
    }
    lines.push({ productName, requested, available, action, reason: si.code });
  };

  for (const si of conflictItems) {
    const reason = String(si.code || '');
    // 1) exact match by variant global IDs
    const exactMatches = (si.variantIds || [])
      .map((v) => byGlobal.get(idMapper.normalize(v)))
      .filter(Boolean);

    if (UNAVAILABLE_SALEOR_CODES.has(reason)) {
      if (exactMatches.length > 0) {
        for (const m of exactMatches) applyToLine(m, si, 'removed', 0);
      } else {
        const m = matchByName(normName(si.productName));
        if (m) applyToLine(m, si, 'removed', 0);
        else lines.push({ productName: si.productName || '', requested: 0, available: 0, action: 'unknown', reason });
      }
      continue;
    }

    if (reason === 'QUANTITY_GREATER_THAN_LIMIT') {
      if (exactMatches.length > 0) {
        for (const m of exactMatches) {
          const productName = (m?.product?.name || m?.productName || si.productName || '') as string;
          lines.push({ productName, requested: Number(m.quantity || 1), available: si.available, action: 'review', reason });
        }
      } else {
        const m = matchByName(normName(si.productName));
        if (m) {
          const productName = (m?.product?.name || m?.productName || si.productName || '') as string;
          lines.push({ productName, requested: Number(m.quantity || 1), available: si.available, action: 'review', reason });
        } else {
          lines.push({ productName: si.productName || '', requested: 0, available: si.available, action: 'unknown', reason });
        }
      }
      continue;
    }

    // 2) INSUFFICIENT_STOCK (default): clamp or remove.
    if (exactMatches.length > 0) {
      for (const m of exactMatches) {
        const requested = Number(m.quantity || 1);
        if (si.available >= requested) continue; // spurious — leave alone
        applyToLine(m, si, si.available <= 0 ? 'removed' : 'adjusted', Math.max(0, si.available));
      }
      continue;
    }
    const m = matchByName(normName(si.productName));
    if (!m) {
      lines.push({ productName: si.productName || '', requested: 0, available: si.available, action: 'unknown', reason });
      continue;
    }
    const requested = Number(m.quantity || 1);
    if (si.available >= requested) continue;
    applyToLine(m, si, si.available <= 0 ? 'removed' : 'adjusted', Math.max(0, si.available));
  }

  if (changed) {
    await tx.execute(sql`
      UPDATE carts SET
        items = ${JSON.stringify(items)}::jsonb,
        metadata = CASE
          WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb
          ELSE COALESCE(metadata, '{}'::jsonb)
        END - 'saleorCheckoutId' - 'saleorCheckoutFingerprint'
      WHERE ${idCol} = ${ownerVal}
    `);
  }

  return { lines, changed };
}

function stockConflictResponse(code: string, lines: StockLine[]): { error: string; status: number; code: string; lines: StockLine[] } {
  // No human-readable message here by design: the storefront renders the
  // localized copy from `code` + `lines` (see checkout.* conflict keys).
  return {
    error: code,
    status: 409,
    code,
    lines,
  };
}

export async function handleCheckout(req: Request, res: Response): Promise<void> {
  try {
    const { gatewaySlug, shippingAddress, clientReferenceId: bodyClientRef } = req.body as {
      gatewaySlug?: string;
      shippingAddress?: any;
      clientReferenceId?: string;
      locale?: string;
    };
    const headerIdempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : undefined;
    const clientReferenceId = (bodyClientRef?.trim() || headerIdempotencyKey || undefined);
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

    // Reject unknown or production-disabled gateways (e.g. mock) before any
    // checkout mutation, so a rejected attempt cannot delete and cache-leave a
    // Saleor checkout that the next eligible retry would reuse.
    try {
      await paymentService.assertGatewayEligible(gatewaySlug);
    } catch (gwErr: any) {
      res.status(400).json({ error: safeErrorMessage(gwErr) });
      return;
    }

    const { db } = await import('../../config/drizzle.js');
    const { sql } = await import('drizzle-orm');
    const { randomUUID } = await import('crypto');
    const cartLocalService = await import('../../services/cartLocal.service.js');
    const cartService = await import('../../services/cart.service.js');
    const { ensureSaleorCustomer } = await import('../../services/saleor-user.service.js');
    const { GET_CART_QUERY } = await import('../../services/cart-service/queries.js');
    const { saleorGraphQLForShop } = await import('../../services/payment/saleor-client.js');
    const { channelSlug: channel } = RequestContextStore.get();

    const paymentExecuteGraphQL = (query: string, variables: any) =>
      saleorGraphQLForShop(query, variables);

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
        await tx.execute(sql`
          UPDATE orders SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"abandoned": true}'::jsonb
          WHERE id = ${String(existingOrder.id)}::uuid AND payment_status = 'unpaid'
        `);
      }

      if (clientReferenceId) {
        const existingOrder = await tx.execute(sql`
          SELECT id, order_number, currency, payment_status, total_amount, saleor_checkout_id, metadata
          FROM orders
          WHERE client_reference_id = ${clientReferenceId}
          LIMIT 1
        `);
        if (existingOrder.rows.length > 0) {
          const row = existingOrder.rows[0] as any;
          if (row.payment_status === 'paid' || row.payment_status === 'paid_but_saleor_failed') {
            return {
              success: true,
              created: false,
              data: {
                orderId: String(row.id),
                orderNumber: String(row.order_number),
                saleorTotal: Number(row.total_amount || 0),
                saleorCurrency: String(row.currency || 'IRR'),
                checkoutId: String(row.saleor_checkout_id || ''),
                status: String(row.payment_status),
              },
            };
          }
          logger.warn(`[PaymentCheckout] IDEMPOTENT: clientReferenceId=${clientReferenceId} already exists — abandoning stale order and releasing key`);
          await tx.execute(sql`
            UPDATE orders
            SET client_reference_id = NULL,
                metadata = COALESCE(metadata, '{}'::jsonb) || '{"abandoned": true}'::jsonb
            WHERE id = ${String(row.id)}::uuid AND payment_status IN ('unpaid', 'paid_but_saleor_failed')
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
          await tx.execute(sql`UPDATE carts SET metadata = CASE WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb ELSE COALESCE(metadata, '{}'::jsonb) END || ${JSON.stringify({ saleorCheckoutId: checkoutResult.checkoutId, saleorCheckoutFingerprint: currentFingerprint })}::jsonb WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}`);
        } catch (checkoutErr: any) {
          // Structured path: sync the cart to real availability, then 409.
          if (CONFLICT_CODES.includes(checkoutErr?.code) && Array.isArray(checkoutErr?.items)) {
            const synced = await syncCartToAvailableStock(
              tx, sql,
              { toGlobal: cartService.ensureGlobalVariantId, normalize: cartService.normalizeSaleorId },
              owner.type, ownerVal, checkoutErr.items, enrichedItems,
            );
            if (synced.changed) {
              logger.warn(`[PaymentCheckout] Stock conflict (${checkoutErr.code}) — synced ${synced.lines.length} cart line(s), returning 409.`);
              return { ...stockConflictResponse(checkoutErr.code, synced.lines) };
            }
          }
          const msg = String(checkoutErr?.message || '');
          if (/insufficient|INSUFFICIENT_STOCK|not enough stock|remaining in stock/i.test(msg)) {
            logger.warn(`[PaymentCheckout] Stock mismatch during checkout creation (unmatched lines).`);
            return { ...stockConflictResponse('INSUFFICIENT_STOCK', []) };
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
            await paymentExecuteGraphQL(`mutation DeleteCheckout($id: ID!){ checkoutDelete(id: $id){ errors { message } } }`, { id: checkoutResult.checkoutId }).catch(() => { });
          } catch { }
          let newRes: any;
          try {
            newRes = await cartService.createCheckoutWithLines(lines as any, channel, userId);
          } catch (recreateErr: any) {
            // Same conflict handling as the fresh path.
            if (CONFLICT_CODES.includes(recreateErr?.code) && Array.isArray(recreateErr?.items)) {
              const synced = await syncCartToAvailableStock(
                tx, sql,
                { toGlobal: cartService.ensureGlobalVariantId, normalize: cartService.normalizeSaleorId },
                owner.type, ownerVal, recreateErr.items, enrichedItems,
              );
              if (synced.changed) {
                logger.warn(`[PaymentCheckout] Stock conflict (${recreateErr.code}) on stale-checkout recreate — synced cart, returning 409.`);
                return { ...stockConflictResponse(recreateErr.code, synced.lines) };
              }
            }
            throw recreateErr;
          }
          checkoutResult.checkoutId = newRes.checkoutId;
          await tx.execute(sql`UPDATE carts SET metadata = CASE WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb ELSE COALESCE(metadata, '{}'::jsonb) END || ${JSON.stringify({ saleorCheckoutId: newRes.checkoutId, saleorCheckoutFingerprint: currentFingerprint })}::jsonb WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal}`);

          // Re-apply voucher after checkout recreation — OUTSIDE the outer tx lock to
          // avoid long-held GraphQL-inside-transaction race conditions. We do it here
          // synchronously (before reading finalRealTotal) so Saleor's totals include
          // the voucher when we query GET_CART_QUERY below.
          const voucherRow: any = (await tx.execute(sql`SELECT voucher_code FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1`)).rows[0];
          const vcode: string | null = voucherRow?.voucher_code || null;
          if (vcode) {
            try {
              // Recreated checkout has no delivery method — ensure one before re-applying
              // so SHIPPING vouchers don't hit VOUCHER_NOT_APPLICABLE.
              const { ensureDeliveryMethodOnCheckout } = await import('../../services/cart-service/ensure-delivery-method.service.js');
              await ensureDeliveryMethodOnCheckout(newRes.checkoutId).catch((e: any) =>
                logger.warn(`[PaymentCheckout] ensureDeliveryMethod after recreate non-critical: ${e.message}`),
              );
              const { CHECKOUT_ADD_PROMO_CODE_MUTATION: _ADD } = await import('../../services/cart-service/queries.js');
              const reApplyRes: any = await paymentExecuteGraphQL(_ADD, { checkoutId: newRes.checkoutId, promoCode: vcode });
              const reApplyErrors = reApplyRes?.data?.checkoutAddPromoCode?.errors;
              if (reApplyErrors?.length) {
                logger.warn(`[PaymentCheckout] Re-apply voucher '${vcode}' after recreate errors: ${JSON.stringify(reApplyErrors)}`);
              } else {
                const reApplyDiscount = Number(reApplyRes?.data?.checkoutAddPromoCode?.checkout?.discount?.amount || 0);
                logger.info(`[PaymentCheckout] Voucher '${vcode}' re-applied after stale recreation — Saleor discount: ${reApplyDiscount}`);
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

      // ── Fetch live Saleor checkout (SSOT for all pricing) ──────────────────
      let checkoutRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
      let checkout = checkoutRes.data?.checkout;

      if (!checkout) {
        return { error: 'Failed to access Saleor checkout', status: 500 };
      }

      // ── Late-apply voucher if Saleor checkout doesn't have one yet ─────────
      // This happens when: (a) checkout was just created without voucher, or
      // (b) voucher was stored in carts.voucher_code but never pushed to Saleor.
      // We fetch carts.voucher_code once and apply it if not already active.
      let saleorVoucherCode: string | null = checkout.voucherCode || null;
      let saleorDiscountAmount: number = Number(checkout.discount?.amount || 0);

      if (!saleorVoucherCode) {
        try {
          const needVoucherCheck = await tx.execute(sql`
            SELECT voucher_code FROM carts WHERE ${sql.identifier(owner.type === 'user' ? 'user_id' : 'guest_id')} = ${ownerVal} LIMIT 1
          `);
          const needCode = (needVoucherCheck.rows[0] as any)?.voucher_code as string | null;
          if (needCode) {
            // Pre-condition: Saleor only applies SHIPPING vouchers when the checkout
            // already has a delivery method. Ensure one is set (idempotent, symbolic)
            // before re-applying so we don't hit VOUCHER_NOT_APPLICABLE here.
            const { ensureDeliveryMethodOnCheckout } = await import('../../services/cart-service/ensure-delivery-method.service.js');
            await ensureDeliveryMethodOnCheckout(checkoutId).catch((e: any) =>
              logger.warn(`[PaymentCheckout] ensureDeliveryMethod pre-set non-critical: ${e.message}`),
            );
            const { CHECKOUT_ADD_PROMO_CODE_MUTATION: _ADD2 } = await import('../../services/cart-service/queries.js');
            const reRes: any = await paymentExecuteGraphQL(_ADD2, { checkoutId, promoCode: needCode });
            const reErrs = reRes?.data?.checkoutAddPromoCode?.errors;
            if (!reErrs?.length) {
              // Re-fetch the entire checkout so totalPrice/subtotalPrice/shippingPrice
              // reflect the freshly-applied voucher. Without this the amounts derived
              // from checkout.totalPrice stay stale (pre-voucher) and the gateway
              // would overcharge the customer.
              const freshRes = await paymentExecuteGraphQL(GET_CART_QUERY, { id: checkoutId });
              const freshCheckout = freshRes?.data?.checkout;
              saleorDiscountAmount = Number(freshCheckout?.discount?.amount || 0);
              saleorVoucherCode = freshCheckout?.voucherCode || needCode;
              if (freshCheckout) checkout = freshCheckout;
              logger.info(`[PaymentCheckout] Voucher '${needCode}' late-applied to checkout ${checkoutId} — Saleor discount: ${saleorDiscountAmount}`);
            } else {
              logger.warn(`[PaymentCheckout] Late voucher apply errors for '${needCode}': ${JSON.stringify(reErrs)}`);
            }
          }
        } catch (e: any) {
          logger.warn(`[PaymentCheckout] Late voucher apply non-critical: ${e.message}`);
        }
      }

      logger.info(`[PaymentCheckout] Checkout ${checkoutId} — saleorDiscount: ${saleorDiscountAmount}, voucher: ${saleorVoucherCode || 'none'}`);

      // ── Update symbolic Saleor delivery method ─────────────────────────────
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
            // Preserve voucher from the authoritative GET_CART_QUERY fetch — the
            // delivery-method mutation response does not include `voucher`, so
            // without this we'd lose the free-shipping signal below.
            voucher: checkout.voucher,
          };
        }
      }

      // ── SSOT: read all prices exclusively from Saleor ──────────────────────
      // Node.js NEVER computes subtotal, discount, or tax. Saleor is the authority.
      const saleorSubtotal = Number(checkout.subtotalPrice?.gross?.amount || 0);
      const saleorTotalPrice = Number(checkout.totalPrice?.gross?.amount || 0);
      // saleorShippingInTotal: Saleor uses a symbolic ₀ shipping method, so this
      // is expected to be 0. We subtract it anyway to future-proof the formula.
      const saleorShippingInTotal = Number(checkout.shippingPrice?.gross?.amount ?? 0);
      const saleorCurrency = checkout.totalPrice?.gross?.currency || 'IRR';

      // ── Real shipping cost from Node logistics (stored in cart metadata) ───
      const realDeliveryMethod = cartMeta.deliveryMethod || { price: { amount: 0 }, isPostPaid: false, id: 'unknown', name: 'Unknown' };
      let actualShippingCost: number = realDeliveryMethod.price?.amount || 0;

      // ── Post-paid: shipping is collected on delivery, not prepaid ──────────
      const isPostPaid = !!realDeliveryMethod.isPostPaid;
      if (isPostPaid) {
        logger.info(`[PaymentCheckout] Post-paid delivery — excluding shipping ${actualShippingCost} from prepaid total`);
        actualShippingCost = 0;
      }

      // ── Free-shipping voucher detection (Saleor SSOT, NOT local DB) ────────
      // Authoritative signal: checkout.voucher is linked to the Saleor Voucher
      // object. A free-shipping voucher has type === 'SHIPPING' (VoucherTypeEnum),
      // regardless of whether it also carries a FIXED/PERCENTAGE monetary discount
      // (so a combo "discount + free shipping" voucher still zeroes shipping).
      // Fallback: if checkout.voucher is unavailable (permission-scoped field, or
      // no voucher object resolved) we keep the previous heuristic that Saleor
      // shows shippingPrice=0 AND discount=0 for a shipping-type voucher.
      const voucher = checkout?.voucher as
        | { type?: string; discountValueType?: string; discountValue?: number }
        | null
        | undefined;
      const isFreeShippingVoucher: boolean = !!(
        voucher?.type === 'SHIPPING' || voucher?.discountValueType === 'SHIPPING'
      );
      const isFreeShippingVoucherFallback: boolean = !!(
        saleorVoucherCode && saleorShippingInTotal === 0 && saleorDiscountAmount === 0
      );
      if (!isPostPaid && (isFreeShippingVoucher || isFreeShippingVoucherFallback) && actualShippingCost > 0) {
        if (isFreeShippingVoucher) {
          logger.info(`[PaymentCheckout] Free-shipping voucher '${saleorVoucherCode}' detected from Saleor voucher.type='${voucher?.type}' (discountValueType='${voucher?.discountValueType}') — zeroing actualShippingCost (was ${actualShippingCost})`);
        } else {
          logger.info(`[PaymentCheckout] Free-shipping inferred via fallback (voucher unavailable; shippingPrice=0, discount=0) for '${saleorVoucherCode}' — zeroing actualShippingCost (was ${actualShippingCost})`);
        }
        actualShippingCost = 0;
      }

      // ── Final amount: swap Saleor's symbolic shipping with real Node cost ──
      // Formula: finalAmount = saleorTotalPrice - saleorShippingInTotal + actualShippingCost
      // Since saleorShippingInTotal is 0 (symbolic method), this simplifies to:
      //   finalAmount = saleorTotalPrice + actualShippingCost
      // But we keep the full formula for correctness in case Saleor method changes.
      const finalAmount = Math.max(0, saleorTotalPrice - saleorShippingInTotal + actualShippingCost);

      logger.info(
        `[PaymentCheckout] SSOT Total: saleorTotal(${saleorTotalPrice}) - saleorShip(${saleorShippingInTotal}) + actualShip(${actualShippingCost}${isPostPaid ? ' postPaid' : ''}) = ${finalAmount} | voucher: ${saleorVoucherCode || 'none'} discount: ${saleorDiscountAmount}`
      );

      if (finalAmount <= 0) {
        return { error: 'Cart total must be greater than zero', status: 400 };
      }

      // ── Price-drift audit: detect if pricing changed since last attempt ──────
      // If a previous (abandoned) payment_transaction exists for this user with a
      // different amount, we log a WARNING. This is purely an audit trail — the
      // payment proceeds with the new Saleor-authoritative finalAmount. This log
      // entry is invaluable for reconciling "user thinks they paid X but Saleor
      // charged Y" support tickets caused by admin price updates mid-session.
      if (userId) {
        try {
          const prevTx = await tx.execute(sql`
            SELECT t.amount FROM payment_transactions t
            JOIN orders o ON t.order_id = o.id
            WHERE o.user_id = ${userId}::uuid
              AND t.status IN ('pending', 'processing', 'failed')
              AND t.created_at > now() - interval '2 hours'
            ORDER BY t.created_at DESC
            LIMIT 1
          `);
          if (prevTx.rows.length > 0) {
            const prevAmount = Math.round(Number((prevTx.rows[0] as any).amount));
            const roundedFinal = Math.round(finalAmount);
            if (Math.abs(prevAmount - roundedFinal) > 100) {
              logger.warn(
                `[PaymentCheckout] ⚠️  PRICE DRIFT for user=${userId}: ` +
                `previously registered ${prevAmount} IRR, now Saleor prices at ${roundedFinal} IRR ` +
                `(diff=${roundedFinal - prevAmount}). Admin likely updated product pricing. ` +
                `Proceeding with Saleor-authoritative amount ${roundedFinal}.`
              );
            }
          }
        } catch (driftErr: any) {
          // Non-critical audit — never block payment
          logger.debug(`[PaymentCheckout] Price-drift audit non-critical: ${driftErr.message}`);
        }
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
        // These are stored for display/audit — NEVER used in payment calculations
        voucherCode: saleorVoucherCode,
        discountAmount: saleorDiscountAmount,
        saleorSubtotal,
        saleorTotalPrice,
        customMetadata: req.body.customMetadata || {}
      };

      // ── Insert order with Saleor-authoritative amounts ─────────────────────
      // orders.subtotal  = saleorSubtotal (Saleor's subtotalPrice.gross, post-catalogue, pre-voucher in 3.23)
      // orders.discount_amount = saleorDiscountAmount (from checkout.discount.amount)
      // orders.total_amount = finalAmount (what the gateway actually charges)
      const orderResult = await tx.execute(sql`
        INSERT INTO orders (user_id, order_number, client_reference_id, currency, subtotal, tax_amount, shipping_cost, discount_amount, voucher_code, total_amount, saleor_checkout_id, notes, shipping_address_id, metadata, shop_id)
        VALUES (
          ${userId || null}::uuid,
          ${orderNumber},
          ${clientReferenceId || null},
          ${saleorCurrency},
          ${saleorSubtotal.toString()},
          '0',
          ${actualShippingCost.toString()},
          ${saleorDiscountAmount.toString()},
          ${saleorVoucherCode || null},
          ${finalAmount.toString()},
          ${checkoutId},
          ${JSON.stringify(transparentMetadata)},
          NULL,
          ${JSON.stringify({ cart_fingerprint: fingerprint })}::jsonb,
          ${RequestContextStore.get().shopId || 'default'}
        )
        RETURNING id, order_number
      `);

      const orderId = String(orderResult.rows[0]!.id);

      // Order items: use Saleor line prices (authoritative) with Node enrichment fallback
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
          VALUES (${orderId}::uuid, 'pending', ${userId}::uuid, 'Order created (Saleor SSOT checkout)')
        `);
      } else {
        await tx.execute(sql`
          INSERT INTO order_status_history (order_id, status, comment)
          VALUES (${orderId}::uuid, 'pending', 'Order created (guest, Saleor SSOT checkout)')
        `);
      }

      return {
        success: true,
        created: true,
        data: {
          orderId,
          orderNumber,
          saleorTotal: finalAmount,
          saleorCurrency,
          checkoutId,
          cartId: String(lockResult.rows[0]!.id)
        }
      };
    });

    if (checkoutFlow.error || !checkoutFlow.data) {
      const payload: any = { error: checkoutFlow.error || 'Checkout failed' };
      if (checkoutFlow.code) payload.code = checkoutFlow.code;
      if (checkoutFlow.lines) payload.lines = checkoutFlow.lines;
      res.status(checkoutFlow.status || 400).json(payload);
      return;
    }

    const flowData = checkoutFlow.data;
    // Only increment order creation metric when the transaction actually inserted a new order.
    if (checkoutFlow.created) {
      trackOrderCreated();
    }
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
