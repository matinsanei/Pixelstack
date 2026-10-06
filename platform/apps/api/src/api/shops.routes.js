// src/api/shops.routes.js
//
// Public shop resolution for storefronts (no secrets — mode, locales,
// brand, channel only). The web middleware calls this per host (cached)
// to decide catalog-vs-commerce UI, locale prefixing, and branding.
import express from 'express';
import { resolveShop, isKnownShopHost } from '../config/shops.js';
import { shopProfile } from '../config/shop-settings.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

router.get('/resolve', (req, res) => {
  try {
    const host =
      typeof req.query.host === 'string' && req.query.host
        ? req.query.host
        : req.headers.host || '';
    const hint = {
      shopId: typeof req.query.shop === 'string' ? req.query.shop : undefined,
      host,
    };
    const shop = resolveShop(hint);
    // known=false: host matched nothing (unknown subdomain / unregistered
    // domain). Profile still falls back to default for backward compat —
    // the edge decides whether to render "store not found".
    return res.json({ ...shopProfile(shop.id), known: isKnownShopHost(hint) });
  } catch (err) {
    logger.warn('[Shops] resolve failed:', err?.message || err);
    return res.status(500).json({ error: 'Shop resolution failed' });
  }
});

export default router;
