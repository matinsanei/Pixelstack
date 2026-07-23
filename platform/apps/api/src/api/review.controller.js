// src/api/review.controller.js
import * as reviewService from '../services/review.service.js';
import { logger } from '../utils/logger.js';

export const handleCreateReview = async (req, res, next) => {
  try {
    const { productSlug, authorName, comment, rating } = req.body;

    if (!productSlug || !authorName || !comment || !rating) {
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
      const error = new Error('Product ID is required.');
      error.statusCode = 400;
      throw error;
    }

    const reviewsList = await reviewService.getApprovedReviews(saleorProductId, limit, (page - 1) * limit);

    res.status(200).json({
      success: true,
      reviews: reviewsList,
      total: reviewsList.length,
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

    const myReviews = await reviewService.getReviewsByUser(userId);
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

    if (rating && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
      const error = new Error('Rating must be an integer between 1 and 5.');
      error.statusCode = 400;
      throw error;
    }

    const updated = await reviewService.updateReview(id, userId, { comment, rating });
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

export const handleDeleteReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;

    await reviewService.deleteReview(id, userId);
    res.status(200).json({ success: true, message: 'Review deleted.' });
  } catch (error) {
    next(error);
  }
};

export const handleMarkHelpful = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      const error = new Error('Authentication required to mark reviews as helpful.');
      error.statusCode = 401;
      throw error;
    }

    await reviewService.markHelpful(id, userId);
    res.status(200).json({ success: true, message: 'Marked as helpful.' });
  } catch (error) {
    next(error);
  }
};

// --- Admin Handlers ---

export const getPendingReviews = async (req, res, next) => {
  try {
    const pending = await reviewService.getReviewsByStatus('pending');
    res.status(200).json({ success: true, data: pending });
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


export const getAllReviews = async (req, res, next) => {
  try {
    const { status } = req.query;
    const reviews = status
      ? await reviewService.getReviewsByStatus(status)
      : await reviewService.getAllReviews();
    res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};


export const handleGetReviewsBySlug = async (req, res, next) => {
  try {
    const { productSlug } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    if (!productSlug) {
      return res.status(400).json({ success: false, message: 'Product slug is required.' });
    }

    const reviewsList = await reviewService.getApprovedReviews(productSlug); // همین تابع فعلی اسلاگ را هم پشتیبانی می‌کند

    res.status(200).json({
      success: true,
      data: reviewsList,   // توجه: کلید "data" برای هماهنگی با فرانت‌اند
      total: reviewsList.length,
      page,
    });
  } catch (error) {
    next(error);
  }
};