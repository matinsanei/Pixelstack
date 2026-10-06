import { Request, Response, NextFunction } from "express";
import { eq, and } from "drizzle-orm";
import { ForbiddenError } from "../utils/ApiError.js";
import { readDb } from "../config/drizzle.js";
import { shopMembers } from "../db/schema.js";
import { RequestContextStore } from "../core/request-context.js";

/**
 * Shop-scoped admin gate (Phase-1 multi-tenancy).
 *
 * Passes when:
 *   1. the caller is a PLATFORM admin (token roles include 'admin') — they
 *      manage every shop from the single admin panel; or
 *   2. the caller is a member of the REQUEST's shop with an admin-grade
 *      role in `shop_members` (owner | admin | manager).
 *
 * Must run AFTER authMiddleware (req.user) and AFTER requestContextMiddleware
 * (request shop). Unlike the global adminAuthMiddleware (platform-only),
 * this gate GRANTS shop owners access to their own shop's admin surfaces
 * without handing them other shops or platform internals.
 */
export const SHOP_ADMIN_ROLES = new Set(["owner", "admin", "manager"]);

export const shopAdminMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const userId =
      (req.user as { userId?: string } | undefined)?.userId ??
      (req.user as { sub?: string } | undefined)?.sub;
    if (!userId) {
      return next(new ForbiddenError("Authentication required."));
    }

    const roles = Array.isArray(
      (req.user as { roles?: unknown } | undefined)?.roles,
    )
      ? ((req.user as { roles: string[] }).roles ?? [])
      : [];
    if (roles.includes("admin")) return next(); // platform admin

    const shopId = RequestContextStore.get().shopId || "default";
    const [membership] = await readDb
      .select({ role: shopMembers.role })
      .from(shopMembers)
      .where(
        and(
          eq(shopMembers.userId, userId),
          eq(shopMembers.shopId, shopId),
        ),
      )
      .limit(1);

    if (membership && SHOP_ADMIN_ROLES.has(membership.role)) {
      return next();
    }
    return next(
      new ForbiddenError("Access denied. Shop admin privileges required."),
    );
  } catch (error) {
    return next(error);
  }
};
