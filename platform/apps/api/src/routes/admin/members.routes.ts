import express, { Request, Response, NextFunction } from 'express';
import { eq, desc, ilike, and, or, count } from 'drizzle-orm';
import { db, readDb } from '../../config/drizzle.js';
import { users, carts, sessions, orders, platformProfiles, userShops } from '../../db/schema.js';
import { ConflictError, NotFoundError, BadRequestError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';

const router = express.Router();

function parseQueryInt(val: string | undefined, fallback: number): number {
  return parseInt(String(val || ''), 10) || fallback;
}

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(parseQueryInt(req.query.limit as string, 20), 100);
    const offset = parseQueryInt(req.query.offset as string, 0);
    const search = String(req.query.search || '');
    const role = String(req.query.role || '');

    let whereClause = undefined;
    if (search) {
      whereClause = or(
        ilike(users.email, `%${search}%`),
        ilike(users.firstName, `%${search}%`),
        ilike(users.lastName, `%${search}%`),
        ilike(users.phone, `%${search}%`)
      );
    }
    if (role) {
      const roleFilter = eq(users.role, role);
      whereClause = whereClause ? and(whereClause, roleFilter) : roleFilter;
    }

    const members = await readDb
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        firstName: users.firstName,
        lastName: users.lastName,
        role: users.role,
        isActive: users.isActive,
        isVerified: users.isVerified,
        createdAt: users.createdAt,
        lastLogin: users.lastLogin,
        shopId: userShops.id,
        shopName: userShops.shopName,
        shopSlug: userShops.slug,
        isShopEnabled: userShops.isShopEnabled,
        isCmsEnabled: userShops.isCmsEnabled,
        shopStatus: userShops.status,
      })
      .from(users)
      .leftJoin(userShops, eq(userShops.userId, users.id))
      .where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const totalResult = await readDb
      .select({ count: count() })
      .from(users)
      .where(whereClause);

    res.json({
      success: true,
      data: members,
      total: totalResult[0]?.count || 0,
      limit,
      offset,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [total] = await readDb.select({ count: count() }).from(users);
    const [admins] = await readDb.select({ count: count() }).from(users).where(eq(users.role, 'admin'));
    const [customers] = await readDb.select({ count: count() }).from(users).where(eq(users.role, 'customer'));
    const [active] = await readDb.select({ count: count() }).from(users).where(eq(users.isActive, true));

    res.json({
      success: true,
      data: {
        total: total?.count || 0,
        admins: admins?.count || 0,
        customers: customers?.count || 0,
        active: active?.count || 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [member] = await readDb
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImage: users.profileImage,
        role: users.role,
        isActive: users.isActive,
        isVerified: users.isVerified,
        createdAt: users.createdAt,
        lastLogin: users.lastLogin,
        updatedAt: users.updatedAt,
        hubUsername: platformProfiles.username,
        hubVerified: platformProfiles.isVerified,
      })
      .from(users)
      .leftJoin(platformProfiles, eq(platformProfiles.userId, users.id))
      .where(eq(users.id, req.params.id as string))
      .limit(1);

    if (!member) {
      res.status(404).json({ success: false, error: 'Member not found' });
      return;
    }

    const [memberSessions] = await readDb
      .select({ count: count() })
      .from(sessions)
      .where(eq(sessions.userId, req.params.id as string));

    const [memberCart] = await readDb
      .select()
      .from(carts)
      .where(eq(carts.userId, req.params.id as string))
      .limit(1);

    const [memberShop] = await readDb
      .select()
      .from(userShops)
      .where(eq(userShops.userId, req.params.id as string))
      .limit(1);

    res.json({
      success: true,
      data: {
        ...member,
        activeSessions: memberSessions?.count || 0,
        cart: memberCart || null,
        shop: memberShop || null,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/members/:id/shop
 * Get user shop details
 */
router.get('/:id/shop', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.params.id as string;
    const [shop] = await readDb
      .select()
      .from(userShops)
      .where(eq(userShops.userId, memberId))
      .limit(1);

    res.json({
      success: true,
      data: shop || null,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/admin/members/:id/shop
 * Upsert or update user shop details and CMS state
 */
router.patch('/:id/shop', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.params.id as string;
    const [user] = await readDb
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        hubUsername: platformProfiles.username,
      })
      .from(users)
      .leftJoin(platformProfiles, eq(platformProfiles.userId, users.id))
      .where(eq(users.id, memberId))
      .limit(1);

    if (!user) {
      throw new NotFoundError('Member not found.');
    }

    const {
      shopName,
      slug,
      category,
      description,
      isShopEnabled,
      isCmsEnabled,
      status,
      phone,
    } = req.body;

    const [existingShop] = await readDb
      .select()
      .from(userShops)
      .where(eq(userShops.userId, memberId))
      .limit(1);

    let result;
    if (existingShop) {
      const updateData: Record<string, unknown> = {
        updatedAt: new Date(),
      };
      if (shopName !== undefined) updateData.shopName = String(shopName).trim();
      if (slug !== undefined) updateData.slug = String(slug).trim().toLowerCase();
      if (category !== undefined) updateData.category = String(category).trim();
      if (description !== undefined) updateData.description = description ? String(description) : null;
      if (isShopEnabled !== undefined) updateData.isShopEnabled = Boolean(isShopEnabled);
      if (isCmsEnabled !== undefined) updateData.isCmsEnabled = Boolean(isCmsEnabled);
      if (status !== undefined) updateData.status = String(status).trim();
      if (phone !== undefined) updateData.phone = phone ? String(phone) : null;

      const [updated] = await db
        .update(userShops)
        .set(updateData)
        .where(eq(userShops.id, existingShop.id))
        .returning();
      result = updated;
    } else {
      const defaultName = (shopName || `${user.firstName || user.hubUsername || 'Store'}'s Shop`).trim();
      const defaultSlug = (slug || user.hubUsername || user.email?.split('@')[0] || `shop-${memberId.slice(0, 8)}`).trim().toLowerCase();
      const [created] = await db
        .insert(userShops)
        .values({
          userId: memberId,
          shopName: defaultName,
          slug: defaultSlug,
          category: category || 'general',
          description: description || null,
          isShopEnabled: isShopEnabled !== undefined ? Boolean(isShopEnabled) : true,
          isCmsEnabled: isCmsEnabled !== undefined ? Boolean(isCmsEnabled) : true,
          status: status || 'approved',
          phone: phone || null,
        })
        .returning();
      result = created;
    }

    if (!result) {
      throw new BadRequestError('Failed to save shop details.');
    }

    logger.info(`[Admin] Updated shop for user ${memberId}: shopId=${result.id} isShopEnabled=${result.isShopEnabled} isCmsEnabled=${result.isCmsEnabled}`);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/members/:id/shop/toggle-shop
 * Quickly toggle shop enabled/disabled
 */
router.post('/:id/shop/toggle-shop', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.params.id as string;
    const [existingShop] = await readDb
      .select()
      .from(userShops)
      .where(eq(userShops.userId, memberId))
      .limit(1);

    if (existingShop) {
      const nextState = !existingShop.isShopEnabled;
      const [updated] = await db
        .update(userShops)
        .set({ isShopEnabled: nextState, updatedAt: new Date() })
        .where(eq(userShops.id, existingShop.id))
        .returning();
      res.json({ success: true, data: updated });
      return;
    }

    // If no shop row yet, create one
    const [user] = await readDb
      .select({
        id: users.id,
        firstName: users.firstName,
        hubUsername: platformProfiles.username,
        email: users.email,
      })
      .from(users)
      .leftJoin(platformProfiles, eq(platformProfiles.userId, users.id))
      .where(eq(users.id, memberId))
      .limit(1);

    if (!user) throw new NotFoundError('Member not found.');
    const defaultName = `${user.firstName || user.hubUsername || 'Store'}'s Shop`;
    const defaultSlug = (user.hubUsername || user.email?.split('@')[0] || `shop-${memberId.slice(0, 8)}`).toLowerCase();

    const [created] = await db
      .insert(userShops)
      .values({
        userId: memberId,
        shopName: defaultName,
        slug: defaultSlug,
        category: 'general',
        isShopEnabled: true,
        isCmsEnabled: true,
        status: 'approved',
      })
      .returning();

    res.json({ success: true, data: created });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/members/:id/shop/toggle-cms
 * Quickly toggle CMS enabled/disabled
 */
router.post('/:id/shop/toggle-cms', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.params.id as string;
    const [existingShop] = await readDb
      .select()
      .from(userShops)
      .where(eq(userShops.userId, memberId))
      .limit(1);

    if (existingShop) {
      const nextState = !existingShop.isCmsEnabled;
      const [updated] = await db
        .update(userShops)
        .set({ isCmsEnabled: nextState, updatedAt: new Date() })
        .where(eq(userShops.id, existingShop.id))
        .returning();
      res.json({ success: true, data: updated });
      return;
    }

    // If no shop row yet, create one
    const [user] = await readDb
      .select({
        id: users.id,
        firstName: users.firstName,
        hubUsername: platformProfiles.username,
        email: users.email,
      })
      .from(users)
      .leftJoin(platformProfiles, eq(platformProfiles.userId, users.id))
      .where(eq(users.id, memberId))
      .limit(1);

    if (!user) throw new NotFoundError('Member not found.');
    const defaultName = `${user.firstName || user.hubUsername || 'Store'}'s Shop`;
    const defaultSlug = (user.hubUsername || user.email?.split('@')[0] || `shop-${memberId.slice(0, 8)}`).toLowerCase();

    const [created] = await db
      .insert(userShops)
      .values({
        userId: memberId,
        shopName: defaultName,
        slug: defaultSlug,
        category: 'general',
        isShopEnabled: true,
        isCmsEnabled: true,
        status: 'approved',
      })
      .returning();

    res.json({ success: true, data: created });
    return;
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/admin/members/:id
 * Permanently removes a member. Cascades clean up sessions, cart, tickets,
 * reviews, roles and wallet rows (schema uses onDelete cascade/set-null).
 *
 * Guards:
 *  - cannot delete your own account
 *  - cannot delete the last remaining admin
 *  - cannot delete a member with order history (financial integrity)
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const memberId = req.params.id as string;
    const actorId = (req as Request & { user?: { userId?: string } }).user?.userId;

    if (actorId && memberId === actorId) {
      throw new BadRequestError('You cannot delete your own account.');
    }

    const [member] = await readDb
      .select({
        id: users.id,
        role: users.role,
        email: users.email,
        phone: users.phone,
      })
      .from(users)
      .where(eq(users.id, memberId))
      .limit(1);

    if (!member) {
      throw new NotFoundError('Member not found.');
    }

    if (member.role === 'admin') {
      const [adminCount] = await readDb
        .select({ count: count() })
        .from(users)
        .where(eq(users.role, 'admin'));
      if ((adminCount?.count || 0) <= 1) {
        throw new ConflictError('Cannot delete the last admin account.');
      }
    }

    const [orderCount] = await readDb
      .select({ count: count() })
      .from(orders)
      .where(eq(orders.userId, memberId));
    if ((orderCount?.count || 0) > 0) {
      throw new ConflictError(
        'Cannot delete a member with order history. Anonymize the account instead.',
      );
    }

    await db.transaction(async (tx) => {
      await tx.delete(users).where(eq(users.id, memberId));
    });

    logger.info(`[Admin] Deleted member ${memberId} (${member.email || member.phone || 'no-contact'})`);
    res.json({ success: true, message: 'Member deleted.' });
  } catch (error) {
    next(error);
  }
});

export default router;
