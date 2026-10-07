import { Router, Request, Response } from 'express';
import { db } from '../../config/drizzle.js';
import { catalogItems, orders } from '../../db/schema.js';
import { and, desc, eq, sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import { bindShopParam } from '../../middlewares/shopAdmin.middleware.js';
import { RequestContextStore } from '../../core/request-context.js';
import { getShop } from '../../config/shops.js';

const router = Router();

// Re-scope the request to the TARGET shop (query param for platform
// admins, own token shop for shop admins — enforced by targetShop).
// Without this, RLS (app_user + FORCE RLS) hides every non-context shop's
// rows and cross-shop admin reads silently return zero rows.
router.use((req, _res, next) => {
  try {
    const shop = targetShop(req);
    const current = RequestContextStore.get();
    if (current.shopId === shop) return next();
    RequestContextStore.run({ ...current, shopId: shop }, () => next());
  } catch (error) {
    return next(error);
  }
});

function targetShop(req: Request): string {
  const q = typeof req.query.shop === 'string' ? req.query.shop : '';
  // Non-platform callers are bound to their own token shop: ?shop= is
  // ignored for them (another shop's id → 403 inside bindShopParam).
  const bound = bindShopParam(req, q || undefined) ?? 'default';
  if (bound && getShop(bound)) return bound;
  return 'default';
}

const pick = (body: any) => ({
  slug: String(body.slug || '').trim(),
  names: body.names && typeof body.names === 'object' ? body.names : {},
  descriptions: body.descriptions && typeof body.descriptions === 'object' ? body.descriptions : {},
  price: body.price ?? null,
  currency: body.currency || 'IRT',
  images: Array.isArray(body.images) ? body.images : [],
  category: body.category || null,
  sortOrder: Number.isInteger(body.sortOrder) ? body.sortOrder : 0,
  active: body.active !== false,
});

// GET /api/admin/catalog?shop=<id> — list (incl. inactive) for the panel.
router.get('/', async (req: Request, res: Response) => {
  try {
    const shop = targetShop(req);
    const rows = await db
      .select()
      .from(catalogItems)
      .where(eq(catalogItems.shopId, shop))
      .orderBy(desc(catalogItems.sortOrder), desc(catalogItems.createdAt))
      .limit(500);
    return res.json({ items: rows, shop });
  } catch (err: any) {
    // bindShopParam throws ForbiddenError (403) when a non-platform caller
    // addresses another shop — surface it as 403, not 500.
    if (err?.statusCode === 403) return res.status(403).json({ error: err?.message || 'Forbidden' });
    logger.error('[AdminCatalog] list failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog unavailable' });
  }
});

// POST /api/admin/catalog?shop=<id>
router.post('/', async (req: Request, res: Response) => {
  try {
    const shop = targetShop(req);
    const data = pick(req.body || {});
    if (!data.slug) return res.status(400).json({ error: 'slug is required' });
    const [row] = await db.insert(catalogItems).values({ ...data, shopId: shop }).returning();
    return res.status(201).json({ item: row, shop });
  } catch (err: any) {
    // bindShopParam throws ForbiddenError (403) when a non-platform caller
    // addresses another shop — surface it as 403, not 500.
    if (err?.statusCode === 403) return res.status(403).json({ error: err?.message || 'Forbidden' });
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'slug already exists for this shop' });
    }
    logger.error('[AdminCatalog] create failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog write failed' });
  }
});

// PATCH /api/admin/catalog/:id?shop=<id>
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const shop = targetShop(req);
    const data = pick(req.body || {});
    if (data.slug === '') return res.status(400).json({ error: 'slug is required' });
    const id = String(req.params.id || '');
    const rows = await db
      .update(catalogItems)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(catalogItems.id, id), eq(catalogItems.shopId, shop)))
      .returning();
    if (!rows[0]) return res.status(404).json({ error: 'Not found' });
    return res.json({ item: rows[0], shop });
  } catch (err: any) {
    // bindShopParam throws ForbiddenError (403) when a non-platform caller
    // addresses another shop — surface it as 403, not 500.
    if (err?.statusCode === 403) return res.status(403).json({ error: err?.message || 'Forbidden' });
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'slug already exists for this shop' });
    }
    logger.error('[AdminCatalog] update failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog write failed' });
  }
});

// DELETE /api/admin/catalog/:id?shop=<id>
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const shop = targetShop(req);
    const { sql } = await import('drizzle-orm');
    await db.execute(
      sql`DELETE FROM catalog_items WHERE id = ${req.params.id}::uuid AND shop_id = ${shop}`,
    );
    return res.json({ success: true, shop });
  } catch (err: any) {
    // bindShopParam throws ForbiddenError (403) when a non-platform caller
    // addresses another shop — surface it as 403, not 500.
    if (err?.statusCode === 403) return res.status(403).json({ error: err?.message || 'Forbidden' });
    logger.error('[AdminCatalog] delete failed:', err?.message || err);
    return res.status(500).json({ error: 'Catalog write failed' });
  }
});

// GET /api/admin/catalog/orders?shop=<id>&status= — incoming catalog orders
// (source='catalog' in metadata), newest first. Powers the seller's order
// board; status changes go through the existing orders endpoints.
router.get('/orders/list', async (req: Request, res: Response) => {
  try {
    const shop = targetShop(req);
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const conds = [
      eq(orders.shopId, shop),
      sql`(${orders.metadata}->>'source') = 'catalog'`,
    ];
    if (status) conds.push(eq(orders.status as any, status as any));
    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        totalAmount: orders.totalAmount,
        currency: orders.currency,
        metadata: orders.metadata,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(and(...conds))
      .orderBy(desc(orders.createdAt))
      .limit(200);
    return res.json({ items: rows, shop });
  } catch (err: any) {
    // bindShopParam throws ForbiddenError (403) when a non-platform caller
    // addresses another shop — surface it as 403, not 500.
    if (err?.statusCode === 403) return res.status(403).json({ error: err?.message || 'Forbidden' });
    logger.error('[AdminCatalog] orders failed:', err?.message || err);
    return res.status(500).json({ error: 'Orders unavailable' });
  }
});

export default router;
