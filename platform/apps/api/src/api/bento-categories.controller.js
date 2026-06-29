import { fetchBentoCategories } from '../services/bento-categories.service.js';
import { logger } from '../utils/logger.js';

export const getBentoCategories = async (req, res, next) => {
  try {
    const result = await fetchBentoCategories();
    res.status(200).json(result);
  } catch (error) {
    logger.error('Error in getBentoCategories', {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};
