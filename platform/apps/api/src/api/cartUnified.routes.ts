import express from 'express';
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { paymentCheckoutRateLimit } from '../middleware/rate-limiter.middleware.js';
import {
  getCart,
  addItem,
  updateItem,
  removeItem,
  checkout,
  guestCheckout,
  migrateGuestCart,
  setShippingAddress,
  setDeliveryMethod,
  setEmail,
  clearCart,
  warmCheckout,
  applyVoucher,
  removeVoucher,
} from './cartUnified.controller.js';

const router = express.Router();

router.use(optionalAuthMiddleware);

router.get('/', getCart);
router.post('/items', addItem);
router.patch('/items/:variantId', updateItem);
router.delete('/items/:variantId', removeItem);
router.post('/checkout', authMiddleware, paymentCheckoutRateLimit.middleware(), checkout);
router.post('/guest-checkout', paymentCheckoutRateLimit.middleware(), guestCheckout);
router.post('/migrate', authMiddleware, migrateGuestCart);
router.post('/shipping-address', setShippingAddress);
router.post('/delivery-method', setDeliveryMethod);
router.post('/email', setEmail);
router.post('/clear', clearCart);
// Pre-warms a Saleor checkout in the background while the user fills in address/delivery.
// Fire & forget from the frontend — saves ~600ms from the final payment click.
router.post('/warm-checkout', authMiddleware, warmCheckout);
// Saleor voucher / promo-code management — login required (enterprise-safe)
// Guest must log in to use a promo code; this guarantees a Saleor checkout
// exists before checkoutAddPromoCode and eliminates guest-checkout drift.
router.post('/voucher', authMiddleware, applyVoucher);
router.delete('/voucher', authMiddleware, removeVoucher);

export default router;