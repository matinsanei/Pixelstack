
// src/api/cart.controller.js

import * as cartService from '../services/cart.service.js';
import { logger } from '../utils/logger.js';

/**
 * Get product details by slug.
 *
 * Friendly: Fetch the product identified by `slug` for the requested `channel`.
 * Returns 400 when `slug` is missing and 404 when no product is found.
 */
export async function getProductDetails(req, res, next) {
  try {
    const { slug } = req.params;
    const { channel = 'default-channel' } = req.query;

    if (!slug) {
      return res.status(400).json({ message: 'Product slug is required.' });
    }

    const product = await cartService.fetchProductBySlug(slug, channel);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    res.status(200).json(product);
  } catch (error) {
    logger.error('Error in getProductDetails controller:', error);
    next(error);
  }
}

/**
 * Get the current cart for the visitor.
 *
 * This looks up the `checkoutId` cookie and returns the cart if one exists.
 * If no cookie is present we return 404 — user doesn't have an active cart yet.
 */
export async function getCart(req, res, next) {
  try {
    // Check both query string and cookies for checkoutId
    const checkoutId = req.query.checkoutId || req.cookies.checkoutId;
    logger.info('[cart.controller] Fetching cart:', { checkoutId, source: req.query.checkoutId ? 'query' : 'cookie' });
    
    if (!checkoutId) {
      logger.warn('[cart.controller] No checkoutId found in query or cookies');
      return res.status(404).json({ message: 'No active cart found.' });
    }

    const cart = await cartService.fetchCartById(checkoutId);
    if (!cart) {
      logger.warn('[cart.controller] Cart not found or expired:', { checkoutId });
      res.clearCookie('checkoutId');
      return res.status(404).json({ message: 'Cart not found or has expired.' });
    }

    logger.info('[cart.controller] Cart fetched successfully:', { checkoutId, linesCount: cart.lines?.length || 0 });
    res.status(200).json(cart);
  } catch (error) {
    logger.error('[cart.controller] Error in getCart controller:', { error: error.message, checkoutId: req.query.checkoutId || req.cookies.checkoutId });
    next(error);
  }
}

/**
 * Add an item to the checkout/cart.
 *
 * Creates a new checkout if none exists and returns the updated cart and
 * the (possibly new) `checkoutId` which is set as a cookie for the client.
 */
export async function addItemToCart(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { variantId, quantity = 1, channel } = req.body;

    if (!variantId || !channel) {
      return res.status(400).json({ message: 'Variant ID and channel are required.' });
    }

    logger.info('[cart.controller] Adding item to cart:', { variantId, quantity, channel, existingCheckoutId: checkoutId });

    const { checkoutId: newCheckoutId, cart } = await cartService.addItemToCart(
      variantId,
      quantity,
      channel,
      checkoutId
    );

    logger.info('[cart.controller] Received newCheckoutId and cart:', { newCheckoutId, linesCount: cart.lines?.length || 0 });

    if (!checkoutId || checkoutId !== newCheckoutId) {
      res.cookie('checkoutId', newCheckoutId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production' ? true : false, // Use secure=true in production (HTTPS). For localhost/dev we set secure=false.
        sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax', // Use 'lax' while developing; switch to 'strict' in production.
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });
      logger.info('[cart.controller] Set checkoutId cookie:', { checkoutId: newCheckoutId });
    } else {
      logger.info('[cart.controller] No need to set checkoutId cookie, already exists:', { checkoutId });
    }

    logger.info('[cart.controller] Item added to cart successfully:', { checkoutId: newCheckoutId, cart });

    res.status(200).json({
      checkoutId: newCheckoutId,
      cart
    });
  } catch (error) {
    logger.error('[cart.controller] Error in addItemToCart controller:', { error: error.message, requestBody: req.body });
    next(error);
  }
}

/**
 * Update quantities (lines) in the checkout.
 *
 * Expects `checkoutId` cookie and an array of `lines` describing the new quantities.
 */
export async function updateCartItem(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { lines } = req.body;

    if (!checkoutId || !lines) {
      return res.status(400).json({ message: 'Checkout ID and lines are required.' });
    }

    const cart = await cartService.updateCartItem(checkoutId, lines);
    res.status(200).json(cart);
  } catch (error) {
    logger.error('Error in updateCartItem controller:', error);
    next(error);
  }
}

/**
 * Remove an item from the cart.
 *
 * Requires `checkoutId` and the `lineId` to be removed.
 */
export async function removeFromCart(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { lineId } = req.body;

    if (!checkoutId || !lineId) {
      return res.status(400).json({ message: 'Checkout ID and line ID are required.' });
    }

    const cart = await cartService.removeFromCart(checkoutId, lineId);
    res.status(200).json(cart);
  } catch (error) {
    logger.error('Error in removeFromCart controller:', error);
    next(error);
  }
}

/**
 * Update the email associated with the checkout.
 *
 * Useful before completing an order — requires `checkoutId` and `email`.
 */
export async function updateEmail(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { email } = req.body;

    if (!checkoutId || !email) {
      return res.status(400).json({ message: 'Checkout ID and email are required.' });
    }

    const cart = await cartService.updateCartEmail(checkoutId, email);
    res.status(200).json(cart);
  } catch (error) {
    logger.error('Error in updateEmail controller:', error);
    next(error);
  }
}

/**
 * Update shipping and billing addresses for the checkout.
 *
 * Pass a full `address` object; the service will map it to Saleor's format.
 */
export async function updateShippingAddress(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { address } = req.body;

    if (!checkoutId || !address) {
      return res.status(400).json({ message: 'Checkout ID and address are required.' });
    }

    const cart = await cartService.updateCartAddresses(checkoutId, address);
    res.status(200).json(cart);
  } catch (error) {
    logger.error('Error in updateShippingAddress controller:', error);
    next(error);
  }
}

/**
 * Save the selected delivery method for the checkout.
 *
 * Requires a valid `deliveryMethodId` and the `checkoutId` cookie.
 */
export async function updateDeliveryMethod(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { deliveryMethodId } = req.body;

    if (!checkoutId || !deliveryMethodId) {
      return res.status(400).json({ message: 'Checkout ID and delivery method ID are required.' });
    }

    const cart = await cartService.setCartDeliveryMethod(checkoutId, deliveryMethodId);
    res.status(200).json(cart);
  } catch (error) {
    logger.error('Error in updateDeliveryMethod controller:', error);
    next(error);
  }
}

/**
 * Initialize payment by creating a transaction with the selected gateway.
 *
 * Security note: we fetch the cart server-side and use the authoritative price
 * instead of trusting client-submitted amounts.
 */
export async function initializePayment(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    const { paymentGateway } = req.body;

    if (!checkoutId || !paymentGateway) {
      return res.status(400).json({ message: 'Checkout ID and payment gateway are required.' });
    }

    // Security Fix: Fetch actual price instead of trusting the client request
    const cart = await cartService.fetchCartById(checkoutId);
    if (!cart || !cart.totalPrice || !cart.totalPrice.gross) {
      return res.status(404).json({ message: 'Cart not found or invalid.' });
    }

    const amount = cart.totalPrice.gross.amount;
    if (amount <= 0) {
      return res.status(400).json({ message: 'Invalid cart amount for payment.' });
    }

    const transactionData = await cartService.initializeSaleorTransaction(checkoutId, amount, paymentGateway);
    res.clearCookie('checkoutId');
    res.status(200).json(transactionData);
  } catch (error) {
    logger.error('Error in initializePayment controller:', error);
    next(error);
  }
}
