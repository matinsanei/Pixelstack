// مسیر: src/api/products.routes.js

import express from 'express';
import * as productController from './products.controller.js';

const router = express.Router();

// یک روت برای گرفتن لیست محصولات با قابلیت فیلتر، مرتب‌سازی و صفحه‌بندی
// از POST استفاده می‌کنیم تا بتوانیم آبجکت فیلتر را در body ارسال کنیم
router.post('/', productController.getProducts);

export default router;