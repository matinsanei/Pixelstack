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

async function buildCartResponse(owner: CartOwner): Promise<any> {
  const enrichedItems = (await cartLocalService.getCartItemsEnriched(
    owner,
  )) as EnrichedCartItem[];
  const metaResult = await db.execute(sql`
    SELECT metadata FROM carts WHERE ${sql.identifier(owner.type === "user" ? "user_id" : "guest_id")} = ${owner.id} LIMIT 1
  `);
  const meta = (metaResult.rows[0] as any)?.metadata || {};

  // Net subtotal + tax, computed per line from each product's Saleor tax config
  // (never hardcoded). subtotal stays the net amount; total = net + tax + shipping.
  let subtotal = 0;
  let tax = 0;
  let appliedTaxRate = 0;
  for (const item of enrichedItems) {
    const qty = item.quantity || 1;
    const { net, taxAmount, rate } = computeLinePricing(
      item.product?.price || 0,
      item.product?.tax,
    );
    subtotal += net * qty;
    tax += taxAmount * qty;
    if (rate > 0) appliedTaxRate = Math.max(appliedTaxRate, rate);
  }

  const deliveryMethod = meta.deliveryMethod || null;
  const shippingCost = deliveryMethod?.price?.amount || 0;
  const total = subtotal + tax + shippingCost;
  // Currency always comes from the Saleor channel (via the enriched items).
  const currency = enrichedItems[0]?.product?.currency ?? null;
  // Saleor "Show gross prices in storefront" toggle — the storefront decides
  // whether to surface net + a separate VAT row or gross as the main price.
  const displayGrossPrices =
    enrichedItems[0]?.product?.tax?.displayGrossPrices ?? true;

  return {
    data: {
      items: enrichedItems,
      email: meta.email || null,
      shippingAddress: meta.shippingAddress || null,
      deliveryMethod,
      availableShippingMethods: [
        { id: "standard", name: "Standard Shipping", price: { amount: 0 } },
        { id: "express", name: "Express Shipping", price: { amount: 15 } },
      ],
      subtotal,
      tax,
      taxRate: appliedTaxRate || null,
      shippingCost,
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
    UPDATE carts SET metadata = metadata || ${JSON.stringify(patch)}::jsonb, updated_at = now()
    WHERE id = ${cartId}::uuid
  `);
  return buildCartResponse(owner);
}

/**
 * GET /api/cart
 */
export async function getCart(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const owner = getOwner(req);
    const result = await buildCartResponse(owner);
    res.json({
      success: true,
      data: {
        ...result.data,
        isGuest: owner.type === "guest",
        userId: owner.type === "user" ? owner.id : undefined,
      },
    });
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

    const owner = getOwner(req);
    await cartLocalService.addItem(owner, variantId, quantity);
    const items = await cartLocalService.getCartItemsEnriched(owner);

    res.json({
      success: true,
      data: { items, message: "Item added to cart successfully" },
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

    const owner = getOwner(req);
    await cartLocalService.updateItemQuantity(owner, variantId, quantity);
    const items = await cartLocalService.getCartItemsEnriched(owner);

    res.json({
      success: true,
      data: { items, message: "Item quantity updated successfully" },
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
    const items = await cartLocalService.getCartItemsEnriched(owner);

    res.json({
      success: true,
      data: { items, message: "Item removed from cart successfully" },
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

    const userRes = await db.execute(sql`SELECT is_verified FROM users WHERE id = ${userId}::uuid LIMIT 1`);
    if (userRes.rows.length === 0 || !userRes.rows[0]!.is_verified) {
      throw new ApiError(403, "Phone number verification (OTP) is required before checkout");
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

    // Only clear cart AFTER successful Saleor checkout (prevents data loss)
    await db
      .update(carts)
      .set({ items: [], updatedAt: new Date() })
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

    const methods: Record<
      string,
      { id: string; name: string; price: { amount: number } }
    > = {
      standard: {
        id: "standard",
        name: "Standard Shipping",
        price: { amount: 0 },
      },
      express: {
        id: "express",
        name: "Express Shipping",
        price: { amount: 15 },
      },
    };
    const method = methods[deliveryMethodId] || {
      id: deliveryMethodId,
      name: deliveryMethodId,
      price: { amount: 0 },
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
