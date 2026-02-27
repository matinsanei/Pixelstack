import express from 'express';
// Use query parameters (e.g. ?type=product&id=...) instead of URL params for flexibility
import { query } from 'express-validator';
import { handleGetStructuredData } from './seo.controller.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = express.Router();

router.get(
  '/structured-data',
  [
    // Validate `type` coming from query string
    query('type').isIn(['product', 'article', 'category']).withMessage('Invalid structured data type'),
    
    // Use isString() for `id` since Saleor IDs are not MongoDB ObjectIDs
    query('id').isString().notEmpty().withMessage('Invalid ID format'),
  ],
  validateRequest,
  handleGetStructuredData
);

export default router;