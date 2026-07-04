import express from 'express';
import { optionalAuthMiddleware } from '../middlewares/optionalAuth.middleware.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import {
  getCart,
  addItem,
  updateItem,
  removeItem,
  checkout,
  guestCheckout,
  migrateGuestCart,
} from './cartUnified.controller.js';

const router = express.Router();

router.use(optionalAuthMiddleware);

router.get('/', getCart);
router.post('/items', addItem);
router.patch('/items/:variantId', updateItem);
router.delete('/items/:variantId', removeItem);
router.post('/checkout', authMiddleware, checkout);
router.post('/guest-checkout', guestCheckout);
router.post('/migrate', authMiddleware, migrateGuestCart);

export default router;