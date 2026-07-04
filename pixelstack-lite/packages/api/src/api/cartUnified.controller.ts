// src/api/cartUnified.controller.ts
import * as cartLocalService from '../services/cartLocal.service.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../utils/ApiError.js';
import { Request, Response, NextFunction } from 'express';
import type {
  CartOwner,
  EnrichedCartItem,
  CheckoutResult
} from '../types/cart.types.js';

const DEFAULT_CHANNEL = 'default-channel';

function getOwner(req: Request): CartOwner {
  if (req.user?.userId) return { type: 'user', id: req.user.userId };
  if (req.guestId) return { type: 'guest', id: req.guestId };
  throw new ApiError(500, 'No cart owner could be determined');
}

function clearGuestCookie(res: Response): void {
  res.clearCookie('guestSessionId');
}

/**
 * GET /api/cart
 */
export async function getCart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const owner = getOwner(req);
    const items = await cartLocalService.getCartItemsEnriched(owner) as EnrichedCartItem[];

    res.json({
      success: true,
      data: {
        items,
        isGuest: owner.type === 'guest',
        userId: owner.type === 'user' ? owner.id : undefined,
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/items
 */
export async function addItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { variantId, quantity } = req.body;

    if (!variantId || !quantity) throw new ApiError(400, 'variantId and quantity are required');
    if (quantity <= 0) throw new ApiError(400, 'quantity must be positive');

    const owner = getOwner(req);
    await cartLocalService.addItem(owner, variantId, quantity);
    const items = await cartLocalService.getCartItemsEnriched(owner);

    res.json({
      success: true,
      data: { items, message: 'Item added to cart successfully' }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/cart/items/:variantId
 */
export async function updateItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { variantId } = req.params;
    const { quantity } = req.body;

    if (quantity === undefined) throw new ApiError(400, 'quantity is required');
    if (typeof variantId !== 'string') throw new ApiError(400, 'Invalid variantId parameter');

    const owner = getOwner(req);
    await cartLocalService.updateItemQuantity(owner, variantId, quantity);
    const items = await cartLocalService.getCartItemsEnriched(owner);

    res.json({
      success: true,
      data: { items, message: 'Item quantity updated successfully' }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/cart/items/:variantId
 */
export async function removeItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { variantId } = req.params;

    if (typeof variantId !== 'string') throw new ApiError(400, 'Invalid variantId parameter');

    const owner = getOwner(req);
    await cartLocalService.removeItem(owner, variantId);
    const items = await cartLocalService.getCartItemsEnriched(owner);

    res.json({
      success: true,
      data: { items, message: 'Item removed from cart successfully' }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/checkout — authenticated users only
 * Pushes local cart to Saleor in one mutation, then clears local cart.
 */
export async function checkout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new ApiError(401, 'Authentication required for checkout');

    const owner: CartOwner = { type: 'user', id: userId };
    const items = await cartLocalService.getCartItemsEnriched(owner) as EnrichedCartItem[];

    if (items.length === 0) throw new ApiError(400, 'Cart is empty');

    const lines = items.map(item => ({ variantId: item.variantId, quantity: item.quantity }));
    const channel = (req.body.channel as string) || DEFAULT_CHANNEL;

    const checkoutResult = await createSaleorCheckout(userId, lines, channel);

    await cartLocalService.clearCart(owner);

    res.json({
      success: true,
      data: {
        message: 'Checkout created successfully',
        checkoutId: checkoutResult.checkoutId,
        itemsCount: items.length,
        cart: checkoutResult.cart,
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/guest-checkout — guests only
 * Pushes guest local cart to Saleor, clears local cart, clears cookie.
 */
export async function guestCheckout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const guestId = req.guestId;
    if (!guestId) throw new ApiError(400, 'No active cart found. Please add items to cart first.');

    const owner: CartOwner = { type: 'guest', id: guestId };
    const items = await cartLocalService.getCartItemsEnriched(owner) as EnrichedCartItem[];

    if (items.length === 0) throw new ApiError(400, 'Cart is empty');

    const lines = items.map(item => ({ variantId: item.variantId, quantity: item.quantity }));
    const channel = (req.body.channel as string) || DEFAULT_CHANNEL;

    const checkoutResult = await createSaleorCheckout(undefined, lines, channel);

    await cartLocalService.clearCart(owner);
    clearGuestCookie(res);

    res.json({
      success: true,
      data: {
        message: 'Guest checkout ready',
        checkoutId: checkoutResult.checkoutId,
        itemsCount: items.length,
        cart: checkoutResult.cart,
        nextStep: 'Proceed to payment on frontend',
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/cart/migrate — merge guest cart into user cart after login
 */
export async function migrateGuestCart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new ApiError(401, 'Authentication required');

    const guestId = req.guestId || (req.body.guestId as string | undefined);
    if (!guestId) {
      res.json({ success: true, data: { message: 'No guest cart to migrate', migratedItemsCount: 0 } });
      return;
    }

    const count = await cartLocalService.mergeGuestCartToUser(userId, guestId);
    clearGuestCookie(res);

    res.json({
      success: true,
      data: { message: 'Guest cart migrated successfully', migratedItemsCount: count }
    });
  } catch (error) {
    next(error);
  }
}

async function createSaleorCheckout(
  userId: string | undefined,
  lines: Array<{ variantId: string; quantity: number }>,
  channel = DEFAULT_CHANNEL
): Promise<CheckoutResult> {
  try {
    logger.info(`[CartUnified] Creating Saleor checkout with ${lines.length} lines`);
    const cartService = await import('../services/cart.service.js');
    const result = await cartService.createCheckoutWithLines(lines, channel, userId);
    logger.info(`[CartUnified] Created Saleor checkout ${result.checkoutId}`);
    return { checkoutId: result.checkoutId, cart: result.cart };
  } catch (error: any) {
    logger.error(`[CartUnified] Failed to create Saleor checkout: ${error.message}`);
    throw new ApiError(500, 'Failed to create checkout');
  }
}
