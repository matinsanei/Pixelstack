import express, { Request, Response, NextFunction } from 'express';
import { eq, desc, sql, and, count, isNull, or } from 'drizzle-orm';
import { db, readDb } from '../../config/drizzle.js';
import { carts, users, orders } from '../../db/schema.js';
import { fetchProductsByVariantIds } from '../../services/productDetails.service.js';

const router = express.Router();

function parseQueryInt(val: string | undefined, fallback: number): number {
  return parseInt(String(val || ''), 10) || fallback;
}

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(parseQueryInt(req.query.limit as string, 20), 100);
    const offset = parseQueryInt(req.query.offset as string, 0);
    const type = String(req.query.type || 'all');
    const status = String(req.query.status || 'all');
    const search = String(req.query.search || '');

    let whereConditions = [];

    if (type === 'guest') whereConditions.push(isNull(carts.userId));
    else if (type === 'registered') whereConditions.push(sql`${carts.userId} IS NOT NULL`);

    if (search) {
      whereConditions.push(or(
        sql`${users.email} ILIKE ${'%' + search + '%'}`,
        sql`${users.firstName} ILIKE ${'%' + search + '%'}`,
        sql`${users.lastName} ILIKE ${'%' + search + '%'}`,
        sql`${carts.guestId} ILIKE ${'%' + search + '%'}`
      ));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const cartList = await readDb
      .select({
        id: carts.id,
        userId: carts.userId,
        guestId: carts.guestId,
        items: carts.items,
        lastActivity: carts.lastActivity,
        createdAt: carts.createdAt,
        updatedAt: carts.updatedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
        userPhone: users.phone,
      })
      .from(carts)
      .leftJoin(users, eq(carts.userId, users.id))
      .where(whereClause)
      .orderBy(desc(carts.lastActivity))
      .limit(limit)
      .offset(offset);

    const totalResult = await readDb
      .select({ count: count() })
      .from(carts)
      .where(whereClause);

    let enriched = cartList.map(cart => {
      const items = Array.isArray(cart.items) ? (cart.items as Record<string, unknown>[]) : [];
      const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
      const hoursSinceActivity = cart.lastActivity
        ? Math.round((Date.now() - new Date(cart.lastActivity).getTime()) / (1000 * 60 * 60))
        : null;

      let health = 'active';
      if (!cart.userId) health = 'guest';
      if (hoursSinceActivity !== null && hoursSinceActivity > 24) health = 'stale';
      if (hoursSinceActivity !== null && hoursSinceActivity > 72) health = 'abandoned';
      if (totalQuantity >= 10) health = 'heavy';

      return {
        ...cart,
        itemCount: items.length,
        totalQuantity,
        isGuest: !cart.userId,
        customerName: cart.userFirstName
          ? `${cart.userFirstName} ${cart.userLastName || ''}`.trim()
          : null,
        hoursSinceActivity,
        health,
      };
    });

    if (status === 'abandoned') {
      enriched = enriched.filter(c => c.health === 'abandoned');
    } else if (status === 'heavy') {
      enriched = enriched.filter(c => c.totalQuantity >= 10);
    } else if (status === 'stale') {
      enriched = enriched.filter(c => c.health === 'stale' || c.health === 'abandoned');
    }

    res.json({
      success: true,
      data: enriched,
      total: status === 'all' ? (totalResult[0]?.count || 0) : enriched.length,
      limit,
      offset,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [total] = await readDb.select({ count: count() }).from(carts);
    const [guest] = await readDb.select({ count: count() }).from(carts).where(isNull(carts.userId));
    const [registered] = await readDb.select({ count: count() }).from(carts).where(sql`${carts.userId} IS NOT NULL`);

    const staleThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const abandonedThreshold = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    const heavyThreshold = 10;

    const [stale] = await readDb.select({ count: count() }).from(carts)
      .where(sql`${carts.lastActivity} < ${staleThreshold}`);
    const [abandoned] = await readDb.select({ count: count() }).from(carts)
      .where(sql`${carts.lastActivity} < ${abandonedThreshold}`);

    const [heavy] = await readDb.select({ count: count() }).from(carts)
      .where(sql`jsonb_array_length(${carts.items}) >= ${heavyThreshold}`);

    const [unpaidOrders] = await readDb.select({ count: count() }).from(orders)
      .where(eq(orders.paymentStatus, 'unpaid'));

    const [failedPayments] = await readDb.select({ count: count() }).from(orders)
      .where(or(
        sql`${orders.paymentStatus} = 'unpaid' AND ${orders.status} = 'cancelled'`,
        sql`${orders.status} = 'refunded'`
      ));

    const [totalOrdersValue] = await readDb.select({
      total: sql`COALESCE(SUM(${orders.totalAmount}::numeric), 0)`,
    }).from(orders).where(eq(orders.paymentStatus, 'unpaid'));

    res.json({
      success: true,
      data: {
        total: total?.count || 0,
        guest: guest?.count || 0,
        registered: registered?.count || 0,
        stale: stale?.count || 0,
        abandoned: abandoned?.count || 0,
        heavy: heavy?.count || 0,
        unpaidOrders: unpaidOrders?.count || 0,
        failedPayments: failedPayments?.count || 0,
        unpaidOrdersValue: Number(totalOrdersValue?.total || 0),
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/payment-issues', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(parseQueryInt(req.query.limit as string, 20), 100);
    const offset = parseQueryInt(req.query.offset as string, 0);

    const issueOrders = await readDb
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        totalAmount: orders.totalAmount,
        paidAmount: orders.paidAmount,
        currency: orders.currency,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(or(
        eq(orders.paymentStatus, 'unpaid'),
        eq(orders.paymentStatus, 'partially_paid'),
        eq(orders.status, 'refunded'),
      ))
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await readDb
      .select({ count: count() })
      .from(orders)
      .where(or(
        eq(orders.paymentStatus, 'unpaid'),
        eq(orders.paymentStatus, 'partially_paid'),
        eq(orders.status, 'refunded'),
      ));

    res.json({
      success: true,
      data: issueOrders.map(o => ({
        ...o,
        customerName: o.userFirstName
          ? `${o.userFirstName} ${o.userLastName || ''}`.trim()
          : null,
        unpaidAmount: Number(o.totalAmount || 0) - Number(o.paidAmount || 0),
      })),
      total: totalResult?.count || 0,
      limit,
      offset,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [cart] = await readDb
      .select({
        id: carts.id,
        userId: carts.userId,
        guestId: carts.guestId,
        items: carts.items,
        lastActivity: carts.lastActivity,
        createdAt: carts.createdAt,
        updatedAt: carts.updatedAt,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
        userPhone: users.phone,
        userRole: users.role,
        userIsActive: users.isActive,
      })
      .from(carts)
      .leftJoin(users, eq(carts.userId, users.id))
      .where(eq(carts.id, req.params.id as string))
      .limit(1);

    if (!cart) {
      res.status(404).json({ success: false, error: 'Cart not found' });
      return;
    }

    const rawItems = Array.isArray(cart.items) ? (cart.items as Record<string, unknown>[]) : [];

    const variantIds = rawItems
      .map(i => String(i.variantId || ''))
      .filter(Boolean);

    const variantMap = await fetchProductsByVariantIds(variantIds) as Record<string, Record<string, unknown>>;

    const enrichedItems = rawItems.map(item => ({
      variantId: item.variantId,
      quantity: item.quantity,
      addedAt: item.addedAt,
      product: variantMap[String(item.variantId)] || null,
    }));

    const totalQuantity = rawItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const estimatedTotal = enrichedItems.reduce((sum, item) => {
      const p = item.product as Record<string, unknown> | null;
      const price = Number(p?.price) || 0;
      return sum + (price * (Number(item.quantity) || 0));
    }, 0);
    const hoursSinceActivity = cart.lastActivity
      ? Math.round((Date.now() - new Date(cart.lastActivity).getTime()) / (1000 * 60 * 60))
      : null;

    let relatedOrders: Record<string, unknown>[] = [];
    if (cart.userId) {
      relatedOrders = await readDb
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          status: orders.status,
          paymentStatus: orders.paymentStatus,
          totalAmount: orders.totalAmount,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(eq(orders.userId, cart.userId))
        .orderBy(desc(orders.createdAt))
        .limit(5);
    }

    res.json({
      success: true,
      data: {
        ...cart,
        items: enrichedItems,
        itemCount: enrichedItems.length,
        totalQuantity,
        estimatedTotal: Math.round(estimatedTotal),
        estimatedCurrency: enrichedItems[0]?.product?.currency || 'USD',
        isGuest: !cart.userId,
        customerName: cart.userFirstName
          ? `${cart.userFirstName} ${cart.userLastName || ''}`.trim()
          : null,
        hoursSinceActivity,
        relatedOrders,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [deleted] = await db
      .delete(carts)
      .where(eq(carts.id, req.params.id as string))
      .returning();

    if (!deleted) {
      res.status(404).json({ success: false, error: 'Cart not found' });
      return;
    }

    res.json({ success: true, message: 'Cart deleted' });
  } catch (error) {
    next(error);
  }
});

export default router;
