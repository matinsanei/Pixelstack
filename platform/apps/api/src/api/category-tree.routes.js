import express from 'express';
import {
  getCategoryTree,
  getCategoryNode,
} from './category-tree.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';

const router = express.Router();

router.get('/',
  cacheMiddleware({ ttl: 600, keyPrefix: 'category:tree' }),
  getCategoryTree
);

router.get('/:slug',
  cacheMiddleware({ ttl: 600, keyPrefix: 'category:tree' }),
  getCategoryNode
);

export default router;
