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

  // Helper to fetch Saleor checkout
  const fetchSaleorCheckout = async (id: string) => {
    const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
    const { getSecret } = await import('../services/secret-store.service.js');
    const { GET_CART_QUERY } = await import('../services/cart-service/queries.js');
    const url = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
    const tok = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
    if (!tok) return null;
    const res: any = await saleorGraphQLWithRetry(GET_CART_QUERY, { id }, url, tok);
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
        const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
        const { getSecret } = await import('../services/secret-store.service.js');
        const url = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
        const tok = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
        if (tok) {
          await saleorGraphQLWithRetry(`mutation DeleteCheckout($id: ID!){ checkoutDelete(id: $id){ errors{ message } } }`, { id: saleorCheckoutId }, url, tok).catch(() => { });
        }
      } catch { }
      try {
        const cartService = await import('../services/cart.service.js');
        const { RequestContextStore } = await import('../core/request-context.js');
        const channel = RequestContextStore.get().channelSlug;
        const userId: string | undefined = (owner as any).id && (owner as any).type === 'user' ? (owner as any).id : undefined;
        const newRes = await cartService.createCheckoutWithLines(enrichedItems.map((it) => ({ variantId: it.variantId, quantity: it.quantity })), channel, userId);
        const newId = newRes.checkoutId;
        // Re-apply voucher (Saleor SSOT)
        const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../services/cart-service/queries.js');
        const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
        const { getSecret } = await import('../services/secret-store.service.js');
        const url = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
        const tok = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
        if (tok) {
          // Recreated checkout has no delivery method — ensure one before re-applying
          // so SHIPPING vouchers don't hit VOUCHER_NOT_APPLICABLE.
          const { ensureDeliveryMethodOnCheckout } = await import('../services/cart-service/ensure-delivery-method.service.js');
          await ensureDeliveryMethodOnCheckout(newId).catch((e: any) =>
            logger.warn(`[Cart] ensureDeliveryMethod after recreate non-critical: ${e.message}`),
          );
          const vRes: any = await saleorGraphQLWithRetry(CHECKOUT_ADD_PROMO_CODE_MUTATION, { checkoutId: newId, promoCode: voucherCode }, url, tok);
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

    if (!variantId || !quantity)
      throw new ApiError(400, "variantId and quantity are required");
    if (quantity <= 0) throw new ApiError(400, "quantity must be positive");
    // Saleor requires whole-number quantities. Fractional values (0.1, 1.5…)
    // cause the Saleor checkout mutation to fail, which can leave the cart
    // metadata with a broken saleorCheckoutId, effectively locking the cart.
    if (!Number.isInteger(Number(quantity))) {
      throw new ApiError(400, "quantity must be a whole number (e.g. 1, 2, 3)");
    }

    const owner = getOwner(req);
    await cartLocalService.addItem(owner, variantId, Math.floor(Number(quantity)));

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
    // Saleor requires whole-number quantities — reject fractional values
    // before they can corrupt the Saleor checkout state stored in cart metadata.
    if (Number(quantity) > 0 && !Number.isInteger(Number(quantity))) {
      throw new ApiError(400, "quantity must be a whole number (e.g. 1, 2, 3)");
    }

    const owner = getOwner(req);
    await cartLocalService.updateItemQuantity(
      owner,
      variantId,
      Number(quantity) > 0 ? Math.floor(Number(quantity)) : Number(quantity),
    );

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

    const guestId = req.guestId || (req.body.guestId as string | undefined);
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
      `[CartUnified] Creating Saleor checkout with ${lines.length} lines`,
    );
    const cartService = await import("../services/cart.service.js");
    const result = await cartService.createCheckoutWithLines(
      lines,
      channel,
      userId,
    );
    logger.info(`[CartUnified] Created Saleor checkout ${result.checkoutId}`);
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
    const code = promoCode.trim(); // preserve original case — Saleor voucher codes are case-sensitive

    const owner = getOwner(req);
    const cartId = await getCartId(owner);
    if (!cartId) throw new ApiError(400, 'No cart found');

    // ── Warm checkout (idempotent) ──────────────────────────────────────────
    // We need a Saleor checkoutId to call checkoutAddPromoCode.
    const metaResult = await db.execute(sql`
      SELECT metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1
    `);
    const meta = (metaResult.rows[0] as any)?.metadata || {};
    let checkoutId: string = meta.saleorCheckoutId || '';

    // Fingerprint helper: stable string of variantId:qty sorted, stored alongside checkoutId
    const fingerprintFor = (items: EnrichedCartItem[]) => items.map((it) => `${it.variantId}:${it.quantity || 1}`).sort().join('|');

    if (!checkoutId) {
      const items = await cartLocalService.getCartItemsEnriched(owner) as EnrichedCartItem[];
      if (items.length === 0) throw new ApiError(400, 'Cart is empty');

      const lines = items.map((it) => ({ variantId: it.variantId, quantity: it.quantity }));
      const channel = getDefaultChannel();
      const cartSvc = await import('../services/cart.service.js');
      let result: any;
      try {
        result = await cartSvc.createCheckoutWithLines(lines, channel, owner.type === 'user' ? owner.id : undefined);
      } catch (checkoutErr: any) {
        const msg = String(checkoutErr?.message || '');
        if (/insufficient|INSUFFICIENT_STOCK|not enough stock|QUANTITY_GREATER_THAN_LIMIT/i.test(msg)) {
          throw new ApiError(409, 'موجودی یک یا چند کالا تغییر کرده است. لطفاً سبد خرید را رفرش کنید.');
        }
        logger.error(`[CartVoucher] createCheckoutWithLines failed: ${msg}`);
        throw new ApiError(502, `خطا در ایجاد checkout از Saleor: ${msg}`);
      }
      checkoutId = result.checkoutId;
      const fp = fingerprintFor(items);

      // Persist checkoutId + fingerprint together
      await db.execute(sql`
        UPDATE carts
        SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({ saleorCheckoutId: checkoutId, saleorCheckoutFingerprint: fp })}::jsonb,
            updated_at = now()
        WHERE id = ${cartId}::uuid
      `);
    } else {
      // Enterprise: fingerprint check before touching Saleor. If cart lines changed since
      // checkout was warmed, checkout is stale → 20% on 21M vs 5.4M = 76% bug.
      // No hardcode: generic for any voucher/cart.
      try {
        const currentItems = await cartLocalService.getCartItemsEnriched(owner) as EnrichedCartItem[];
        const currentFp = fingerprintFor(currentItems);
        const storedFp = (meta as any)?.saleorCheckoutFingerprint as string | undefined;

        let isStale = false;
        if (storedFp) {
          isStale = storedFp !== currentFp;
          if (isStale) logger.warn(`[CartVoucher] Fingerprint mismatch: stored=${storedFp} vs current=${currentFp}, checkout ${checkoutId} stale`);
        } else {
          // Legacy checkout without fingerprint — fallback to Saleor line fetch
          const { GET_CART_QUERY: _GET } = await import('../services/cart-service/queries.js');
          const { getSecret: _getSecret } = await import('../services/secret-store.service.js');
          const _saleorUrl = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
          const _token = _getSecret('SALEOR_ADMIN_AUTH_TOKEN');
          if (_token && currentItems.length > 0) {
            const chkRes: any = await (await import('../services/payment/saleor-client.js')).saleorGraphQLWithRetry(_GET, { id: checkoutId }, _saleorUrl, _token);
            const saleorLines: any[] = chkRes?.data?.checkout?.lines || [];
            const expectedLines = currentItems.map((it) => ({ variantId: it.variantId, quantity: it.quantity }));
            isStale = saleorLines.length !== expectedLines.length || saleorLines.some((sl: any, idx: number) => {
              const exp: any = expectedLines[idx];
              if (!exp) return true;
              const saleorVariantId = String(sl.variant?.id || '');
              return (!saleorVariantId.endsWith(String(exp.variantId)) && saleorVariantId !== String(exp.variantId)) || sl.quantity !== exp.quantity;
            });
            if (isStale) logger.warn(`[CartVoucher] Saleor lines stale (${saleorLines.length} vs ${expectedLines.length}), will recreate`);
          }
        }

        if (isStale) {
          // Prefer checkoutLinesUpdate (1 mutation) but fallback to delete+create is simpler and
          // guarantees voucher state is clean. Use delete+create as suggested.
          try {
            const { saleorGraphQLWithRetry: _sgr2 } = await import('../services/payment/saleor-client.js');
            const { getSecret: _gs2 } = await import('../services/secret-store.service.js');
            const _url2 = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
            const _tok2 = _gs2('SALEOR_ADMIN_AUTH_TOKEN');
            if (_tok2) {
              await _sgr2(`mutation DeleteCheckout($id: ID!){ checkoutDelete(id: $id){ errors{ message } } }`, { id: checkoutId }, _url2, _tok2).catch(() => { });
            }
          } catch { }
          const cartSvc2 = await import('../services/cart.service.js');
          const expectedLines = currentItems.map((it) => ({ variantId: it.variantId, quantity: it.quantity }));
          const newRes = await cartSvc2.createCheckoutWithLines(expectedLines, getDefaultChannel(), owner.type === 'user' ? owner.id : undefined);
          checkoutId = newRes.checkoutId;
          const newFp = fingerprintFor(currentItems);
          await db.execute(sql`
            UPDATE carts SET metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({ saleorCheckoutId: checkoutId, saleorCheckoutFingerprint: newFp })}::jsonb, updated_at = now() WHERE id = ${cartId}::uuid
          `);
        }
      } catch (e: any) {
        logger.warn(`[CartVoucher] Checkout sync non-critical: ${e.message}`);
      }
    }

    // ── Pre-condition: Saleor applies SHIPPING vouchers only when the checkout
    // has a delivery method selected. The user applies vouchers from the cart page
    // (before checkout steps), so the checkout may have no delivery method yet.
    // Ensure one is set (idempotent, symbolic 0-priced method preferred) so
    // checkoutAddPromoCode does not raise VOUCHER_NOT_APPLICABLE. This satisfies
    // Saleor's precondition only — Node adds no discount logic here, and the real
    // logistics cost is applied later in payment.checkout.controller.ts.
    const { ensureDeliveryMethodOnCheckout } = await import('../services/cart-service/ensure-delivery-method.service.js');
    await ensureDeliveryMethodOnCheckout(checkoutId).catch((e: any) =>
      logger.warn(`[CartVoucher] ensureDeliveryMethod pre-set non-critical: ${e.message}`),
    );

    // ── Call Saleor ─────────────────────────────────────────────────────────
    const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
    const { getSecret } = await import('../services/secret-store.service.js');
    const { CHECKOUT_ADD_PROMO_CODE_MUTATION } = await import('../services/cart-service/queries.js');

    const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
    const token = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
    if (!token) throw new ApiError(503, 'Saleor is not configured');

    const gqlRes = await saleorGraphQLWithRetry(
      CHECKOUT_ADD_PROMO_CODE_MUTATION,
      { checkoutId, promoCode: code },
      SALEOR_API_URL,
      token,
    );

    // GraphQL-level errors (HTTP 200 but Saleor returned errors array)
    if (gqlRes?.errors && gqlRes.errors.length > 0) {
      logger.error(`[CartVoucher] Saleor GraphQL errors:`, JSON.stringify(gqlRes.errors));
      const msg = gqlRes.errors[0]?.message || 'خطا در ارتباط با درگاه تخفیف';
      res.status(422).json({ success: false, error: msg });
      return;
    }

    const errors = gqlRes?.data?.checkoutAddPromoCode?.errors;
    if (errors && errors.length > 0) {
      const firstCode = errors[0]?.code;
      // Map Saleor error codes to user-friendly Persian messages
      const MSG: Record<string, string> = {
        INVALID: 'کد تخفیف وارد شده معتبر نیست.',
        VOUCHER_NOT_APPLICABLE: 'این کد تخفیف برای سبد خرید شما قابل اعمال نیست.',
        NOT_FOUND: 'کد تخفیف یافت نشد.',
        UNIQUE: 'این کد تخفیف قبلاً اعمال شده است.',
      };
      const message = MSG[firstCode] || errors[0]?.message || 'کد تخفیف معتبر نیست.';
      res.status(422).json({ success: false, error: message, saleorErrors: errors });
      return;
    }

    const checkout = gqlRes?.data?.checkoutAddPromoCode?.checkout;
    if (!checkout) throw new ApiError(500, 'Unexpected Saleor response');

    const discountAmount = parseFloat(String(checkout.discount?.amount || 0));
    const voucherCode = checkout.voucherCode || code;

    // Detect FREE_SHIPPING directly from the Saleor voucher object (authoritative):
    // voucher.type === 'SHIPPING' covers both single-purpose shipping vouchers and
    // combo "discount + free shipping" vouchers. Fallback to the heuristic
    // (discount 0 && shipping 0) only when the permission-scoped `voucher` field is
    // unavailable (null/undefined).
    const voucher = checkout?.voucher as
      | { type?: string; discountValueType?: string }
      | null
      | undefined;
    const saleorShippingPrice = parseFloat(String(checkout.shippingPrice?.gross?.amount ?? -1));
    const voucherSaysFreeShipping = !!(voucher?.type === 'SHIPPING' || voucher?.discountValueType === 'SHIPPING');
    const heuristicFreeShipping = discountAmount === 0 && saleorShippingPrice === 0 && !!voucherCode;
    const isFreeShipping = voucherSaysFreeShipping || heuristicFreeShipping;
    const voucherType = isFreeShipping ? 'FREE_SHIPPING' : 'VOUCHER';

    // ── Persist to local cart row (columns from migration 0014) ─────────────
    await db.execute(sql`
      UPDATE carts
      SET voucher_code = ${voucherCode},
          voucher_discount_amount = ${discountAmount.toString()},
          voucher_discount_type = ${voucherType},
          updated_at = now()
      WHERE id = ${cartId}::uuid
    `);

    const result = await buildCartResponse(owner);
    const successMsg = isFreeShipping
      ? `کد تخفیف ${voucherCode} اعمال شد — ارسال رایگان`
      : `کد تخفیف ${voucherCode} با موفقیت اعمال شد`;

    res.json({
      success: true,
      data: {
        ...result.data,
        voucherCode,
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

    // Read current voucher + checkoutId
    const cartRow = await db.execute(sql`
      SELECT voucher_code, metadata FROM carts WHERE id = ${cartId}::uuid LIMIT 1
    `);
    const row = cartRow.rows[0] as any;
    const voucherCode = row?.voucher_code;
    const meta = row?.metadata || {};
    const checkoutId: string = meta.saleorCheckoutId || '';

    // Remove from Saleor checkout (best-effort — don't fail if checkout gone)
    if (checkoutId && voucherCode) {
      try {
        const { saleorGraphQLWithRetry } = await import('../services/payment/saleor-client.js');
        const { getSecret } = await import('../services/secret-store.service.js');
        const { CHECKOUT_REMOVE_PROMO_CODE_MUTATION } = await import('../services/cart-service/queries.js');
        const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/';
        const token = getSecret('SALEOR_ADMIN_AUTH_TOKEN');
        if (token) {
          await saleorGraphQLWithRetry(
            CHECKOUT_REMOVE_PROMO_CODE_MUTATION,
            { checkoutId, promoCode: voucherCode },
            SALEOR_API_URL,
            token,
          ).catch((e: any) => logger.warn(`[CartVoucher] Saleor remove promo non-critical: ${e.message}`));
        }
      } catch (e: any) {
        logger.warn(`[CartVoucher] Remove promo call failed (non-critical): ${e.message}`);
      }
    }

    // Clear from local cart row
    await db.execute(sql`
      UPDATE carts
      SET voucher_code = NULL,
          voucher_discount_amount = '0',
          voucher_discount_type = NULL,
          updated_at = now()
      WHERE id = ${cartId}::uuid
    `);

    const result = await buildCartResponse(owner);
    res.json({ success: true, data: { ...result.data, message: 'کد تخفیف حذف شد' } });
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
