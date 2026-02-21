
// src/api/cart.controller.js

import * as cartService from '../services/cart.service.js';
import { logger } from '../utils/logger.js';

/**
 * 获取 محصول详情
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
 * دریافت اطلاعات سبد خرید جاری
 */
export async function getCart(req, res, next) {
  try {
    const { checkoutId } = req.cookies;
    logger.info('[cart.controller] Fetching cart:', { checkoutId });
    if (!checkoutId) {
      logger.warn('[cart.controller] No checkoutId found in cookies');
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
    logger.error('[cart.controller] Error in getCart controller:', { error: error.message, checkoutId });
    next(error);
  }
}

/**
 * افزودن آیتم به سبد خرید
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
        secure: process.env.NODE_ENV === 'production' ? true : false, // برای localhost از secure=false استفاده می‌کنیم
        sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax', // برای توسعه lax می‌گذاریم
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 روز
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
 * به‌روزرسانی تعداد آیتم‌های سبد خرید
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
 * حذف آیتم از سبد خرید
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
 * به‌روزرسانی ایمیل سبد خرید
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
 * به‌روزرسانی آدرس ارسال و صورت‌حساب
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
 * ثبت روش ارسال انتخاب‌شده در سبد خرید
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
 * آغاز فرآیند پرداخت با ایجاد تراکنش در درگاه پرداخت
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
