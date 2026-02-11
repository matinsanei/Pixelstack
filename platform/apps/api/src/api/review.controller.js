import * as reviewService from '@ghaem-plastic/e-commerce-logic/reviews/review.service.js';
import { executeGraphQL } from '../services/saleor.client.js';
import { logger } from '../utils/logger.js';

// Helper function to get Saleor product ID by slug
const getSaleorProductIdBySlug = async (slug) => {
  logger.info(`[DEBUG] Attempting to find product ID for slug: "${slug}"`);

  if (!slug) {
    logger.error('[ERROR] getSaleorProductIdBySlug was called with an empty or undefined slug.');
    const error = new Error('A product slug must be provided.');
    error.statusCode = 400;
    throw error;
  }

  const query = `
    query GetProductBySlug($slug: String!) {
      product(slug: $slug, channel: "default-channel") {
        id
      }
    }
  `;

  const variables = { slug };
  const response = await executeGraphQL(query, variables);

  if (response.errors || !response.data) {
    logger.error('[ERROR] GraphQL query failed when fetching product by slug.', { 
      slug, 
      errors: response.errors 
    });
    const error = new Error('Could not retrieve product information from the server.');
    error.statusCode = 500;
    throw error;
  }

  if (!response.data.product) {
    logger.warn(`[WARN] Product with slug "${slug}" not found in Saleor.`);
    const error = new Error(`Product with slug "${slug}" could not be found.`);
    error.statusCode = 404;
    throw error;
  }

  return response.data.product.id;
};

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

    // Get Saleor product ID from slug
    const productId = await getSaleorProductIdBySlug(productSlug);

    const reviewData = {
      productId,
      userId: req.user?.userId,
      authorName,
      comment,
      rating,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'pending',
    };

    const newReview = await reviewService.createReview(reviewData);
    res.status(201).json({ success: true, data: newReview });
  } catch (error) {
    logger.error(`Error in handleCreateReview: ${error.message}`);
    next(error);
  }
};

export const handleGetReviews = async (req, res, next) => {
  try {
    const { productSlug } = req.params;

    if (!productSlug) {
      logger.error('productSlug is required to fetch reviews.');
      const error = new Error('productSlug is required.');
      error.statusCode = 400;
      throw error;
    }

    const productId = await getSaleorProductIdBySlug(productSlug);
    const reviews = await reviewService.getApprovedReviewsByProductId(productId);
    res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    logger.error(`Error in handleGetReviews: ${error.message}`);
    next(error);
  }
};

// --- Admin Handlers ---

export const getPendingReviews = async (req, res, next) => {
  try {
    const reviews = await reviewService.getReviewsByStatus('pending');
    res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
};

export const changeReviewStatus = async (req, res, next) => {
  try {
    const { reviewId } = req.params;
    const { status } = req.body; // status should be 'approved' or 'rejected'
    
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