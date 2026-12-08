// Public information pages (about/faq/terms/privacy/support —
// tenant-scoped Payload `information-pages`, published only).
// The storefront renders these CMS-first with neutralized static fallback.

import express from 'express';
import { currentTenantId, fetchPayloadInfoDoc } from '../services/payload-cms.service.js';
import { payloadCircuitBreaker } from '../services/circuit-breaker.service.js';
import { redisClient as sharedRedisClient } from '../services/cache.service.js';
import { RequestContextStore } from '../core/request-context.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

router.get('/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').trim().slice(0, 120);
    if (!slug) return res.status(400).json({ error: 'Slug required' });
    const shop = RequestContextStore.get().shopId || 'default';
    const cacheKey = `info:${shop}:${slug}`;
    try {
      const cached = await sharedRedisClient.get(cacheKey);
      if (cached) return res.json(JSON.parse(cached));
    } catch { /* miss is fine */ }
    const tenantId = await currentTenantId();
    const doc = await payloadCircuitBreaker.execute(() =>
      fetchPayloadInfoDoc(slug, tenantId),
    );
    if (!doc) return res.status(404).json({ error: 'Not found' });
    const out = { success: true, data: doc };
    try {
      await sharedRedisClient.setex(cacheKey, 600, JSON.stringify(out));
    } catch { /* best effort */ }
    return res.json(out);
  } catch (error) {
    logger.warn('[Info] fetch failed', { slug: req.params.slug, error: error.message });
    return next(error);
  }
});

export default router;
