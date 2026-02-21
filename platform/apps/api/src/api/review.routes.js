// Review routes (file: apps/api/src/api/review.routes.js)

import express from 'express';
import * as reviewController from './review.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from "../middlewares/adminAuth.middleware.js";
const router = express.Router();

// Public route to fetch reviews for a product
router.get('/:productId', reviewController.handleGetReviews);

// Authenticated route to allow a user to submit a review
router.post('/', authMiddleware, reviewController.handleCreateReview);

// --- Admin routes (require admin authentication) ---
// The following routes must pass through `authMiddleware` then `adminAuthMiddleware`.
const adminRouter = express.Router();
adminRouter.use(authMiddleware, adminAuthMiddleware);

adminRouter.get('/pending', reviewController.getPendingReviews);
adminRouter.patch('/:reviewId/status', reviewController.changeReviewStatus);
adminRouter.delete('/:reviewId', reviewController.removeReview);

// Mount admin routes under /admin
router.use('/admin', adminRouter);

export default router;