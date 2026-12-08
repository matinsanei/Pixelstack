import express, { Request, Response, NextFunction } from 'express';
import { eq, inArray } from 'drizzle-orm';
import { db } from '../../config/drizzle.js';
import { users, userRoles, roles } from '../../db/schema.js';
import { logger } from '../../utils/logger.js';
import {
  lldapListUsers,
  lldapGetUser,
  lldapCreateUser,
  lldapUpdateUser,
  lldapDeleteUser,
  lldapEnsureGroup,
  lldapAddUserToGroup,
  lldapRemoveUserFromGroup,
  lldapListGroups,
  lldapSetPassword,
} from '../../services/lldap-client.js';
import { BadRequestError, NotFoundError } from '../../utils/ApiError.js';

const router = express.Router();

/**
 * Roles that grant panel access. Members of these roles are synced to LLDAP
 * and placed in the `admins` group so Authelia lets them through.
 */
const PANEL_ROLE_SLUGS = ['admin', 'founder', 'cto'];
const AUTHELIA_GROUP = 'admins';

function isPanelRole(slug: string | null): boolean {
  return !!slug && PANEL_ROLE_SLUGS.includes(slug);
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/lldap/status — LLDAP reachability + user/group counts
// ─────────────────────────────────────────────────────────────────────────────

router.get('/status', async (_req: Request, res: Response) => {
  try {
    const [usersList, groupsList] = await Promise.all([lldapListUsers(), lldapListGroups()]);
    const adminsGroup = groupsList.find((g) => g.displayName === AUTHELIA_GROUP);
    return res.json({
      success: true,
      data: {
        reachable: true,
        userCount: usersList.length,
        groupCount: groupsList.length,
        adminsGroup: adminsGroup ? { id: adminsGroup.id, memberCount: adminsGroup.users.length } : null,
        users: usersList.map((u) => ({ id: u.id, email: u.email, displayName: u.displayName })),
      },
    });
  } catch (err: unknown) {
    return res.status(503).json({
      success: false,
      message: err instanceof Error ? err.message : 'LLDAP unreachable',
      reachable: false,
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/admin/lldap/provision — create/update an LLDAP user for a platform user
// Body: { userId, password? }  — password required on first provisioning
// Places the user in the `admins` group if they hold a panel role.
// ─────────────────────────────────────────────────────────────────────────────

router.post('/provision', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { userId, password } = req.body || {};
    if (!userId) {
      throw new BadRequestError('userId is required');
    }

    const [userRow] = await db
      .select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!userRow) {
      throw new NotFoundError('User not found');
    }
    if (!userRow.email) {
      throw new BadRequestError('User has no email — cannot be provisioned to LLDAP');
    }

    const userLinks = await db
      .select({ roleId: userRoles.roleId })
      .from(userRoles)
      .where(eq(userRoles.userId, userId));
    const roleIds = userLinks.map((l) => l.roleId);
    let hasPanel = false;
    if (roleIds.length > 0) {
      const roleRows = await db.select({ slug: roles.slug }).from(roles).where(inArray(roles.id, roleIds));
      hasPanel = roleRows.some((r) => isPanelRole(r.slug));
    }
    // Fallback: legacy users.role column may be authoritative pre-backfill.
    if (!hasPanel) {
      const legacy = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
      hasPanel = isPanelRole(legacy[0]?.role ?? null);
    }

    const displayName = [userRow.firstName, userRow.lastName].filter(Boolean).join(' ') || userRow.email;
    const lldapUserId = userRow.email;

    let created = false;
    let existing = await lldapGetUser(lldapUserId);
    if (!existing) {
      await lldapCreateUser({
        id: lldapUserId,
        email: userRow.email,
        displayName,
        firstName: userRow.firstName || undefined,
        lastName: userRow.lastName || undefined,
      });
      created = true;
      existing = await lldapGetUser(lldapUserId);
    } else {
      await lldapUpdateUser({
        id: lldapUserId,
        email: userRow.email,
        displayName,
        firstName: userRow.firstName || undefined,
        lastName: userRow.lastName || undefined,
      });
    }

    if (!password && created) {
      throw new BadRequestError('password is required when provisioning a new user');
    }

    // Set/rotate password only when explicitly provided.
    if (password) {
      await lldapSetPassword(lldapUserId, password);
    }

    // Manage admins group membership based on panel role.
    const adminsGroup = await lldapEnsureGroup(AUTHELIA_GROUP);
    const groupIds = existing?.groups?.map((g) => g.id) || [];
    if (hasPanel) {
      if (!groupIds.includes(adminsGroup.id)) {
        await lldapAddUserToGroup(lldapUserId, adminsGroup.id);
      }
    } else if (groupIds.includes(adminsGroup.id)) {
      await lldapRemoveUserFromGroup(lldapUserId, adminsGroup.id);
    }

    logger.info(`[LLDAP] ${created ? 'Provisioned' : 'Updated'} user ${lldapUserId} (panel: ${hasPanel}) by ${(req as any).user?.email || 'admin'}`);
    return res.status(created ? 201 : 200).json({
      success: true,
      data: {
        userId: lldapUserId,
        created,
        hasPanel,
        group: hasPanel ? AUTHELIA_GROUP : null,
        passwordProvided: !!password,
      },
    });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/lldap/users/:id — delete an LLDAP user
// ─────────────────────────────────────────────────────────────────────────────

router.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: idParam } = req.params;
    const id = String(idParam);
    const existing = await lldapGetUser(id);
    if (!existing) {
      throw new NotFoundError('LLDAP user not found');
    }
    await lldapDeleteUser(id);
    logger.info(`[LLDAP] Deleted user ${id} by ${(req as any).user?.email || 'admin'}`);
    return res.json({ success: true, message: 'LLDAP user deleted' });
  } catch (err: unknown) {
    return next(err);
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/admin/lldap/sync-roles — (re)sync all panel-role members into LLDAP
// Creates missing users (password required for new ones — skip password-less).
// ─────────────────────────────────────────────────────────────────────────────

router.post('/sync-roles', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const links = await db
      .select({
        userId: userRoles.userId,
        roleSlug: roles.slug,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .innerJoin(users, eq(userRoles.userId, users.id));

    const panelLinks = links.filter((l) => isPanelRole(l.roleSlug) && !!l.email);
    const adminsGroup = await lldapEnsureGroup(AUTHELIA_GROUP);

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const link of panelLinks) {
      const lldapUserId = link.email as string;
      let existing = await lldapGetUser(lldapUserId);
      const displayName = [link.firstName, link.lastName].filter(Boolean).join(' ') || link.email;
      if (!existing) {
        // Cannot create without a password — report and skip (admin provisions manually).
        skipped += 1;
        continue;
      }
      await lldapUpdateUser({
        id: lldapUserId,
        email: link.email as string,
        displayName: displayName as string,
        firstName: link.firstName || undefined,
        lastName: link.lastName || undefined,
      });
      updated += 1;
      const groupIds = existing.groups?.map((g) => g.id) || [];
      if (!groupIds.includes(adminsGroup.id)) {
        await lldapAddUserToGroup(lldapUserId, adminsGroup.id);
      }
    }

    logger.info(`[LLDAP] sync-roles done: ${updated} updated, ${created} created, ${skipped} skipped (no LLDAP user/password)`);
    return res.json({
      success: true,
      data: { created, updated, skipped, panelMembers: panelLinks.length },
    });
  } catch (err: unknown) {
    return next(err);
  }
});

export default router;