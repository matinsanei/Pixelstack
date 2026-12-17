import express, { Request, Response, NextFunction } from "express";
import { eq, and, ne } from "drizzle-orm";
import { db, readDb } from "../../config/drizzle.js";
import { shopMembers, users } from "../../db/schema.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../../utils/ApiError.js";
import { RequestContextStore } from "../../core/request-context.js";
import { bindShopParam, isPlatformAdmin } from "../../middlewares/shopAdmin.middleware.js";
import { listShops } from "../../config/shops.js";
import { logger } from "../../utils/logger.js";

// Phase-1 multi-tenancy: per-shop staff management.
// Mounted under /api/admin (platform-admin gated in app.ts).
// Paths: /api/admin/shop-members/:shopId/members [...]

const router = express.Router();

async function requireMemberManager(req: Request, shopId: string): Promise<void> {
  if (isPlatformAdmin(req)) return;
  const callerId =
    (req.user as { userId?: string } | undefined)?.userId ??
    (req.user as { sub?: string } | undefined)?.sub;
  if (!callerId) {
    throw new ForbiddenError("Only shop owners or admins can manage members.");
  }
  const [membership] = await readDb
    .select({ role: shopMembers.role })
    .from(shopMembers)
    .where(and(eq(shopMembers.userId, callerId), eq(shopMembers.shopId, shopId)))
    .limit(1);
  if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
    throw new ForbiddenError("Only shop owners or admins can manage members.");
  }
}

export const MEMBER_ROLES = new Set([
  "owner",
  "admin",
  "manager",
  "staff",
  "viewer",
]);

function knownShopIds(): Set<string> {
  return new Set(listShops().map((s) => s.id));
}

/**
 * Re-scope the request to the :shopId path param.
 *
 * The admin panel runs on the platform host (context shop = 'default'), but
 * RLS hides every other shop's rows. Platform admins may act on any KNOWN
 * shop, so this middleware re-enters the AsyncLocalStorage context with the
 * target shop — downstream queries (RLS, tenant interceptor) then see the
 * right shop. Unknown :shopId → 404, never silent fallback.
 */
export function withParamShop(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const shopId = String(req.params.shopId || "").trim();
  if (!shopId || !knownShopIds().has(shopId)) {
    return next(new NotFoundError(`Unknown shop: '${shopId || "?"}'.`));
  }
  // Non-platform callers (shop admins) may only address their OWN shop —
  // requesting another shop's id is a 403 (bindShopParam throws).
  // Platform admins keep cross-shop access. Must run after authMiddleware
  // so req.user.shop is present.
  try {
    bindShopParam(req, shopId, "shopId");
  } catch (error) {
    return next(error);
  }
  const current = RequestContextStore.get();
  RequestContextStore.run({ ...current, shopId }, () => next());
}

router.use("/:shopId/members", withParamShop);

// GET /:shopId/members — list staff of one shop
router.get("/:shopId/members", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shopId = String(req.params.shopId);
    const rows = await readDb
      .select({
        userId: shopMembers.userId,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        role: shopMembers.role,
        createdAt: shopMembers.createdAt,
      })
      .from(shopMembers)
      .leftJoin(users, eq(users.id, shopMembers.userId))
      .where(eq(shopMembers.shopId, shopId));
    return res.json({ success: true, shopId, members: rows });
  } catch (error) {
    return next(error);
  }
});

// POST /:shopId/members { userId | email, role } — add/update staff
router.post("/:shopId/members", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shopId = String(req.params.shopId);
    await requireMemberManager(req, shopId);
    const role = String(req.body?.role || "").trim();
    if (!MEMBER_ROLES.has(role)) {
      throw new BadRequestError(
        `Invalid role. Allowed: ${[...MEMBER_ROLES].join(", ")}.`,
      );
    }

    // Resolve the user inside the target shop's context (RLS-scoped).
    const { userId, email } = req.body ?? {};
    let user: { id: string; email: string | null } | undefined;
    if (typeof userId === "string" && userId) {
      [user] = await readDb
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
    } else if (typeof email === "string" && email) {
      [user] = await readDb
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.email, email.trim().toLowerCase()))
        .limit(1);
    } else {
      throw new BadRequestError("Provide userId or email.");
    }
    if (!user) {
      throw new NotFoundError("User not found in this shop.");
    }

    await db
      .insert(shopMembers)
      .values({ userId: user.id, shopId, role })
      .onConflictDoUpdate({
        target: [shopMembers.userId, shopMembers.shopId],
        set: { role },
      });

    logger.info(
      `[ShopMembers] ${(req.user as { userId?: string } | undefined)?.userId ?? "?"} set ${user.id} → ${role} @ ${shopId}`,
    );
    return res.status(201).json({
      success: true,
      member: { userId: user.id, email: user.email, shopId, role },
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /:shopId/members/:userId — remove staff (never the last owner)
router.delete(
  "/:shopId/members/:userId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const shopId = String(req.params.shopId);
      await requireMemberManager(req, shopId);
      const memberId = String(req.params.userId);

      const [existing] = await readDb
        .select({ role: shopMembers.role })
        .from(shopMembers)
        .where(
          and(
            eq(shopMembers.userId, memberId),
            eq(shopMembers.shopId, shopId),
          ),
        )
        .limit(1);
      if (!existing) throw new NotFoundError("Membership not found.");

      if (existing.role === "owner") {
        const owners = await readDb
          .select({ userId: shopMembers.userId })
          .from(shopMembers)
          .where(
            and(
              eq(shopMembers.shopId, shopId),
              eq(shopMembers.role, "owner"),
              ne(shopMembers.userId, memberId),
            ),
          );
        if (owners.length === 0) {
          throw new BadRequestError(
            "Cannot remove the last owner of a shop. Assign another owner first.",
          );
        }
      }

      await db
        .delete(shopMembers)
        .where(
          and(
            eq(shopMembers.userId, memberId),
            eq(shopMembers.shopId, shopId),
          ),
        );

      logger.info(
        `[ShopMembers] ${(req.user as { userId?: string } | undefined)?.userId ?? "?"} removed ${memberId} @ ${shopId}`,
      );
      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
