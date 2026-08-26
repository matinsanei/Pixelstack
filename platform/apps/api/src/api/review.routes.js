// Review routes (file: apps/api/src/api/review.routes.js)

import express from 'express';
import rateLimit from 'express-rate-limit';
import * as reviewController from './review.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { adminAuthMiddleware } from "../middlewares/adminAuth.middleware.js";

const router = express.Router();
const limiter = rateLimit({ windowMs: 60_000, limit: 100, validate: { trustProxy: false } });
const helpfulLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, message: 'Too many helpful votes. Try again later.', validate: { trustProxy: false } });

// Health check
router.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// User's own reviews
router.get('/my', authMiddleware, limiter, reviewController.handleGetMyReviews);

// --- Admin routes (must be defined BEFORE the dynamic :saleorProductId route) ---
const adminRouter = express.Router();
adminRouter.use(authMiddleware, adminAuthMiddleware);

adminRouter.get('/', reviewController.getAllReviews);
adminRouter.get('/pending', reviewController.getPendingReviews);
adminRouter.patch('/:reviewId/status', reviewController.changeReviewStatus);
adminRouter.delete('/:reviewId', reviewController.removeReview);

// Mount admin routes under /admin
router.use('/admin', adminRouter);

// Public route to fetch reviews for a product by slug (MUST be before :saleorProductId)
router.get('/product/:productSlug', limiter, reviewController.handleGetReviewsBySlug);

// Public route to fetch reviews for a product (accepts Saleor ID)
router.get('/:saleorProductId', limiter, reviewController.handleGetReviews);

// Authenticated route to submit a review
router.post('/', authMiddleware, limiter, reviewController.handleCreateReview);

// Mark review as helpful — auth required, strict rate limit
router.post('/:id/helpful', authMiddleware, helpfulLimiter, reviewController.handleMarkHelpful);

// Update own review
router.put('/:id', authMiddleware, limiter, reviewController.handleUpdateReview);

// Delete own review
router.delete('/:id', authMiddleware, limiter, reviewController.handleDeleteReview);

export default router;