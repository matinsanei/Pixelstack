// src/api/products.routes.js
import express from 'express';
import { getProducts, getProductBySlug, compareProducts } from './products.controller.js';

const router = express.Router();

router.post('/', getProducts);
router.get('/compare', compareProducts);   
router.get('/:slug', getProductBySlug);

export default router;