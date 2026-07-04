import express from 'express';
import { getProducts, getProductBySlug, compareProducts } from './products.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';

const router = express.Router();

// Product listing — varies by query params, 3 min TTL
router.post('/',
  cacheMiddleware({ ttl: 180, keyPrefix: 'products:list' }),
  getProducts
);

// Compare — short TTL, varies by params
router.get('/compare',
  cacheMiddleware({ ttl: 120, keyPrefix: 'products:compare' }),
  compareProducts
);

// Product detail — most accessed, 5 min TTL
router.get('/:slug',
  cacheMiddleware({ ttl: 300, keyPrefix: 'products:detail', varyBy: ['slug'] }),
  getProductBySlug
);

export default router;
