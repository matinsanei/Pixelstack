import express from 'express';
import { getBentoCategories } from './bento-categories.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';

const router = express.Router();

router.get('/',
  cacheMiddleware({ ttl: 600, keyPrefix: 'bento:categories' }),
  getBentoCategories
);

export default router;
