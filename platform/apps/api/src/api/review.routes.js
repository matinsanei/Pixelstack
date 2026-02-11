// مسیر: apps/api/src/api/review.routes.js (بدون تغییر و صحیح)

import express from 'express';
import * as reviewController from './review.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from "../middlewares/adminAuth.middleware.js";
const router = express.Router();

// روت عمومی برای گرفتن نظرات یک محصول
router.get('/:productId', reviewController.handleGetReviews);

// روتی که نیاز به احراز هویت دارد تا کاربر بتواند نظر ثبت کند
router.post('/', authMiddleware, reviewController.handleCreateReview);

// --- روت‌های ادمین (نیازمند احراز هویت ادمین) ---
// تمام روت‌های زیر باید ابتدا از authMiddleware و سپس از adminAuthMiddleware عبور کنند
const adminRouter = express.Router();
adminRouter.use(authMiddleware, adminAuthMiddleware);

adminRouter.get('/pending', reviewController.getPendingReviews);
adminRouter.patch('/:reviewId/status', reviewController.changeReviewStatus);
adminRouter.delete('/:reviewId', reviewController.removeReview);

// روت‌های ادمین را به مسیر اصلی با پیشوند /admin متصل می‌کنیم
router.use('/admin', adminRouter);

export default router;