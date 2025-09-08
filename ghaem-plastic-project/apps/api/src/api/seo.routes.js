import express from 'express';
// ✅ به جای param، از query استفاده می‌کنیم
import { query } from 'express-validator';
import { handleGetStructuredData } from './seo.controller.js';
import { validateRequest } from '../middlewares/validateRequest.js';

const router = express.Router();

router.get(
  '/structured-data',
  [
    // ✅ FIX: از param به query تغییر دادیم تا پارامترهای URL (?type=...) را بخواند
    query('type').isIn(['product', 'article', 'category']).withMessage('Invalid structured data type'),
    
    // ✅ FIX: اعتبارسنجی id را به isString() تغییر دادیم چون IDهای Saleor از نوع MongoID نیستند
    query('id').isString().notEmpty().withMessage('Invalid ID format'),
  ],
  validateRequest,
  handleGetStructuredData
);

export default router;