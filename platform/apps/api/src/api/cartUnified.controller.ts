// src/api/cartUnified.controller.ts
import * as cartLocalService from "../services/cartLocal.service.js";
import { db } from "../config/drizzle.js";
import { sql, eq } from "drizzle-orm";
import { carts, type CartItem as SchemaCartItem } from "../db/schema.js";
import { logger } from "../utils/logger.js";
import { ApiError } from "../utils/ApiError.js";
import { Request, Response, NextFunction } from "express";
import type {
  CartOwner,
  EnrichedCartItem,
  CheckoutResult,
} from "../types/cart.types.js";
import { RequestContextStore } from "../core/request-context.js";
import { computeLinePricing } from "../services/tax.util.js";

// DEFAULT_CHANNEL is resolved at call-time from the request context so the
// channel can be overridden per-request via x-pixelstack-channel header.
const getDefaultChannel = () => RequestContextStore.get().channelSlug;

function getOwner(req: Request): CartOwner {
  if (req.user?.userId) return { type: "user", id: req.user.userId };
  if (req.guestId) return { type: "guest", id: req.guestId };
  throw new ApiError(500, "No cart owner could be determined");
}

function clearGuestCookie(res: Response): void {
  res.clearCookie("guestSessionId");
}

async function getCartId(owner: CartOwner): Promise<string | null> {
  const col = owner.type === "user" ? "user_id" : "guest_id";
  const result = await db.execute(sql`
    SELECT id FROM carts WHERE ${sql.identifier(col)} = ${owner.id} LIMIT 1
  `);
  return result.rows[0] ? String(result.rows[0].id) : null;
}

