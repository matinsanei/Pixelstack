// Review controller (file: apps/api/src/api/review.controller.js)

import * as reviewService from '../services/review.service.js';
import { db } from '../config/drizzle.js';
import { reviews } from '../db/schema.js';
import { eq, and, desc } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

export const handleCreateReview = async (req, res, next) => {
  try {
    const { productSlug, authorName, comment, rating } = req.body;

    // Validate required fields
    if (!productSlug || !authorName || !comment || !rating) {
      logger.error('Missing required fields in review submission.');
      const error = new Error('productSlug, authorName, comment, and rating are required.');
      error.statusCode = 400;
      throw error;
    }

    const reviewData = {
      productSlug,
      userId: req.user?.userId,
      authorName,
      comment,
      rating,
    };

    const requestInfo = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const newReview = await reviewService.createReview(reviewData, requestInfo);
    res.status(201).json({ success: true, data: newReview });
  } catch (error) {
    logger.error(`Error in handleCreateReview: ${error.message}`);
    next(error);
  }
};

export const handleGetReviews = async (req, res, next) => {
  try {
    const { saleorProductId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    if (!saleorProductId) {
      logger.error('saleorProductId is required to fetch reviews.');
      const error = new Error('Product ID is required.');
      error.statusCode = 400;
      throw error;
    }

    // Try direct lookup first (by Saleor product ID stored in DB)
    let reviewList = await db.select({
      id: reviews.id,
      productId: reviews.productId,
      authorName: reviews.authorName,
      comment: reviews.comment,
      rating: reviews.rating,
      status: reviews.status,
      createdAt: reviews.createdAt,
    })
      .from(reviews)
      .where(
        and(
          eq(reviews.productId, saleorProductId),
          eq(reviews.status, 'approved')
        )
      )
      .orderBy(desc(reviews.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);

    // If no results and input looks like a slug (not base64-encoded Saleor ID), try slug-based lookup
    if (reviewList.length === 0 && !saleorProductId.match(/^[A-Za-z0-9+/=]+$/) ) {
      try {
        reviewList = await reviewService.getApprovedReviewsByProduct(saleorProductId);
      } catch (e) {
        // If slug lookup fails, return empty results
        logger.warn(`Slug-based review lookup failed for "${saleorProductId}": ${e.message}`);
      }
    }

    res.status(200).json({
      success: true,
      reviews: reviewList,
      total: reviewList.length,
      page,
    });
  } catch (error) {
    logger.error(`Error in handleGetReviews: ${error.message}`);
    next(error);
  }
};

export const handleGetMyReviews = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      const error = new Error('Authentication required.');
      error.statusCode = 401;
      throw error;
    }

    const myReviews = await db.select()
      .from(reviews)
      .where(eq(reviews.userId, userId))
      .orderBy(desc(reviews.createdAt));

    res.status(200).json({ success: true, data: myReviews });
  } catch (error) {
    next(error);
  }
};

export const handleUpdateReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;
    const { comment, rating } = req.body;

    // Verify ownership
    const [existing] = await db.select().from(reviews).where(eq(reviews.id, id));
    if (!existing) {
      const error = new Error('Review not found.');
      error.statusCode = 404;
      throw error;
    }
    if (existing.userId !== userId) {
      const error = new Error('You can only update your own reviews.');
      error.statusCode = 403;
      throw error;
    }

    const updateData = {};
    if (comment) updateData.comment = comment;
    if (rating) updateData.rating = rating;
    updateData.updatedAt = new Date();
    updateData.status = 'pending'; // Re-enter moderation on edit

    const [updated] = await db.update(reviews)
      .set(updateData)
      .where(eq(reviews.id, id))
      .returning();

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const handleDeleteReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;

    // Verify ownership
    const [existing] = await db.select().from(reviews).where(eq(reviews.id, id));
    if (!existing) {
      const error = new Error('Review not found.');
      error.statusCode = 404;
      throw error;
    }
    if (existing.userId !== userId) {
      const error = new Error('You can only delete your own reviews.');
      error.statusCode = 403;
      throw error;
    }

    await db.delete(reviews).where(eq(reviews.id, id));
    res.status(200).json({ success: true, message: 'Review deleted.' });
  } catch (error) {
    next(error);
  }
};

export const handleMarkHelpful = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await db.select().from(reviews).where(eq(reviews.id, id));
    if (!existing) {
      const error = new Error('Review not found.');
      error.statusCode = 404;
      throw error;
    }

    // For now, just acknowledge the action (a proper implementation would track per-user)
    res.status(200).json({ success: true, message: 'Marked as helpful.' });
  } catch (error) {
    next(error);
  }
};

// --- Admin Handlers ---

export const getPendingReviews = async (req, res, next) => {
  try {
    const pendingReviews = await reviewService.getReviewsByStatus('pending');
    res.status(200).json({ success: true, data: pendingReviews });
  } catch (error) {
    next(error);
  }
};

export const changeReviewStatus = async (req, res, next) => {
  try {
    const { reviewId } = req.params;
    const { status } = req.body;
    
    const updatedReview = await reviewService.updateReviewStatus(reviewId, status);
    res.status(200).json({ success: true, data: updatedReview });
  } catch (error) {
    next(error);
  }
};

export const removeReview = async (req, res, next) => {
  try {
    const { reviewId } = req.params;
    await reviewService.deleteReview(reviewId);
    res.status(200).json({ success: true, message: 'Review successfully deleted.' });
  } catch (error) {
    next(error);
  }
};