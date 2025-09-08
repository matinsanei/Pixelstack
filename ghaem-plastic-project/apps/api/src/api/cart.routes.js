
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

// GET /api/products/:slug -> 获取产品详情
router.get('/products/:slug', getProductDetails);

// GET /api/cart -> 获取当前购物车信息
router.get('/cart', getCart);

// POST /api/cart/add-item -> 添加项目到购物车
router.post('/cart/add-item', addItemToCart);

// POST /api/cart/update-item -> 更新购物车中的项目
router.post('/cart/update-item', updateCartItem);

// POST /api/cart/remove-item -> 从购物车删除项目
router.post('/cart/remove-item', removeFromCart);

// POST /api/cart/email -> 更新购物车电子邮件
router.post('/cart/email', updateEmail);

// POST /api/cart/shipping-address -> 更新送货地址
router.post('/cart/shipping-address', updateShippingAddress);

// POST /api/cart/delivery-method -> 更新配送方式
router.post('/cart/delivery-method', updateDeliveryMethod);

// POST /api/cart/initialize-payment -> 启动支付流程
router.post('/cart/initialize-payment', initializePayment);

export default router;
