// Products controller (file: src/api/products.controller.js)

import * as productService from '../services/products.service.js';
import { logger } from '../utils/logger.js';

export const getProducts = async (req, res, next) => {
  try {
    // Read required parameters (filters, sorting, pagination) from the request body
    const params = req.body;
    logger.info(`[Controller] getProducts called with params: ${JSON.stringify(params)}`);

    const result = await productService.fetchProducts(params);

    if (!result.success) {
      // If the service handled an error
      return res.status(400).json(result);
    }
    
    res.status(200).json(result);
  } catch (error) {
    // Forward unexpected errors to the central error handler
    next(error);
  }
};