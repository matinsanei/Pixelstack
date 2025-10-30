// مسیر: src/api/products.controller.js

import * as productService from '../services/products.service.js';
import { logger } from '../utils/logger.js';

export const getProducts = async (req, res, next) => {
  try {
    // تمام پارامترهای لازم (فیلتر، مرتب‌سازی، صفحه‌بندی) را از body درخواست می‌خوانیم
    const params = req.body;
    logger.info(`[Controller] getProducts called with params: ${JSON.stringify(params)}`);

    const result = await productService.fetchProducts(params);

    if (!result.success) {
      // اگر سرویس خطایی را مدیریت کرده باشد
      return res.status(400).json(result);
    }
    
    res.status(200).json(result);
  } catch (error) {
    // ارسال خطاهای پیش‌بینی نشده به error handler عمومی
    next(error);
  }
};