async function buildCartResponse(owner: CartOwner, opts: { withShipping?: boolean } = {}): Promise<any> {
  const enrichedItems = (await cartLocalService.getCartItemsEnriched(
    owner,
  )) as EnrichedCartItem[];
  const metaResult = await db.execute(sql`
    SELECT id, metadata, voucher_code, voucher_discount_amount
    FROM carts WHERE ${sql.identifier(owner.type === "user" ? "user_id" : "guest_id")} = ${owner.id} LIMIT 1
  `);
  const cartRowId = (metaResult.rows[0] as any)?.id as string | undefined;
  const meta = (metaResult.rows[0] as any)?.metadata || {};
  const voucherCode: string | null = (metaResult.rows[0] as any)?.voucher_code || null;
  // Saleor-captured voucher amount (text column). Used only as a display fallback
  // when the live checkout is temporarily unreachable — never exceeds the subtotal.
  // IMPORTANT: this value is NEVER used in payment amount calculations.
  const storedVoucherDiscount =
    Math.max(0, Number.parseFloat(String((metaResult.rows[0] as any)?.voucher_discount_amount || '0'))) || 0;
  // isFreeShippingVoucher is determined from Saleor checkout data below, not from local DB

  // ── Local fallback subtotal/tax (used when no Saleor checkout) ──────────────
  let localSubtotal = 0;
  let localTax = 0;
  let appliedTaxRate = 0;
  for (const item of enrichedItems) {
    const qty = item.quantity || 1;
    const { net, taxAmount, rate } = computeLinePricing(
      item.product?.price || 0,
      item.product?.tax,
    );
    localSubtotal += net * qty;
    localTax += taxAmount * qty;
    if (rate > 0) appliedTaxRate = Math.max(appliedTaxRate, rate);
  }

  // Shipping (Node logistics) — LAZY: only when address.city is set AND caller wants it
  // Product-page add-to-cart passes withShipping:false so it never blocks on Amadast.
  const address = meta.shippingAddress || undefined;
  let availableShippingMethods: Array<{ id: string; name: string; price: { amount: number }; isPostPaid?: boolean }> = [];
  const withShipping = opts.withShipping !== false;
  if (withShipping && address?.city) {
    const totalWeightGrams = enrichedItems.reduce((sum, item) => {
      const qty = item.quantity || 1;
      const weight = (item.product as any)?.weightGrams || (item.product as any)?.weight || 100;
      return sum + weight * qty;
    }, 0);
    const cartInfo = {
      cartId: String(metaResult.rows[0]?.id || owner.id),
      items: enrichedItems,
      subtotal: localSubtotal,
      totalWeightGrams,
    };
    const { shippingEngine } = await import('../services/logistics/shipping.gateway.js');
    const availableMethodsData = await shippingEngine.getAvailableMethods(cartInfo, address);
    availableShippingMethods = availableMethodsData.map(m => ({
      id: m.id,
      name: m.name,
      price: { amount: m.price.price },
      isPostPaid: m.price.isPostPaid
    }));
  }
  const deliveryMethod = meta.deliveryMethod || null;
  const isPostPaid = deliveryMethod?.isPostPaid ?? false;
  const rawShippingCost = deliveryMethod?.price?.amount || 0;
  // shippingCost is resolved after Saleor checkout is fetched (free-shipping detection below)

  const currency = enrichedItems[0]?.product?.currency ?? null;
  const displayGrossPrices = enrichedItems[0]?.product?.tax?.displayGrossPrices ?? true;

  // ── SSOT: Saleor checkout is the single source of truth for pricing ────────
  // We never calculate discount ourselves. If a Saleor checkout exists (created
  // on voucher apply — login required), its subtotal/discount/total are
  // authoritative. We only override shipping with Node's value (except free/postpaid).
  const saleorCheckoutId = (meta as any)?.saleorCheckoutId as string | undefined;
  const saleorFingerprint = (meta as any)?.saleorCheckoutFingerprint as string | undefined;
  const fingerprintFor = (items: EnrichedCartItem[]) => items.map((it) => `${it.variantId}:${it.quantity || 1}`).sort().join('|');
  const currentFingerprint = fingerprintFor(enrichedItems);

  // Helper to fetch Saleor checkout via high-performance gRPC (fallback to GraphQL)
  const fetchSaleorCheckout = async (id: string) => {
    try {
      const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');
      const grpcRes = await SaleorGrpcService.getCheckout(id);
      if (grpcRes) {
        return {
          id: grpcRes.id,
          token: grpcRes.id,
          subtotalPrice: { gross: { amount: Number(grpcRes.subtotal?.amount || 0) } },
          totalPrice: { gross: { amount: Number(grpcRes.total?.amount || 0) } },
          shippingPrice: { gross: { amount: 0 } },
          discount: { amount: Number(grpcRes.discount?.amount || 0) },
          voucherCode: grpcRes.voucherCode || '',
          lines: (grpcRes.lines || []).map((l: any) => ({
            id: l.id || '',
            quantity: l.quantity,
            variant: { id: String(l.variantId) },
            totalPrice: { gross: { amount: Number(l.totalPrice?.amount || 0) } },
          })),
        };
      }
    } catch (grpcErr: any) {
      logger.warn(`[Cart] gRPC fetchSaleorCheckout fallback to GraphQL: ${grpcErr.message}`);
    }
    const { saleorGraphQLForShop } = await import('../services/payment/saleor-client.js');
    const { GET_CART_QUERY } = await import('../services/cart-service/queries.js');
    const res: any = await saleorGraphQLForShop(GET_CART_QUERY, { id }).catch(() => null);
    return res?.data?.checkout ?? null;
  };

  let saleorCheckout: any = null;
  let needsRecreate = false;

  if (saleorCheckoutId) {
    // Staleness check: fingerprint mismatch means cart changed after voucher
    if (saleorFingerprint && saleorFingerprint !== currentFingerprint) {
      logger.warn(`[Cart] Fingerprint mismatch: stored=${saleorFingerprint} vs current=${currentFingerprint}, checkout ${saleorCheckoutId} stale → will recreate`);
      needsRecreate = true;
    } else if (!saleorFingerprint && enrichedItems.length > 0) {
      // Legacy checkout without fingerprint — verify via Saleor lines
      try {
        const chk = await fetchSaleorCheckout(saleorCheckoutId);
        if (chk) {
          const saleorLines: any[] = chk.lines || [];
          const expected = enrichedItems.map((it) => ({ variantId: it.variantId, quantity: it.quantity }));
          const stale = saleorLines.length !== expected.length || saleorLines.some((sl: any, idx: number) => {
            const exp: any = expected[idx];
            const vid = String(sl.variant?.id || '');
            return (!vid.endsWith(String(exp.variantId)) && vid !== String(exp.variantId)) || sl.quantity !== exp.quantity;
          });
          if (stale) {
            logger.warn(`[Cart] Saleor lines stale (${saleorLines.length} vs ${expected.length}), will recreate`);
            needsRecreate = true;
          } else {
            saleorCheckout = chk;
          }
        } else {
          needsRecreate = true;
        }
      } catch (e: any) {
        logger.warn(`[Cart] Saleor fetch for staleness non-critical: ${e.message}`);
        // Fall through to fetch attempt below
        try { saleorCheckout = await fetchSaleorCheckout(saleorCheckoutId); } catch { }
      }
    } else {
      try { saleorCheckout = await fetchSaleorCheckout(saleorCheckoutId); } catch (e: any) { logger.warn(`[Cart] Saleor fetch non-critical: ${e.message}`); }
      if (!saleorCheckout) needsRecreate = !!voucherCode; // checkout gone but voucher still stored
    }

    // Recreate if stale and we have a voucher (login required, so user exists)
    if (needsRecreate && voucherCode && cartRowId) {
      try {
        const { saleorGraphQLForShop } = await import('../services/payment/saleor-client.js');
        await saleorGraphQLForShop(`mutation DeleteCheckout($id: ID!){ checkoutDelete(id: $id){ errors{ message } } }`, { id: saleorCheckoutId }).catch(() => { });
      } catch { }
      try {
        const cartService = await import('../services/cart.service.js');
        const channel = RequestContextStore.get().channelSlug;
        const userId: string | undefined = (owner as any).id && (owner as any).type === 'user' ? (owner as any).id : undefined;
        const newRes = await cartService.createCheckoutWithLines(enrichedItems.map((it) => ({ variantId: it.variantId, quantity: it.quantity })), channel, userId);
        const newId = newRes.checkoutId;
        // Re-apply voucher (Saleor SSOT)
        const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../services/cart-service/queries.js');
        const { saleorGraphQLForShop } = await import('../services/payment/saleor-client.js');
        // Recreated checkout has no delivery method — ensure one before re-applying
        // so SHIPPING vouchers don't hit VOUCHER_NOT_APPLICABLE.
        const { ensureDeliveryMethodOnCheckout } = await import('../services/cart-service/ensure-delivery-method.service.js');
        await ensureDeliveryMethodOnCheckout(newId).catch((e: any) =>
          logger.warn(`[Cart] ensureDeliveryMethod after recreate non-critical: ${e.message}`),
        );
        const vRes: any = await saleorGraphQLForShop(CHECKOUT_ADD_PROMO_CODE_MUTATION, { checkoutId: newId, promoCode: voucherCode });
        {
          const checkout = vRes?.data?.checkoutAddPromoCode?.checkout;
          const vErrors = vRes?.data?.checkoutAddPromoCode?.errors;
          if (!vErrors || vErrors.length === 0) {
            // Persist the authoritative discount — 0 means the promo no longer
            // applies after the cart change, so the stored amount must follow.
            const newDiscount = Math.max(0, Number.parseFloat(String(checkout?.discount?.amount || '0')) || 0);
            await db.execute(sql`UPDATE carts SET voucher_discount_amount = ${String(newDiscount)}, updated_at = now() WHERE id = ${cartRowId}::uuid`);
          } else {
            logger.warn(`[Cart] Re-apply voucher after recreate failed: ${JSON.stringify(vErrors)}`);
            await db.execute(sql`UPDATE carts SET voucher_discount_amount = '0', updated_at = now() WHERE id = ${cartRowId}::uuid`);
          }
        }
        await db.execute(sql`UPDATE carts SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({ saleorCheckoutId: newId, saleorCheckoutFingerprint: currentFingerprint })}::jsonb, updated_at = now() WHERE id = ${cartRowId}::uuid`);
        saleorCheckout = await fetchSaleorCheckout(newId);
        // Refresh voucherCode/discount from new checkout below
      } catch (e: any) {
        logger.warn(`[Cart] Recreate checkout non-critical: ${e.message}`);
      }
    }
  }

  // ── Build response from SSOT ──────────────────────────────────────────────
  // If a Saleor checkout is reachable, its subtotal/discount/totalPrice are
  // authoritative. The final "total" displayed to the user mirrors exactly what
  // the payment gateway will charge: saleorTotalPrice - saleorShipping + nodeShipping.
  // Node NEVER recomputes discount — it only swaps the symbolic Saleor shipping
  // with the real Node logistics cost.
  let subtotal: number;
  let tax: number;
  let discountAmount: number;
  let retVoucherCode: string | null;
  let total: number;
  let isFreeShippingVoucher = false;

  if (saleorCheckout) {
    // Saleor is the SSOT for all prices.
    const saleorSubtotal = parseFloat(String(saleorCheckout.subtotalPrice?.gross?.amount || 0));
    const saleorTotalPrice = parseFloat(String(saleorCheckout.totalPrice?.gross?.amount || 0));
    const saleorShippingPrice = parseFloat(String(saleorCheckout.shippingPrice?.gross?.amount ?? 0));
    const saleorDiscountRaw = parseFloat(String(saleorCheckout.discount?.amount || 0));
    const saleorVoucherCode = saleorCheckout.voucherCode || voucherCode;

    subtotal = saleorSubtotal || localSubtotal + localTax;
    if (subtotal === 0) subtotal = localSubtotal + localTax;
    tax = 0;
    // Use Saleor's discount when it reports one; otherwise fall back to the
    // stored Saleor-captured amount (display-only, never used in gateway amount).
    discountAmount = saleorDiscountRaw > 0
      ? saleorDiscountRaw
      : Math.min(storedVoucherDiscount, subtotal);
    retVoucherCode = saleorVoucherCode;

    // Free-shipping voucher detection from Saleor (Saleor SSOT, not local DB).
    // Authoritative: checkout.voucher.type === 'SHIPPING' (VoucherTypeEnum). This
    // also covers combo vouchers that grant BOTH a monetary discount AND free
    // shipping, which the old heuristic (shippingPrice=0 && discount=0) missed.
    // Fallback: single-purpose shipping vouchers show shippingPrice=0 AND
    // discount.amount=0 in Saleor, so we keep the previous heuristic when the
    // permission-scoped `voucher` field is unavailable (null/undefined). We only
    // flag it when a voucherCode is present to avoid false positives from the
    // symbolic ₀ shipping method that is always used.
    const voucher = saleorCheckout?.voucher as
      | { type?: string; discountValueType?: string }
      | null
      | undefined;
    const voucherSaysFreeShipping: boolean = !!(
      voucher?.type === 'SHIPPING' || voucher?.discountValueType === 'SHIPPING'
    );
    const heuristicFreeShipping: boolean = !!(
      saleorVoucherCode && saleorShippingPrice === 0 && saleorDiscountRaw === 0
    );
    isFreeShippingVoucher = voucherSaysFreeShipping || heuristicFreeShipping;
    const effectiveShippingCost = isPostPaid ? 0 : (isFreeShippingVoucher ? 0 : rawShippingCost);

    // Mirror the exact payment gateway formula:
    // finalAmount = saleorTotalPrice - saleorShippingInTotal + actualShippingCost
    const saleorShippingInTotal = saleorShippingPrice; // symbolic ₀ in our setup
    total = Math.max(0, saleorTotalPrice - saleorShippingInTotal + effectiveShippingCost);
  } else {
    // No usable Saleor checkout — local calculation. Item prices are
    // authoritative for the subtotal; the voucher discount comes from the stored
    // Saleor-captured amount so a refresh (or in-progress item change) never
    // drops the discount to zero silently.
    subtotal = localSubtotal; // net
    tax = localTax;
    discountAmount = Math.min(storedVoucherDiscount, subtotal + localTax);
    retVoucherCode = voucherCode;
    const effectiveShippingCost = isPostPaid ? 0 : rawShippingCost;
    total = isPostPaid
      ? Math.max(0, subtotal + tax - discountAmount)
      : Math.max(0, subtotal + tax + effectiveShippingCost - discountAmount);
  }
  const shippingCost = isPostPaid ? 0 : (isFreeShippingVoucher ? 0 : rawShippingCost);

  return {
    data: {
      items: enrichedItems,
      email: meta.email || null,
      shippingAddress: address || null,
      deliveryMethod,
      availableShippingMethods,
      subtotal,
      tax,
      taxRate: appliedTaxRate || null,
      shippingCost,
      isPostPaid,
      discountAmount,
      voucherCode: retVoucherCode,
      isFreeShipping: isFreeShippingVoucher,
      total,
      currency,
      displayGrossPrices,
    },
  };
}

