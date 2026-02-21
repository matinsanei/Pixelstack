import express from 'express';
import * as productController from './products.controller.js';

const router = express.Router();

// POST / - return a filtered list of products (filters in request body)
router.post('/', productController.getProducts);

// GET /:slug - get details for a single product by slug
router.get('/:slug', productController.getProductBySlug);

export default router;