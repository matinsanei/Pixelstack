import express from 'express';
import { getPageLayout, getProductLayout, getAnimatedBadge, getDraftPageLayout, getDraftProductLayout, getPageMetadata } from './layout.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';
import { previewAuthMiddleware } from '../middleware/preview-auth.middleware.js';

const router = express.Router();

// ── Preview routes (NO cache, token-protected) — MUST be before cached routes
router.get('/preview/page/:slug', previewAuthMiddleware, getDraftPageLayout);
router.get('/preview/product/:productSlug', previewAuthMiddleware, getDraftProductLayout);

// ── Production routes (cached) — unchanged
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

// ── SEO metadata endpoint (lightweight, no layout fetch)
router.get('/:slug/meta', getPageMetadata);

export default router;
