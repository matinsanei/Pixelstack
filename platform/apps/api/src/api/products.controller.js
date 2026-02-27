// File: src/api/products.controller.js
import * as productService from '../services/products.service.js';
import { logger } from '../utils/logger.js';

// Fetches a list of products using filters from the request body.
// Returns the service response directly and forwards errors to the global handler.
export const getProducts = async (req, res, next) => {
  try {
    const params = req.body;
    logger.info(`[Controller] getProducts called with params: ${JSON.stringify(params)}`);

    const result = await productService.fetchProducts(params);

    if (!result.success) {
      return res.status(400).json(result);
    }
    
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

// Fetch detailed product information by slug.
// Optional `channel` query param can be used to request channel-specific data.
export const getProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { channel } = req.query; // optional channel parameter
    
    logger.info(`[Controller] Fetching single product slug: ${slug}`);

    const product = await productService.fetchProductDetails(slug, channel);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.status(200).json(product);
  } catch (error) {
    next(error);
  }
};