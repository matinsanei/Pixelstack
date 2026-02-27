// Controller for page layout endpoints

// Note: Ensure `layout.service.js` is available and exported correctly
import { fetchPageLayout } from '../services/layout.service.js';
import { logger } from '../utils/logger.js';

export const getPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const layout = await fetchPageLayout(slug);
    res.status(200).json(layout);
  } catch (error) {
    // Log the error and forward to the global error handler
    logger.error(`Error in getPageLayout controller for slug: ${req.params.slug}`, { 
      message: error.message,
      stack: error.stack 
    });
    next(error);
  }
};
