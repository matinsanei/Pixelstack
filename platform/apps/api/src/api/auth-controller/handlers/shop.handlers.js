// apps/api/src/api/auth-controller/handlers/shop.handlers.js
//
// Tenant-staff login (Phase-1 multi-tenancy).
//
// POST /api/auth/shop/login { shop, identifier, password }
//
// Unlike customer login (which inherits the request shop from host/header),
// staff EXPLICITLY name the shop they administer. The whole flow runs inside
// runAsShop(shop), so the scoped auth services resolve the account of THAT
// shop only — a password valid on shop A never authenticates on shop B — and
// a shop_members row with an admin-grade role is required on top.
//
// Success issues the standard token pair with the shop claim set, so the
// existing authMiddleware gate (token shop == request shop) and
// shopAdminMiddleware (membership check) apply unchanged downstream.

import { db } from "../../../config/drizzle.js";
import { shopMembers } from "../../../db/schema.js";
import { and, eq } from "drizzle-orm";
import { getShop } from "../../../config/shops.js";
import { runAsShop } from "../../../core/tenant-scope.js";
import { SHOP_ADMIN_ROLES } from "../../../middlewares/shopAdmin.middleware.js";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";

export const handleShopLogin = async (req, res, next) => {
  try {
    const shop = String(req.body?.shop || "").trim();
    const identifier = String(req.body?.identifier || req.body?.email || req.body?.phone || "").trim();
    const { password } = req.body || {};

    if (!shop || !identifier || !password) {
      const error = new Error("shop, identifier and password are required.");
      error.statusCode = 400;
      throw error;
    }
    if (!getShop(shop)) {
      const error = new Error(`Unknown shop: '${shop}'.`);
      error.statusCode = 404;
      throw error;
    }

    // Everything below resolves inside the target shop's context.
    const result = await runAsShop(shop, async () => {
      const isEmail = identifier.includes("@");
      const user = isEmail
        ? await userService.loginWithEmailPassword(identifier, password)
        : await userService.loginWithPhonePassword(identifier, password);

      const [membership] = await db
        .select({ role: shopMembers.role })
        .from(shopMembers)
        .where(and(eq(shopMembers.userId, user.id), eq(shopMembers.shopId, shop)))
        .limit(1);

      if (!membership || !SHOP_ADMIN_ROLES.has(membership.role)) {
        const error = new Error("Access denied. Shop admin privileges required.");
        error.statusCode = 403;
        throw error;
      }

      const sessionInfo = getSessionInfo(req);
      const deviceId = req.body?.deviceId || req.headers["x-device-id"] || null;
      const { accessToken } = await createSessionAndSetCookie(
        res,
        user,
        sessionInfo,
        deviceId,
        "password-shop-admin",
      );
      return { user, membership, accessToken };
    });

    logger.info(`[Auth] Shop-admin login: shop=${shop} user=${result.user.id} role=${result.membership.role}`);
    return res.status(200).json({
      success: true,
      shop,
      role: result.membership.role,
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (error) {
    return next(error);
  }
};
