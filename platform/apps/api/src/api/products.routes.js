// src/api/products.routes.js
import express from 'express';
import { getProducts, getProductBySlug } from './products.controller.js';

const router = express.Router();

router.post('/', getProducts);
// router.post('/webhooks/refresh-products-view', ... ) // بعداً اضافه می‌کنیم
router.get('/:slug', getProductBySlug);

export default router;