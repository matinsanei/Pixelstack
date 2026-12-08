import express, { Request, Response, NextFunction } from 'express';
import { eq, desc, sql, and, count, inArray, asc, type SQL } from 'drizzle-orm';
import { db, readDb } from '../../config/drizzle.js';
import { roles, userRoles, users } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '../../utils/ApiError.js';
import { lldapGetUser, lldapEnsureGroup, lldapAddUserToGroup, lldapRemoveUserFromGroup } from '../../services/lldap-client.js';

const PANEL_ROLE_SLUGS = ['admin', 'founder', 'cto'];
const AUTHELIA_GROUP = 'admins';

function isPanelRole(slug: string | null): boolean {
  return !!slug && PANEL_ROLE_SLUGS.includes(slug);
}

/**
 * Sync a platform user's LLDAP group membership based on whether the assigned
 * role is a panel role. No-op when the user doesn't exist in LLDAP yet or when
 * LLDAP is unreachable (the operation is best-effort; sync-roles re-runs it).
 */
async function syncLdapMembership(userEmail: string, hasPanel: boolean): Promise<void> {
  try {
    const existing = await lldapGetUser(userEmail);
    if (!existing) return;
    const adminsGroup = await lldapEnsureGroup(AUTHELIA_GROUP);
    const groupIds = existing.groups?.map((g) => g.id) || [];
    if (hasPanel && !groupIds.includes(adminsGroup.id)) {
      await lldapAddUserToGroup(userEmail, adminsGroup.id);
      logger.info(`[LLDAP] User ${userEmail} added to ${AUTHELIA_GROUP} group`);
    } else if (!hasPanel && groupIds.includes(adminsGroup.id)) {
      await lldapRemoveUserFromGroup(userEmail, adminsGroup.id);
      logger.info(`[LLDAP] User ${userEmail} removed from ${AUTHELIA_GROUP} group`);
    }
  } catch (err) {
    logger.warn(`[LLDAP] Membership sync skipped for ${userEmail}: ${(err as Error).message}`);
  }
}

const router = express.Router();

type RoleRow = typeof roles.$inferSelect;

// ─────────────────────────────────────────────────────────────────────────────
// Helper: shape a role row for the API response (kebab->camel not needed; the
// admin panel already reads snake_case fields for other endpoints, keep it flat).
// ─────────────────────────────────────────────────────────────────────────────

