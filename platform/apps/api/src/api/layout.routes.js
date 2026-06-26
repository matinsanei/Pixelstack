import express from 'express';
import { getPageLayout, getProductLayout, getAnimatedBadge } from './layout.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';

const router = express.Router();

// Layout data is expensive (Saleor GraphQL) and rarely changes → cache aggressively
router.get('/product/:productSlug',
  cacheMiddleware({ ttl: 300, keyPrefix: 'layout:product', varyBy: ['productSlug'] }),
  getProductLayout
);

router.get('/animated-badge/:cardSlug',
  cacheMiddleware({ ttl: 600, keyPrefix: 'layout:badge', varyBy: ['cardSlug'] }),
  getAnimatedBadge
);

router.get('/:slug',
  cacheMiddleware({ ttl: 600, keyPrefix: 'layout:page', varyBy: ['slug'] }),
  getPageLayout
);

export default router;
