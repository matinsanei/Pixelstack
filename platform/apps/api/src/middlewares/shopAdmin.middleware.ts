import { Request, Response, NextFunction } from "express";
import { eq, and } from "drizzle-orm";
import { ForbiddenError } from "../utils/ApiError.js";
import { db } from "../config/drizzle.js";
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

/** True when the caller is a platform admin (manages every shop). */
export function isPlatformAdmin(req: Request): boolean {
  const roles = (req.user as { roles?: unknown } | undefined)?.roles;
  return Array.isArray(roles) && (roles as string[]).includes("admin");
}

/** Shop the caller's token was minted for ('default' for legacy tokens). */
export function tokenShop(req: Request): string {
  const shop = (req.user as { shop?: unknown } | undefined)?.shop;
  return (typeof shop === "string" && shop) || "default";
}

/**
 * Bind a caller-supplied shop selector (`:shopId` param or `?shop=` value)
 * to the caller's own shop.
 *
 * Platform admins pass through untouched (cross-shop work is their job).
 * Everyone else MUST address their own token shop — requesting another
 * shop's id is a 403, and omitting it resolves to the token shop instead
 * of 'default'. This turns every `?shop=`/`:shopId` route from
 * caller-controlled into self-scoped the moment non-platform roles can
 * reach it.
 *
 * Must run AFTER authMiddleware (req.user.shop).
 */
export function bindShopParam(
  req: Request,
  raw: string | undefined,
  paramName = "shop",
): string | undefined {
  if (isPlatformAdmin(req)) return (raw || "").trim() || undefined;
  const own = tokenShop(req);
  const want = (raw || "").trim();
  if (!want) return own;
  if (want !== own) {
    throw new ForbiddenError(`Access denied to ${paramName} '${want}'.`);
  }
  return own;
}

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
    // Authorization must use the primary pool: a lagging read replica could
    // still report membership for a manager who was just removed.
    const [membership] = await db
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