function shapeRole(r: RoleRow) {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description,
    color: r.color,
    icon: r.icon,
    permissions: r.permissions,
    isSystem: r.isSystem,
    isDefault: r.isDefault,
    priority: r.priority,
    isActive: r.isActive,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    memberCount: 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/roles — list all roles with member counts
// Query: ?search=&is_active=&sort=priority|created_at|name
// ─────────────────────────────────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search || '').trim();
    const isActive = req.query.is_active === 'false' ? false : req.query.is_active === 'true' ? true : undefined;
    const sort = String(req.query.sort || 'priority');

    let whereClause: SQL | undefined;
    if (search) {
      whereClause = orLike(search);
    }
    if (isActive !== undefined) {
      const activeClause = eq(roles.isActive, isActive);
      whereClause = whereClause ? and(whereClause, activeClause) : activeClause;
    }

    const orderBy =
      sort === 'created_at' ? desc(roles.createdAt) :
      sort === 'name' ? asc(roles.name) :
      asc(roles.priority);

    const roleRows = await readDb
      .select()
      .from(roles)
      .where(whereClause)
      .orderBy(orderBy);

    if (roleRows.length === 0) {
      return res.json({ success: true, data: [], total: 0 });
    }

    const roleIds = roleRows.map((r) => r.id);
    const counts = await readDb
      .select({ roleId: userRoles.roleId, count: count() })
      .from(userRoles)
      .where(inArray(userRoles.roleId, roleIds))
      .groupBy(userRoles.roleId);

    const countByRole = new Map(counts.map((c) => [c.roleId, Number(c.count)]));

    return res.json({
      success: true,
      data: roleRows.map((r) => ({ ...shapeRole(r), memberCount: countByRole.get(r.id) || 0 })),
      total: roleRows.length,
    });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/roles/:id — single role with member list
// ─────────────────────────────────────────────────────────────────────────────

router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: idParam } = req.params;
    const id = String(idParam);
    const roleRow = await readDb.select().from(roles).where(eq(roles.id, id)).limit(1);

    if (roleRow.length === 0) {
      throw new NotFoundError('Role not found');
    }

    const role = roleRow[0]!;
    const memberLinks = await readDb
      .select({
        userId: userRoles.userId,
        assignedBy: userRoles.assignedBy,
        assignedAt: userRoles.createdAt,
      })
      .from(userRoles)
      .where(eq(userRoles.roleId, id));

    const userIds = memberLinks.map((m) => m.userId);
    let members: Array<Record<string, unknown>> = [];
    if (userIds.length > 0) {
      const userRows = await readDb
        .select({
          id: users.id,
          email: users.email,
          phone: users.phone,
          firstName: users.firstName,
          lastName: users.lastName,
          isActive: users.isActive,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(inArray(users.id, userIds));

      const userById = new Map(userRows.map((u) => [u.id, u]));
      members = memberLinks.map((m) => ({
        ...userById.get(m.userId),
        assignedBy: m.assignedBy,
        assignedAt: m.assignedAt,
      }));
    }

    return res.json({
      success: true,
      data: { ...shapeRole(role), memberCount: memberLinks.length, members },
    });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/admin/roles — create a new role
// Body: { slug?, name, description?, color?, icon?, permissions[], priority?, isDefault? }
// ─────────────────────────────────────────────────────────────────────────────

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      name,
      slug,
      description,
      color,
      icon,
      permissions,
      priority,
      isDefault,
    } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new BadRequestError('Role name is required');
    }

    const finalSlug =
      (slug as string)?.trim()?.toLowerCase()?.replace(/[^a-z0-9-]/g, '-') ||
      name.trim().toLowerCase().replace(/\s+/g, '-');

    if (!/^[a-z0-9-]{2,50}$/.test(finalSlug)) {
      throw new BadRequestError('Invalid slug. Use 2-50 lowercase letters, digits or dashes.');
    }

    const existing = await db.select({ id: roles.id }).from(roles).where(eq(roles.slug, finalSlug)).limit(1);
    if (existing.length > 0) {
      throw new ConflictError(`A role with slug "${finalSlug}" already exists`);
    }

    const maxPrio = await db.select({ max: sql<number>`max(${roles.priority})` }).from(roles);
    const nextPriority = (maxPrio[0]?.max || 0) + 1;

    const [inserted] = await db
      .insert(roles)
      .values({
        slug: finalSlug,
        name: name.trim(),
        description: description?.trim() || null,
        color: color || '#3b82f6',
        icon: icon || 'Shield',
        permissions: Array.isArray(permissions) ? permissions : [],
        isDefault: !!isDefault,
        priority: typeof priority === 'number' ? priority : nextPriority,
      })
      .returning();

    logger.info(`[Admin] Role created: ${finalSlug} by ${(req as any).user?.email || 'admin'}`);
    return res.status(201).json({ success: true, data: shapeRole(inserted!) });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/admin/roles/:id — update a role (name/desc/color/permissions/etc.)
// ─────────────────────────────────────────────────────────────────────────────

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: idParam } = req.params;
    const id = String(idParam);
    const {
      name,
      description,
      color,
      icon,
      permissions,
      priority,
      isDefault,
      isActive,
    } = req.body || {};

    const existing = await db.select().from(roles).where(eq(roles.id, id)).limit(1);
    if (existing.length === 0) {
      throw new NotFoundError('Role not found');
    }

    const role = existing[0]!;
    if (role.isSystem && (name !== undefined && name.trim() !== role.name)) {
      throw new ForbiddenError('System roles cannot be renamed');
    }
    if (name !== undefined && (!name.trim() || typeof name !== 'string')) {
      throw new BadRequestError('Role name cannot be empty');
    }

    const [updated] = await db
      .update(roles)
      .set({
        name: name !== undefined ? name.trim() : role.name,
        description: description !== undefined ? description?.trim() || null : role.description,
        color: color !== undefined ? color : role.color,
        icon: icon !== undefined ? icon : role.icon,
        permissions: Array.isArray(permissions) ? permissions : role.permissions,
        priority: typeof priority === 'number' ? priority : role.priority,
        isDefault: isDefault !== undefined ? !!isDefault : role.isDefault,
        isActive: isActive !== undefined ? !!isActive : role.isActive,
        updatedAt: new Date(),
      })
      .where(eq(roles.id, id))
      .returning();

    logger.info(`[Admin] Role updated: ${updated!.slug} by ${(req as any).user?.email || 'admin'}`);
    return res.json({ success: true, data: shapeRole(updated!) });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/roles/:id — delete a non-system role
