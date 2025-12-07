import express from 'express';
import * as productController from './products.controller.js';

const router = express.Router();

// لیست محصولات (با فیلتر)
router.post('/', productController.getProducts);

// 👇👇👇 این خط جدید اضافه شد: دریافت جزئیات یک محصول خاص
router.get('/:slug', productController.getProductBySlug);

export default router;