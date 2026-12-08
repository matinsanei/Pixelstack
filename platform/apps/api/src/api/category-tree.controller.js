import {
  fetchCategoryTree,
  fetchCategoryNode,
} from '../services/category-tree.service.js';
import { logger } from '../utils/logger.js';

export const getCategoryTree = async (req, res, next) => {
  try {
    const result = await fetchCategoryTree();
    res.status(200).json(result);
  } catch (error) {
    logger.error('Error in getCategoryTree', {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getCategoryNode = async (req, res, next) => {
  try {
    const result = await fetchCategoryNode(req.params.slug);
    if (!result) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    res.status(200).json(result);
  } catch (error) {
    logger.error('Error in getCategoryNode', {
      message: error.message,
      stack: error.stack,
      slug: req.params.slug,
    });
    next(error);
  }
};
