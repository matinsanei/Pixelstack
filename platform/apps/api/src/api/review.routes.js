// Review routes (file: apps/api/src/api/review.routes.js)

import express from 'express';
import * as reviewController from './review.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from "../middlewares/adminAuth.middleware.js";
const router = express.Router();

// Health check
router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// User's own reviews (must be before /:saleorProductId to avoid conflict)
router.get('/my', authMiddleware, reviewController.handleGetMyReviews);

// Public route to fetch reviews for a product (accepts any string: slug or Saleor ID)
router.get('/:saleorProductId', reviewController.handleGetReviews);

// Authenticated route to allow a user to submit a review
router.post('/', authMiddleware, reviewController.handleCreateReview);

// Mark review as helpful (auth optional)
router.post('/:id/helpful', reviewController.handleMarkHelpful);

// Update own review
router.put('/:id', authMiddleware, reviewController.handleUpdateReview);

// Delete own review
router.delete('/:id', authMiddleware, reviewController.handleDeleteReview);

// --- Admin routes (require admin authentication) ---
const adminRouter = express.Router();
adminRouter.use(authMiddleware, adminAuthMiddleware);

adminRouter.get('/pending', reviewController.getPendingReviews);
adminRouter.patch('/:reviewId/status', reviewController.changeReviewStatus);
adminRouter.delete('/:reviewId', reviewController.removeReview);

// Mount admin routes under /admin
router.use('/admin', adminRouter);

export default router;