// src/api/cartLocal.routes.js
import express from 'express';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import * as cartLocalService from '../services/cartLocal.service.js';

const router = express.Router();

// همه مسیرها نیاز به احراز هویت دارند
router.use(authMiddleware);

/**
 * GET /api/cart
 * Get the current user's cart with full product details (name, price, image, etc.)
 * enriched from the Materialized View.
 */
router.get('/', async (req, res, next) => {
  try {
    const items = await cartLocalService.getCartItemsEnriched(req.user.userId);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/cart/items
 * Add an item to the cart.
 */
router.post('/items', async (req, res, next) => {
  try {
    const { variantId, quantity } = req.body;
    if (!variantId || !quantity) {
      return res.status(400).json({ success: false, message: 'variantId and quantity are required' });
    }
    const items = await cartLocalService.addItem(req.user.userId, variantId, quantity);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/cart/items/:variantId
 * Update the quantity of a specific variant. Set quantity to 0 to remove.
 */
router.patch('/items/:variantId', async (req, res, next) => {
  try {
    const { variantId } = req.params;
    const { quantity } = req.body;
    if (quantity === undefined) {
      return res.status(400).json({ success: false, message: 'quantity is required' });
    }
    const items = await cartLocalService.updateItemQuantity(req.user.userId, variantId, quantity);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/cart/items/:variantId
 * Remove a specific variant from the cart.
 */
router.delete('/items/:variantId', async (req, res, next) => {
  try {
    const { variantId } = req.params;
    const items = await cartLocalService.removeItem(req.user.userId, variantId);
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
});

export default router;