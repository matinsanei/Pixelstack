import { Request, Response, NextFunction } from "express";
import {
  UnauthorizedError,
  ForbiddenError,
  InternalServerError,
} from "../utils/ApiError.js";
import { verifyTokenWithCache } from "../services/jwt-verification-cache.service.js";
import { isTokenRevoked } from "../services/token-revocation.service.js";
import { RequestContextStore } from "../core/request-context.js";

declare global {
  namespace Express {
    interface Request {
      user?: Record<string, any>;
      guestId?: string;
      cookies?: Record<string, string>;
    }
  }
}

// NOTE (Express 4): this middleware is async but wraps EVERYTHING in
// try/catch with explicit next(err) — async rejections never escape.
export const authMiddleware = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    // Support both Bearer token in header and accessToken cookie (for cross-app auth)
    let token = "";
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1] ?? "";
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return next(new UnauthorizedError("Authentication token is required."));
    }
    const secrets = {
      access: process.env.JWT_ACCESS_SECRET!,
      refresh: process.env.JWT_REFRESH_SECRET!,
    };

    if (!secrets.access || !secrets.refresh) {
      return next(
        new InternalServerError(
          "Server configuration error: JWT secrets missing.",
        ),
      );
    }

    const payload = verifyTokenWithCache(
      token,
      false,
      secrets as unknown as { access: string; refresh: string },
    );

    // Revoked tokens (logout-everywhere, stolen-token kill) are rejected
    // even though the signature is valid. Fail-open lives INSIDE
    // isTokenRevoked (Redis outage => false), so this never 401s on infra
    // trouble — it only rejects positively-blocklisted jtis.
    if (await isTokenRevoked(payload.jti)) {
      return next(
        new UnauthorizedError("Session has been revoked. Please sign in again."),
      );
    }

    // Phase-1 multi-tenancy: a token is bound to the shop it was minted for.
    // Legacy tokens (minted before the shop claim) are treated as 'default'
    // so the current single shop keeps working with zero forced re-login.
    // Cross-shop token reuse is a hard 403 — fail-closed, no silent scope.
    // Platform admins ('admin' role) are exempt: they manage ALL shops from
    // the single admin panel (cross-shop use is their job, audit-logged by
    // the underlying admin routes).
    const tokenShop =
      (typeof payload.shop === "string" && payload.shop) || "default";
    const requestShop = RequestContextStore.get().shopId || "default";
    const tokenRoles = Array.isArray(payload.roles) ? payload.roles : [];
    const isPlatformAdmin = tokenRoles.includes("admin");
    if (!isPlatformAdmin && tokenShop !== requestShop) {
      return next(
        new ForbiddenError(
          "Token was issued for a different shop. Please sign in again.",
        ),
      );
    }

    req.user = payload;
    next();
  } catch (error) {
    if (error instanceof Error && /token has expired/i.test(error.message)) {
      return next(new UnauthorizedError("Token has expired"));
    }
    next(error);
  }
};
