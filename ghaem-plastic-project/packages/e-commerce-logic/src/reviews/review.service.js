import Review from './Review.model.js';
import { logger } from '../utils/logger.js';

/**
 * Create a new review.
 * This function is responsible solely for saving the review to the database.
 */
export const createReview = async (reviewData) => {
  // Guard: Ensure required fields are provided
  const { productId, authorName, comment, rating } = reviewData;
  if (!productId || !authorName || !comment || !rating) {
    logger.error('Missing required fields for creating a review.');
    const error = new Error('productId, authorName, comment, and rating are required to submit a review.');
    error.statusCode = 400;
    throw error;
  }

  const review = new Review(reviewData);
  await review.save();
  logger.info(`New review created for product ${reviewData.productId} by ${reviewData.authorName}.`);
  return review;
};

/**
 * Get approved reviews for a product by productId.
 */
export const getApprovedReviewsByProductId = async (productId) => {
  if (!productId) {
    logger.error('productId is required to fetch reviews.');
    const error = new Error('productId is required to fetch reviews.');
    error.statusCode = 400;
    throw error;
  }

  return Review.find({ productId, status: 'approved' })
    .sort({ createdAt: -1 })
    .select('-ipAddress -userAgent');
};

/**
 * Get reviews by status (for admin panel).
 */
export const getReviewsByStatus = async (status) => {
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    logger.error(`Invalid status provided: ${status}`);
    const error = new Error('Invalid status provided.');
    error.statusCode = 400;
    throw error;
  }

  return Review.find({ status })
    .sort({ createdAt: 'asc' })
    .populate('userId', 'username email');
};

/**
 * Update the status of a review by admin.
 */
export const updateReviewStatus = async (reviewId, newStatus) => {
  const validStatuses = ['approved', 'rejected', 'pending'];
  if (!validStatuses.includes(newStatus)) {
    logger.error(`Invalid status provided: ${newStatus}`);
    const error = new Error('Invalid status provided.');
    error.statusCode = 400;
    throw error;
  }

  const review = await Review.findByIdAndUpdate(
    reviewId,
    { status: newStatus },
    { new: true }
  );

  if (!review) {
    logger.error(`Review not found: ${reviewId}`);
    const error = new Error('Review not found.');
    error.statusCode = 404;
    throw error;
  }

  logger.info(`Review ${reviewId} status updated to ${newStatus}.`);
  return review;
};

/**
 * Delete a review by admin.
 */
export const deleteReview = async (reviewId) => {
  const result = await Review.findByIdAndDelete(reviewId);
  if (!result) {
    logger.error(`Review not found: ${reviewId}`);
    const error = new Error('Review not found.');
    error.statusCode = 404;
    throw error;
  }
  logger.info(`Review ${reviewId} has been deleted.`);
  return { message: 'Review successfully deleted.' };
};