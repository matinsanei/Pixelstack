// src/api/webhook.routes.js
// Lite version — no Saleor materialized views. Cache invalidation only.

import express from 'express';
import { clearLayoutCache } from '../services/layout.service.js';
import { cacheService } from '../services/cache.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

/**
 * Refresh products cache — called when products change in Strapi.
 */
router.post('/refresh-products-view', async (req, res) => {
  try {
    await cacheService.invalidatePattern('product*');
    await cacheService.invalidatePattern('layout*');
    await clearLayoutCache();
    logger.info('[Webhook] Product cache refreshed');
    res.sendStatus(200);
  } catch (error) {
    logger.error('[Webhook] Failed to refresh cache:', error);
    res.sendStatus(500);
  }
});

/**
 * Product updated webhook — clears all caches.
 */
router.post('/saleor/product', async (req, res) => {
  try {
    const event = req.body?.event || 'unknown';
    const productSlug = req.body?.product?.slug;

    logger.info(`[Webhook] Product event: ${event}, slug: ${productSlug}`);

    // Clear caches
    if (productSlug) {
      await clearLayoutCache(productSlug);
    } else {
      await clearLayoutCache();
    }

    await cacheService.invalidatePattern('product*');
    await cacheService.invalidatePattern('layout*');

    // Revalidate Next.js ISR pages
    const NEXTJS_URL = process.env.NEXTJS_INTERNAL_URL || 'http://web-frontend:3001';
    const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET || '';

    if (REVALIDATE_SECRET) {
      const locales = ['en', 'fa', ''];
      const pathsToRevalidate = ['/'];

      for (const locale of locales) {
        const prefix = locale ? `/${locale}` : '';
        pathsToRevalidate.push(`${prefix}/products`);
        if (productSlug) {
          pathsToRevalidate.push(`${prefix}/product/${productSlug}`);
        }
      }

      await Promise.allSettled(
        pathsToRevalidate.map(async (path) => {
          const url = `${NEXTJS_URL}/api/revalidate?secret=${REVALIDATE_SECRET}&path=${encodeURIComponent(path)}`;
          const r = await fetch(url, { method: 'POST' });
          logger.info(`[Webhook] Next.js revalidate ${path} → ${r.status}`);
        })
      );
    }

    logger.info('[Webhook] Cache invalidation complete');
    res.json({ success: true, event, productSlug });
  } catch (error) {
    logger.error('[Webhook] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