async function updateCartMetadata(
  cartId: string,
  patch: Record<string, any>,
  owner: CartOwner,
): Promise<any> {
  await db.execute(sql`
    UPDATE carts SET metadata = 
      CASE WHEN jsonb_typeof(metadata) = 'array' THEN '{}'::jsonb ELSE COALESCE(metadata, '{}'::jsonb) END
      || ${JSON.stringify(patch)}::jsonb, updated_at = now()
    WHERE id = ${cartId}::uuid
  `);
  return buildCartResponse(owner);
}

// Full cart payload (totals + discount + owner flags) shared by GET and every
// mutation endpoint so the frontend always receives an internally-consistent
// snapshot (total = subtotal - discount + shipping) after any cart change.
async function cartPayload(owner: CartOwner, message?: string, opts: { withShipping?: boolean } = {}): Promise<any> {
  const result = await buildCartResponse(owner, opts);
  return {
    ...result.data,
    isGuest: owner.type === "guest",
    userId: owner.type === "user" ? owner.id : undefined,
    ...(message ? { message } : {}),
  };
}

/**
 * GET /api/cart
 * Query: ?withShipping=true — only when caller needs live Amadast quote (payment delivery tab).
 * Without it, cart returns instantly with availableShippingMethods=[] so /cart page
 * never blocks on 4s Amadast polling.
 */
