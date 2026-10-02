// src/api/catalog.routes.js
//
// Public catalog reads for catalog-mode shops (no Saleor needed).
// Shop resolves from the request context (host/header/channel); every query
// is scoped to that shop's rows. Response shape mirrors the storefront
// product cards so the frontend reuses its components.
import express from 'express';
import { db } from '../config/drizzle.js';
import { catalogItems } from '../db/schema.js';
import { RequestContextStore } from '../core/request-context.js';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

const router = express.Router();

function shopId() {
  return RequestContextStore.get().shopId || 'default';
}

function present(row, locale) {
  const names = row.names || {};
  const descriptions = row.descriptions || {};
  const images = Array.isArray(row.images) ? row.images : [];
  return {
    id: row.id,
    slug: row.slug,
    name: names[locale] || names.fa || names.en || row.slug,
    description: descriptions[locale] || descriptions.fa || descriptions.en || '',
    price: row.price,
    currency: row.currency,
    images,
    image: images[0] || null,
    category: row.category,
  };
}

// GET /api/catalog/items?search=&category=&limit=&offset=&locale=fa
router.get('/items', async (req, res) => {
  try {
    const shop = shopId();
    const locale = req.query.locale === 'en' ? 'en' : 'fa';
    const limit = Math.min(parseInt(req.query.limit || '20', 10) || 20, 100);
    const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);
    const search = (req.query.search || '').trim();
    const category = (req.query.category || '').trim();

    const conds = [eq(catalogItems.shopId, shop), eq(catalogItems.active, true)];
    if (category) conds.push(eq(catalogItems.category, category));
    if (search) {
      conds.push(
        or(
          ilike(catalogItems.slug, `%${search}%`),
          ilike(catalogItems.category, `%${search}%`),
        ),
      );
    }
    const rows = await db
      .select()
      .from(catalogItems)
      .where(and(...conds))
      .orderBy(desc(catalogItems.sortOrder), desc(catalogItems.createdAt))
      .limit(limit)
      .offset(offset);
    // Locale name/description match happens in JS (jsonb i18n maps).
    const q = search.toLowerCase();
    const filtered = q
      ? rows.filter((r) => {
          const hay = `${r.slug} ${JSON.stringify(r.names)} ${JSON.stringify(r.descriptions)}`.toLowerCase();
          return hay.includes(q);
        })
      : rows;
    return res.json({ items: filtered.map((r) => present(r, locale)), shop });
  } catch (err) {
    logger.error('[Catalog] list failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog unavailable' });
  }
});

// GET /api/catalog/items/:slug?locale=fa
router.get('/items/:slug', async (req, res) => {
  try {
    const shop = shopId();
    const locale = req.query.locale === 'en' ? 'en' : 'fa';
    const rows = await db
      .select()
      .from(catalogItems)
      .where(
        and(
          eq(catalogItems.shopId, shop),
          eq(catalogItems.slug, req.params.slug),
          eq(catalogItems.active, true),
        ),
      )
      .limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Not found' });
    return res.json({ item: present(rows[0], locale), shop });
  } catch (err) {
    logger.error('[Catalog] detail failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog unavailable' });
  }
});

// GET /api/catalog/categories — distinct active categories for the shop.
router.get('/categories', async (_req, res) => {
  try {
    const shop = shopId();
    const rows = await db
      .selectDistinct({ category: catalogItems.category })
      .from(catalogItems)
      .where(and(eq(catalogItems.shopId, shop), eq(catalogItems.active, true)));
    return res.json({
      categories: rows.map((r) => r.category).filter(Boolean),
      shop,
    });
  } catch (err) {
    logger.error('[Catalog] categories failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog unavailable' });
  }
});

export default router;
