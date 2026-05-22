// Controller for page layout endpoints

// Note: Ensure `layout.service.js` is available and exported correctly
import { fetchPageLayout, fetchProductLayout } from '../services/layout.service.js';
import { logger } from '../utils/logger.js';

export const getPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const layout = await fetchPageLayout(slug);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getPageLayout for slug: ${req.params.slug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getProductLayout = async (req, res, next) => {
  try {
    const { productSlug } = req.params;
    const layout = await fetchProductLayout(productSlug);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getProductLayout for productSlug: ${req.params.productSlug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};