export async function getCart(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const owner = getOwner(req);
    const withShipping = req.query.withShipping === 'true' || req.query.withShipping === '1';
    res.json({ success: true, data: await cartPayload(owner, undefined, { withShipping }) });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/items
 */
export async function addItem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { variantId, quantity } = req.body;

    if (!variantId || quantity === undefined || quantity === null || quantity === "" || typeof quantity === "boolean")
      throw new ApiError(400, "variantId and quantity are required");
    const numQty = Number(quantity);
    if (!Number.isFinite(numQty) || numQty <= 0) throw new ApiError(400, "quantity must be positive");
    // Saleor requires whole-number quantities. Fractional values (0.1, 1.5…)
    // cause the Saleor checkout mutation to fail, which can leave the cart
    // metadata with a broken saleorCheckoutId, effectively locking the cart.
    if (!Number.isInteger(numQty)) {
      throw new ApiError(400, "quantity must be a whole number (e.g. 1, 2, 3)");
    }

    const owner = getOwner(req);
    const intQty = numQty;
    await cartLocalService.addItem(owner, variantId, intQty);

    // Sync live to Saleor-Rust if checkout exists
    const cartId = await getCartId(owner);
    if (cartId) {
      const metaRes = await db.execute(sql`SELECT metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1`);
      const chkId = (metaRes.rows[0] as any)?.metadata?.saleorCheckoutId;
      if (chkId) {
        try {
          const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');
          await SaleorGrpcService.addLines(chkId, [{ variantId, quantity: intQty }]);
        } catch (e: any) {
          logger.warn(`[CartSync] gRPC addLines sync non-critical: ${e.message}`);
        }
      }
    }

    res.json({
      success: true,
      data: await cartPayload(owner, "Item added to cart successfully", { withShipping: false }),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/cart/items/:variantId
 */
export async function updateItem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { variantId } = req.params;
    const { quantity } = req.body;

    if (quantity === undefined) throw new ApiError(400, "quantity is required");
    if (typeof variantId !== "string")
      throw new ApiError(400, "Invalid variantId parameter");
    if (typeof quantity === "boolean" || quantity === null || quantity === "") {
      throw new ApiError(400, "quantity must be a non-negative whole number (e.g. 0, 1, 2, 3)");
    }
    const numQty = Number(quantity);
    // Saleor requires whole-number quantities — reject fractional, negative, or non-finite values
    // before they can corrupt the Saleor checkout state stored in cart metadata.
    if (!Number.isFinite(numQty) || !Number.isInteger(numQty) || numQty < 0) {
      throw new ApiError(400, "quantity must be a non-negative whole number (e.g. 0, 1, 2, 3)");
    }

    const owner = getOwner(req);
    const validQty = numQty;
    await cartLocalService.updateItemQuantity(owner, variantId, validQty);

    // Sync live to Saleor-Rust if checkout exists
    const cartId = await getCartId(owner);
    if (cartId) {
      const metaRes = await db.execute(sql`SELECT metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1`);
      const chkId = (metaRes.rows[0] as any)?.metadata?.saleorCheckoutId;
      if (chkId) {
        try {
          const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');
          if (validQty <= 0) {
            await SaleorGrpcService.deleteLine(chkId, variantId);
          } else {
            await SaleorGrpcService.updateLine(chkId, variantId, validQty);
          }
        } catch (e: any) {
          logger.warn(`[CartSync] gRPC updateLine sync non-critical: ${e.message}`);
        }
      }
    }

    res.json({
      success: true,
      data: await cartPayload(owner, "Item quantity updated successfully", { withShipping: false }),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/cart/items/:variantId
 */
export async function removeItem(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { variantId } = req.params;

    if (typeof variantId !== "string")
      throw new ApiError(400, "Invalid variantId parameter");

    const owner = getOwner(req);
    await cartLocalService.removeItem(owner, variantId);

    // Sync live to Saleor-Rust if checkout exists
    const cartId = await getCartId(owner);
    if (cartId) {
      const metaRes = await db.execute(sql`SELECT metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1`);
      const chkId = (metaRes.rows[0] as any)?.metadata?.saleorCheckoutId;
      if (chkId) {
        try {
          const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');
          await SaleorGrpcService.deleteLine(chkId, variantId);
        } catch (e: any) {
          logger.warn(`[CartSync] gRPC deleteLine sync non-critical: ${e.message}`);
        }
      }
    }

    res.json({
      success: true,
      data: await cartPayload(owner, "Item removed from cart successfully", { withShipping: false }),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/checkout — authenticated users only
 * Pushes local cart to Saleor in one mutation, then clears local cart.
 */
export async function checkout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.userId;
    if (!userId)
      throw new ApiError(401, "Authentication required for checkout");

    const userRes = await db.execute(sql`SELECT is_verified, saleor_id, email FROM users WHERE id = ${userId}::uuid LIMIT 1`);
    if (userRes.rows.length === 0 || !userRes.rows[0]!.is_verified) {
      throw new ApiError(403, "Phone number verification (OTP) is required before checkout");
    }

    // Synchronous User Sync — if user has no saleor_id yet, create it inline before
    // proceeding. This replaces the old lazy/queue approach which caused UI stalls
    // ("checkout_creating" polling loops). We call ensureSaleorCustomer directly so
    // the user's Saleor profile exists before any checkout object is created in Saleor.
    if (!userRes.rows[0]!.saleor_id) {
      try {
        const { ensureSaleorCustomer } = await import('../services/saleor-user.service.js');
        const saleorUser = await ensureSaleorCustomer(userId);
        if (!saleorUser?.saleorUserId) {
          throw new Error('ensureSaleorCustomer returned empty id');
        }
        await db.execute(sql`
          UPDATE users SET saleor_id = ${saleorUser.saleorUserId} WHERE id = ${userId}::uuid
        `);
        logger.info(`[CartCheckout] Synced Saleor customer ${saleorUser.saleorUserId} for user ${userId}`);
      } catch (syncErr: any) {
        logger.error(`[CartCheckout] Saleor user sync failed for ${userId}: ${syncErr.message}`);
        res.status(503).json({ error: 'Failed to prepare checkout profile. Please try again.' });
        return;
      }
    }

    // Snapshot cart items inside transaction, but keep enrichment outside the lock.
    const { cartItems, channel, cartId } = await db.transaction(async (tx) => {
      const lockResult = await tx.execute(
        sql`SELECT * FROM carts WHERE user_id = ${userId} LIMIT 1 FOR UPDATE`,
      );
      if (lockResult.rows.length === 0)
        throw new ApiError(400, "Cart not found");

      const cart = lockResult.rows[0] as any;
      const cartItems: SchemaCartItem[] = Array.isArray(cart.items)
        ? cart.items
        : [];
      if (cartItems.length === 0) throw new ApiError(400, "Cart is empty");
      const checkoutChannel = (req.body.channel as string) || getDefaultChannel();

      return { cartItems, channel: checkoutChannel, cartId: cart.id };
    });

    const enrichedItems = (await cartLocalService.enrichCartItems(
      cartItems,
    )) as EnrichedCartItem[];
    const lines = enrichedItems.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
    }));

    // Create Saleor checkout (outside transaction)
    const checkoutResult = await createSaleorCheckout(userId, lines, channel);

    // Do NOT clear cart yet! Just save the newly created checkout ID into cart metadata
    // so it can be reused for coupons and the upcoming payment phase.
    await db
      .update(carts)
      .set({
        metadata: sql`jsonb_set(COALESCE(metadata, '{}'::jsonb), '{saleorCheckoutId}', ${JSON.stringify(checkoutResult.checkoutId)}::jsonb)`,
        updatedAt: new Date()
      })
      .where(eq(carts.id, cartId));

    res.json({
      success: true,
      data: {
        message: "Checkout created successfully",
        checkoutId: checkoutResult.checkoutId,
        itemsCount: enrichedItems.length,
        cart: checkoutResult.cart,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/guest-checkout — guests only
 * Pushes guest local cart to Saleor, clears local cart, clears cookie.
 */
export async function guestCheckout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const guestId = req.guestId;
    if (!guestId)
      throw new ApiError(
        400,
        "No active cart found. Please add items to cart first.",
      );

    const { cartItems, channel, cartId } = await db.transaction(async (tx) => {
      const lockResult = await tx.execute(
        sql`SELECT * FROM carts WHERE guest_id = ${guestId} LIMIT 1 FOR UPDATE`,
      );
      if (lockResult.rows.length === 0)
        throw new ApiError(400, "Cart not found");

      const cart = lockResult.rows[0] as any;
      const cartItems: SchemaCartItem[] = Array.isArray(cart.items)
        ? cart.items
        : [];
      if (cartItems.length === 0) throw new ApiError(400, "Cart is empty");
      const checkoutChannel = (req.body.channel as string) || getDefaultChannel();

      return { cartItems, channel: checkoutChannel, cartId: cart.id };
    });

    const enrichedItems = (await cartLocalService.enrichCartItems(
      cartItems,
    )) as EnrichedCartItem[];
    const lines = enrichedItems.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
    }));

    const checkoutResult = await createSaleorCheckout(
      undefined,
      lines,
      channel,
    );

    // Only clear cart AFTER successful Saleor checkout
    await db
      .update(carts)
      .set({ items: [], updatedAt: new Date() })
      .where(eq(carts.id, cartId));
    clearGuestCookie(res);

    res.json({
      success: true,
      data: {
        message: "Guest checkout ready",
        checkoutId: checkoutResult.checkoutId,
        itemsCount: enrichedItems.length,
        cart: checkoutResult.cart,
        nextStep: "Proceed to payment on frontend",
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/migrate — merge guest cart into user cart after login
 */
export async function migrateGuestCart(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new ApiError(401, "Authentication required");

    // Only trust the httpOnly guestSessionId cookie resolved by optionalAuthMiddleware.
    // Never accept req.body.guestId, which would allow an authenticated user to
    // hijack and delete another guest's cart (IDOR).
    const guestId = req.guestId;
    if (!guestId) {
      res.json({
        success: true,
        data: { message: "No guest cart to migrate", migratedItemsCount: 0 },
      });
      return;
    }

    const count = await cartLocalService.mergeGuestCartToUser(userId, guestId);
    clearGuestCookie(res);

    res.json({
      success: true,
      data: {
        message: "Guest cart migrated successfully",
        migratedItemsCount: count,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function createSaleorCheckout(
  userId: string | undefined,
  lines: Array<{ variantId: string; quantity: number }>,
  channel = getDefaultChannel(),
): Promise<CheckoutResult> {
  try {
    logger.info(
      `[CartUnified] Creating Saleor checkout via high-performance gRPC bridge (${lines.length} lines, channel: ${channel})`,
    );

    let customerEmail = '';
    if (userId) {
      try {
        const { ensureSaleorCustomer } = await import('../services/saleor-user.service.js');
        const saleorUser = await ensureSaleorCustomer(userId);
        if (saleorUser?.email) customerEmail = saleorUser.email;
      } catch (err: any) {
        logger.warn(`[CartUnified] Customer pre-sync warning: ${err.message}`);
      }
    }

    // Try gRPC bridge first (sub-millisecond, atomic)
    try {
      const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');
      const grpcCheckout = await SaleorGrpcService.createCheckout(channel, customerEmail, lines);
      logger.info(`[CartUnified] Created Saleor checkout via gRPC: ${grpcCheckout.id}`);
      return {
        checkoutId: grpcCheckout.id,
        cart: {
          id: grpcCheckout.id,
          token: grpcCheckout.id,
          totalPrice: grpcCheckout.total,
          lines: grpcCheckout.lines,
        },
      };
    } catch (grpcErr: any) {
      logger.warn(`[CartUnified] gRPC bridge fallback to GraphQL: ${grpcErr.message}`);
    }

    const cartService = await import("../services/cart.service.js");
    const result = await cartService.createCheckoutWithLines(
      lines,
      channel,
      userId,
    );
    logger.info(`[CartUnified] Created Saleor checkout via GraphQL ${result.checkoutId}`);
    return { checkoutId: result.checkoutId, cart: result.cart };
  } catch (error: any) {
    logger.error(
      `[CartUnified] Failed to create Saleor checkout: ${error.message}`,
    );
    throw new ApiError(500, "Failed to create checkout");
  }
}

/**
 * POST /api/cart/shipping-address — Save shipping address to cart metadata
 */
export async function setShippingAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { address } = req.body;
    if (!address) throw new ApiError(400, "address is required");

    const owner = getOwner(req);
    const cartId = await getCartId(owner);
    if (!cartId) throw new ApiError(400, "No cart found");

    const result = await updateCartMetadata(
      cartId,
      { shippingAddress: address },
      owner,
    );
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/delivery-method — Save delivery method to cart metadata
 */
export async function setDeliveryMethod(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { deliveryMethodId } = req.body;
    if (!deliveryMethodId)
      throw new ApiError(400, "deliveryMethodId is required");

    const owner = getOwner(req);
    const cartId = await getCartId(owner);
    if (!cartId) throw new ApiError(400, "No cart found");

    const { shippingEngine } = await import('../services/logistics/shipping.gateway.js');

    // Load cart metadata safely — guard against corrupt array-type jsonb
    const enrichedItems = await cartLocalService.getCartItemsEnriched(owner);
    const metaResult = await db.execute(sql`
      SELECT metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1
    `);
    const rawMeta = (metaResult.rows[0] as any)?.metadata;
    // If metadata stored as a jsonb array (legacy corrupt state), treat as {}
    const meta = (rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta))
      ? rawMeta
      : {};

    let subtotal = 0;
    for (const item of enrichedItems as EnrichedCartItem[]) {
      const qty = item.quantity || 1;
      const { net } = computeLinePricing(item.product?.price || 0, item.product?.tax);
      subtotal += net * qty;
    }

    const totalWeightGrams = enrichedItems.reduce((sum, item: any) => {
      const qty = item.quantity || 1;
      const weight = (item.product as any)?.weightGrams || (item.product as any)?.weight || 100;
      return sum + (weight * qty);
    }, 0);

    const cartInfo = {
      cartId,
      items: enrichedItems,
      subtotal,
      totalWeightGrams
    };

    const address = meta.shippingAddress || undefined;
    const availableMethodsData = await shippingEngine.getAvailableMethods(cartInfo, address);

    logger.info(`[Cart] setDeliveryMethod: requested=${deliveryMethodId}, available=[${availableMethodsData.map((m: any) => m.id).join(',')}], hasAddress=${!!address}`);

    let selectedProvider = availableMethodsData.find((m: any) => m.id === deliveryMethodId);

    // Fallback: if address is missing or method filtered out by address, retry without address
    // restriction so users can select any carrier before entering address  
    if (!selectedProvider) {
      const allMethodsData = await shippingEngine.getAvailableMethods(cartInfo, undefined);
      selectedProvider = allMethodsData.find((m: any) => m.id === deliveryMethodId);
      if (selectedProvider) {
        logger.info(`[Cart] setDeliveryMethod: '${deliveryMethodId}' found via address-unrestricted fallback`);
      }
    }

    if (!selectedProvider) {
      logger.warn(`[Cart] setDeliveryMethod: '${deliveryMethodId}' not found. Available: ${availableMethodsData.map((m: any) => m.id).join(',')}`);
      throw new ApiError(400, `روش ارسال انتخاب‌شده معتبر نیست. لطفاً یکی از روش‌های موجود را انتخاب کنید.`);
    }

    const method = {
      id: selectedProvider.id,
      name: selectedProvider.name,
      price: { amount: selectedProvider.price.price },
      isPostPaid: selectedProvider.price.isPostPaid
    };

    const result = await updateCartMetadata(
      cartId,
      { deliveryMethod: method },
      owner,
    );
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/email — Save email to cart metadata
 */
export async function setEmail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email } = req.body;
    if (!email) throw new ApiError(400, "email is required");

    const owner = getOwner(req);
    const cartId = await getCartId(owner);
    if (!cartId) throw new ApiError(400, "No cart found");

    const result = await updateCartMetadata(cartId, { email }, owner);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/clear — Clear all items from cart
 */
export async function clearCart(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const owner = getOwner(req);
    await cartLocalService.clearCart(owner);
    res.json({ success: true, data: { items: [], message: "Cart cleared" } });
  } catch (error) {
    next(error);
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// VOUCHER / PROMO-CODE (Saleor checkout-backed, zero extra DB load on list ops)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * POST /api/cart/voucher
 * Body: { promoCode: string }
 *
 * Flow:
 *  1. Ensure a Saleor checkout is warm (create if missing — same as /warm-checkout)
 *  2. Call checkoutAddPromoCode mutation
 *  3. If Saleor accepts, persist code + discount to carts row (columns added in
 *     migration 0014_voucher_discount).
 *  4. Return updated cart response so the UI can re-render totals immediately.
 *
 * No new table is queried on the hot GET /cart path — discount is returned
 * as part of buildCartResponse by reading the carts.voucher_* columns.
 */
export async function applyVoucher(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { promoCode } = req.body as { promoCode?: string };
    if (!promoCode || typeof promoCode !== 'string' || promoCode.trim() === '') {
      throw new ApiError(400, 'promoCode is required');
    }
    if (!req.user?.userId) throw new ApiError(401, 'برای اعمال کد تخفیف ابتدا وارد شوید');
    const code = promoCode.trim();

    const owner = getOwner(req);
    const cartId = await getCartId(owner);
    if (!cartId) throw new ApiError(400, 'No cart found');

    // 1. Ensure or get active Saleor checkoutId
    const metaResult = await db.execute(sql`
      SELECT metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1
    `);
    const meta = (metaResult.rows[0] as any)?.metadata || {};
    let checkoutId: string = meta.saleorCheckoutId || '';

    const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');

    if (!checkoutId) {
      const items = (await cartLocalService.getCartItemsEnriched(owner)) as EnrichedCartItem[];
      if (items.length === 0) throw new ApiError(400, 'سبد خرید خالی است');

      const lines = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }));
      const channel = getDefaultChannel();
      let customerEmail = '';
      try {
        const { ensureSaleorCustomer } = await import('../services/saleor-user.service.js');
        const saleorUser = await ensureSaleorCustomer(req.user.userId);
        if (saleorUser?.email) customerEmail = saleorUser.email;
      } catch (err: any) {
        logger.warn(`[CartVoucher] Customer email resolve warning: ${err.message}`);
      }

      const created = await SaleorGrpcService.createCheckout(channel, customerEmail, lines);
      checkoutId = created.id;

      await db.execute(sql`
        UPDATE carts
        SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({ saleorCheckoutId: checkoutId })}::jsonb,
            updated_at = now()
        WHERE id = ${cartId}::uuid
      `);
    }

    // 2. Apply voucher directly via high-speed gRPC
    let voucherRes;
    try {
      voucherRes = await SaleorGrpcService.applyVoucher(checkoutId, code);
    } catch (err: any) {
      const msg = err.message || '';
      if (msg.includes('ALREADY_USED') || msg.includes('already used')) {
        res.status(422).json({ success: false, error: 'این کد تخفیف قبلاً توسط شما استفاده شده است.' });
        return;
      }
      if (msg.includes('NOT_APPLICABLE') || msg.includes('Minimum spend')) {
        res.status(422).json({ success: false, error: 'این کد تخفیف برای سبد خرید شما قابل اعمال نیست یا به حداقل مبلغ خرید نرسیده است.' });
        return;
      }
      if (msg.includes('RecordNotFound') || msg.includes('NOT_FOUND') || msg.includes('not found')) {
        res.status(422).json({ success: false, error: 'کد تخفیف معتبر نیست یا منقضی شده است.' });
        return;
      }
      if (msg.includes('usage limit')) {
        res.status(422).json({ success: false, error: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.' });
        return;
      }
      throw err;
    }

    const discountAmount = parseFloat(voucherRes.amount || '0');
    const voucherType = voucherRes.voucherType === 'shipping' ? 'FREE_SHIPPING' : 'VOUCHER';
    const isFreeShipping = voucherType === 'FREE_SHIPPING';

    // Update cart metadata
    await db.execute(sql`
      UPDATE carts
      SET voucher_code = ${code},
          voucher_discount_amount = ${discountAmount.toString()},
          voucher_discount_type = ${voucherType},
          updated_at = now()
      WHERE id = ${cartId}::uuid
    `);

    const result = await buildCartResponse(owner);
    const successMsg = isFreeShipping
      ? `کد تخفیف ${code} اعمال شد — ارسال رایگان`
      : `کد تخفیف ${code} با موفقیت اعمال شد`;

    res.json({
      success: true,
      data: {
        ...result.data,
        voucherCode: code,
        discountAmount,
        voucherType,
        isFreeShipping,
        message: successMsg,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/cart/voucher
 *
 * Removes the active voucher from both Saleor checkout and the local cart row.
 */
export async function removeVoucher(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user?.userId) throw new ApiError(401, 'برای حذف کد تخفیف ابتدا وارد شوید');
    const owner = getOwner(req);
    const cartId = await getCartId(owner);
    if (!cartId) throw new ApiError(400, 'No cart found');

    const cartRow = await db.execute(sql`
      SELECT voucher_code, metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1
    `);
    const row = cartRow.rows[0] as any;
    const meta = row?.metadata || {};
    const checkoutId: string = meta.saleorCheckoutId || '';

    if (checkoutId) {
      try {
        const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        let checkoutToken: string | null = UUID_RE.test(checkoutId) ? checkoutId : null;
        if (!checkoutToken && checkoutId.includes(':')) {
          const part = checkoutId.split(':').pop() || '';
          if (UUID_RE.test(part)) checkoutToken = part;
        }
        if (!checkoutToken) {
          const decoded = Buffer.from(checkoutId, 'base64').toString('utf8');
          const part = decoded.includes(':') ? decoded.split(':').pop() || '' : decoded;
          if (UUID_RE.test(part)) checkoutToken = part;
        }
        if (checkoutToken) {
          const { saleorDbForContext } = await import('../config/saleor-db.js');
          const sDb = saleorDbForContext();
          await sDb.execute(sql`
            DELETE FROM discount_checkoutlinediscount
            WHERE line_id IN (SELECT id FROM checkout_checkoutline WHERE checkout_id = ${checkoutToken}::uuid)
              AND type = 'voucher';
            DELETE FROM discount_checkoutdiscount
            WHERE checkout_id = ${checkoutToken}::uuid AND type = 'voucher';
            UPDATE checkout_checkout
            SET voucher_code = NULL, last_change = now()
            WHERE token = ${checkoutToken}::uuid;
          `);
          // Trigger saleor-rust to recompute totals cleanly after voucher removal.
          const { SaleorGrpcService } = await import('../services/saleor-grpc.service.js');
          await SaleorGrpcService.getCheckout(checkoutToken).catch(() => {});
        }
      } catch (e: any) {
        logger.warn(`[CartVoucher] Remove voucher DB non-critical: ${e.message}`);
      }
    }

    await db.execute(sql`
      UPDATE carts
      SET voucher_code = NULL,
          voucher_discount_amount = '0',
          voucher_discount_type = NULL,
          updated_at = now()
      WHERE id = ${cartId}::uuid
    `);

    const result = await buildCartResponse(owner);
    res.json({ success: true, data: { ...result.data, message: 'Discount code removed' } });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/warm-checkout
 *
 * Pre-warms a Saleor checkout while the user is on the address/delivery step.
 * Frontend fires this as fire-and-forget (no await on the response) as soon
 * as the checkout page loads or when the delivery method is confirmed.
 *
 * When /payments/checkout runs later it will find cartMeta.saleorCheckoutId
 * already set and skip the createCheckoutWithLines call (~600ms saved).
 *
 * Idempotent: if a checkoutId is already stored and still valid, returns it
 * immediately without hitting Saleor again.
 */
export async function warmCheckout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new ApiError(401, "Authentication required");

    // Read cart + existing saleorCheckoutId in one query
    const cartResult = await db.execute(sql`
      SELECT id, items, metadata FROM carts WHERE user_id = ${userId}::uuid LIMIT 1
    `);
    if (cartResult.rows.length === 0) {
      res.json({ success: true, data: { warmed: false, reason: "no_cart" } });
      return;
    }
    const cart = cartResult.rows[0] as any;
    const meta = cart.metadata || {};

    // Already warm — return immediately
    if (meta.saleorCheckoutId) {
      res.json({ success: true, data: { warmed: false, reason: "already_warm", checkoutId: meta.saleorCheckoutId } });
      return;
    }

    const items: SchemaCartItem[] = Array.isArray(cart.items) ? cart.items : [];
    if (items.length === 0) {
      res.json({ success: true, data: { warmed: false, reason: "empty_cart" } });
      return;
    }

    // Respond immediately so the frontend doesn't wait — actual Saleor work
    // runs in the background. The client receives 202 Accepted instantly.
    res.status(202).json({ success: true, data: { warmed: true, status: "warming" } });

    // Background: enrich + create Saleor checkout + save checkoutId
    (async () => {
      try {
        const { enrichCartItems } = await import("../services/cartLocal.service.js");
        const enrichedItems = await enrichCartItems(items) as EnrichedCartItem[];
        const lines = enrichedItems
          .filter((it) => it.variantId)
          .map((it) => ({ variantId: it.variantId, quantity: it.quantity }));

        if (lines.length === 0) return;

        const channel = getDefaultChannel();
        const cartService = await import("../services/cart.service.js");
        const result = await cartService.createCheckoutWithLines(lines, channel, userId);

        await db.execute(sql`
          UPDATE carts
          SET metadata = jsonb_set(COALESCE(metadata, '{}'::jsonb), '{saleorCheckoutId}', ${JSON.stringify(result.checkoutId)}::jsonb),
              updated_at = now()
          WHERE user_id = ${userId}::uuid
        `);
        logger.info(`[WarmCheckout] Pre-warmed checkout ${result.checkoutId} for user ${userId}`);
      } catch (err: any) {
        // Non-critical — payment flow will create checkout on-demand if this failed
        logger.warn(`[WarmCheckout] Background warm failed for user ${userId}: ${err.message}`);
      }
    })();
  } catch (error) {
    next(error);
  }
}
