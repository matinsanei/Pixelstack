import express from 'express';
import { getPageLayout, getProductLayout, getAnimatedBadge, getDraftPayloadLayout, getArCmsDraftPageLayout, getPageMetadata, getPageSlugs } from './layout.controller.js';
import { cacheMiddleware } from '../middleware/cache.middleware.js';
import { previewAuthMiddleware } from '../middleware/preview-auth.middleware.js';

const router = express.Router();

// ── Sitemap helper: list all page slugs (MUST precede '/:slug')
router.get('/',
  cacheMiddleware({ ttl: 3600, keyPrefix: 'layout:page-slugs' }),
  getPageSlugs
);

// ── Signed preview route (NO cache) — tenant bound by HMAC signature.
// Covers pages, product-pages, category-pages and posts.
router.get('/payload/preview/:collection/:slug', previewAuthMiddleware, getDraftPayloadLayout);

// ── Uncached ar-cms draft preview (requires matching documentId)
router.get('/draft/:slug', getArCmsDraftPageLayout);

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
  cacheMiddleware({ ttl: 30, keyPrefix: 'layout:page', varyBy: ['slug'] }),
  getPageLayout
);

// ── SEO metadata endpoint (lightweight, no layout fetch)
router.get('/:slug/meta', getPageMetadata);

export default router;
