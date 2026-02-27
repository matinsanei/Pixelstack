import express from 'express';
// Use query parameters (e.g. ?type=product&id=...) instead of URL params for flexibility
import { query } from 'express-validator';
import { handleGetStructuredData } from './seo.controller.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = express.Router();

router.get(
  '/structured-data',
  [
    // Validate `type` coming from query string - include 'organization'
    query('type').isIn(['product', 'article', 'category', 'organization']).withMessage('Invalid structured data type'),
    
    // `id` is optional for organization type, required for others
    query('id').optional().isString().notEmpty().withMessage('Invalid ID format'),
  ],
  validateRequest,
  handleGetStructuredData
);

export default router;