// ─────────────────────────────────────────────────────────────────────────────

router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: idParam } = req.params;
    const id = String(idParam);
    const existing = await db.select().from(roles).where(eq(roles.id, id)).limit(1);

    if (existing.length === 0) {
      throw new NotFoundError('Role not found');
    }

    const target = existing[0]!;

    if (target.isSystem) {
      throw new ForbiddenError('System roles cannot be deleted');
    }

    // If users still have this role as their legacy primary, fall back to customer.
    await db.transaction(async (tx) => {
      await tx.update(users).set({ role: 'customer', updatedAt: new Date() }).where(eq(users.role, target.slug));
      await tx.delete(roles).where(eq(roles.id, id));
    });
    logger.info(`[Admin] Role deleted: ${target.slug} by ${(req as any).user?.email || 'admin'}`);
    return res.json({ success: true, message: 'Role deleted' });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/admin/roles/:id/members — assign a role to a user
// Body: { userId }
// Also keeps legacy users.role in sync (a user gets the single "primary" role).
// ─────────────────────────────────────────────────────────────────────────────

router.post('/:id/members', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: idParam } = req.params;
    const id = String(idParam);
    const { userId } = req.body || {};

    if (!userId) {
      throw new BadRequestError('userId is required');
    }

    const [roleRow] = await db.select().from(roles).where(eq(roles.id, id)).limit(1);
    if (!roleRow) {
      throw new NotFoundError('Role not found');
    }
    const roleSlug = roleRow.slug;
    const roleName = roleRow.name;

    const [userRow] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!userRow) {
      throw new NotFoundError('User not found');
    }

    await db.transaction(async (tx) => {
      await tx
        .insert(userRoles)
        .values({
          userId,
          roleId: id,
          assignedBy: (req as any).user?.userId || null,
        })
        .onConflictDoNothing({ target: [userRoles.userId, userRoles.roleId] });

      // Keep legacy users.role in sync — the newly assigned role becomes primary.
      await tx.update(users).set({ role: roleSlug, updatedAt: new Date() }).where(eq(users.id, userId));
    });

    // Best-effort LLDAP sync: panel role → ensure admins group membership.
    if (userRow.email) {
      await syncLdapMembership(userRow.email, isPanelRole(roleSlug));
    }

    logger.info(`[Admin] Role ${roleSlug} assigned to user ${userId} by ${(req as any).user?.email || 'admin'}`);
    return res.status(201).json({ success: true, message: `Assigned ${roleName} to user` });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/roles/:id/members/:userId — remove a role from a user
// ─────────────────────────────────────────────────────────────────────────────

router.delete('/:id/members/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: idParam, userId: userIdParam } = req.params;
    const id = String(idParam);
    const userId = String(userIdParam);

    const [roleRow] = await db.select().from(roles).where(eq(roles.id, id)).limit(1);
    if (!roleRow) {
      throw new NotFoundError('Role not found');
    }
    if (roleRow.isSystem) {
      throw new ForbiddenError('Cannot remove members from a system role');
    }
    const roleSlug = roleRow.slug;

    const [userRow] = await db.select({ id: users.id, role: users.role, email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    if (!userRow) {
      throw new NotFoundError('User not found');
    }
    const userPrimaryRole = userRow.role;

    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, id)));

      // If the removed role was the legacy primary, fall back to customer.
      if (userPrimaryRole === roleSlug) {
        await tx.update(users).set({ role: 'customer', updatedAt: new Date() }).where(eq(users.id, userId));
      }
    });

    // Best-effort LLDAP sync: removed role may revoke panel access.
    if (userRow.email) {
      await syncLdapMembership(userRow.email, false);
    }

    logger.info(`[Admin] Role ${roleSlug} removed from user ${userId} by ${(req as any).user?.email || 'admin'}`);
    return res.json({ success: true, message: 'Member removed from role' });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Helper: search filter across name + slug + description
// ─────────────────────────────────────────────────────────────────────────────

function orLike(search: string) {
  return sql`(
    ${roles.name} ILIKE ${'%' + search + '%'} OR
    ${roles.slug} ILIKE ${'%' + search + '%'} OR
    COALESCE(${roles.description}, '') ILIKE ${'%' + search + '%'}
  )`;
}

export default router;