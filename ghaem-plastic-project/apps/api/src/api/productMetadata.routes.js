// مسیر: apps/api/src/api/productMetadata.routes.js

import express from 'express';
import * as controller from './productMetadata.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from '../middlewares/adminAuth.middleware.js';

const router = express.Router();

// روت برای آپدیت کردن متادیتای یک محصول خاص
router.patch('/:saleorId', authMiddleware, adminAuthMiddleware, controller.handleUpdateMetadata);

// ✅ روت جدید: برای شروع فرآیند همگام‌سازی تمام محصولات
router.post('/sync-from-saleor', authMiddleware, adminAuthMiddleware, controller.handleSyncProducts);

export default router;  