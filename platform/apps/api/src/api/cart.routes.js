
// src/api/cart.routes.js
import express from 'express';
import {
  getProductDetails,
  getCart,
  addItemToCart,
  updateCartItem,
  removeFromCart,
  updateEmail,
  updateShippingAddress,
  updateDeliveryMethod,
  initializePayment,
} from './cart.controller.js';

const router = express.Router();

// GET /api/cart/products/:slug -> Get product details
router.get('/products/:slug', getProductDetails);

// GET /api/cart -> Get current cart information
router.get('/', getCart);

// POST /api/cart/add-item -> Add item to cart
router.post('/add-item', addItemToCart);

// POST /api/cart/update-item -> Update items in cart
router.post('/update-item', updateCartItem);

// POST /api/cart/remove-item -> Remove item from cart
router.post('/remove-item', removeFromCart);

// POST /api/cart/email -> Update cart email
router.post('/email', updateEmail);

// POST /api/cart/shipping-address -> Update shipping address
router.post('/shipping-address', updateShippingAddress);

// POST /api/cart/delivery-method -> Update delivery method
router.post('/delivery-method', updateDeliveryMethod);

// POST /api/cart/initialize-payment -> Initialize payment flow
router.post('/initialize-payment', initializePayment);

export default router;
