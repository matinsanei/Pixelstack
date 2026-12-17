import { Request, Response, NextFunction } from "express";
import {
  UnauthorizedError,
  ForbiddenError,
  InternalServerError,
} from "../utils/ApiError.js";
import { verifyTokenWithCache } from "../services/jwt-verification-cache.service.js";
import {
  isTokenRevoked,
  isSessionRevoked,
  RevocationUnavailableError,
} from "../services/secure-token-revocation.service.js";
import { RequestContextStore } from "../core/request-context.js";
import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { sessions } from "../db/schema.js";

export type SessionLookup = (sid: string) => Promise<boolean>;

const defaultSessionLookup: SessionLookup = async (sid: string) => {
  const activeSessions = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(eq(sessions.id, sid))
    .limit(1);
  return activeSessions.length > 0;
};

let sessionLookup: SessionLookup = defaultSessionLookup;

export function __setSessionLookup(fn?: SessionLookup): void {
  sessionLookup = fn ?? defaultSessionLookup;
}

export const isSessionActive: SessionLookup = (sid: string) => sessionLookup(sid);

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
    // even though the signature is valid. NOW FAIL-CLOSED by default:
    // return 503 if the revocation store is unavailable, 401 if revoked.
    try {
      if (await isTokenRevoked(payload.jti, { throwOnError: true })) {
        return next(
          new UnauthorizedError("Session has been revoked. Please sign in again."),
        );
      }
    } catch (revErr) {
      if (revErr instanceof RevocationUnavailableError) {
        _res.status(503).json({
          success: false,
          error: "Authentication service temporarily unavailable.",
        });
        return;
      }
      throw revErr;
    }

    // A deleted session (password reset, forced sign-out) also kills the
    // access tokens minted for it: the signature and jti are still valid, but
    // the `sid` claim is marked revoked. Without this an attacker holding a
    // stolen access token keeps access for its full 15 minutes.
    if (await isSessionRevoked(payload.sid)) {
      return next(
        new UnauthorizedError("Session has been revoked. Please sign in again."),
      );
    }

    // Enforce session linkage & row presence so bootstrap tokens without sid
    // and sessions deleted during a revocation-store outage are still rejected.
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (typeof payload.sid !== "string" || !uuidRe.test(payload.sid)) {
      return next(
        new UnauthorizedError("Session has been revoked. Please sign in again."),
      );
    }
    if (!(await sessionLookup(payload.sid))) {
      return next(
        new UnauthorizedError("Session has been revoked. Please sign in again."),
      );
    }

    // Phase-1 multi-tenancy: a token is bound to the shop it was minted for.
    // Legacy tokens (minted before the shop claim) are treated as 'default'
    // so the current single shop keeps working with zero forced re-login.
    // Cross-shop token reuse is a hard 403 — fail-closed, no silent scope.
    // Platform admins ('admin' role) still must respect shop boundaries on non-admin routes.
    // Admin routes (/api/admin/*) enforce additional shop scoping in the admin middleware.
    const tokenShop =
      (typeof payload.shop === "string" && payload.shop) || "default";
    const requestShop = RequestContextStore.get().shopId || "default";
    const tokenRoles = Array.isArray(payload.roles) ? payload.roles : [];
    
    // CRITICAL: Enforce shop scoping on ALL tokens, including admins
    // Admin tokens get additional cross-shop capabilities ONLY in /api/admin/* routes
    // Non-admin routes always enforce single-shop isolation
    //
    // NOTE: authMiddleware is mounted per-path (e.g. apiRouter.use("/admin",
    // authMiddleware, ...) at app.ts), and Express REBASES req.path at each
    // mount point — inside the /admin layer req.path is "/users", never
    // "/api/admin/users". req.originalUrl always carries the full client
    // URL regardless of how many routers the request traversed.
    const ADMIN_ROUTE_PREFIXES = [
      "/api/admin", // main admin panel routes
      "/api/docker", // container mgmt (admin-guarded mount)
      "/api/cache", // cache purge (admin-guarded mount)
      "/api/db", // db monitoring (admin-guarded mount)
      "/api/reconciliation", // payment reconciliation (admin-guarded mount)
      "/api/circuit-breakers", // breaker dashboard (admin-guarded mount)
    ];
    // req.originalUrl always carries the full client URL regardless of how
    // many routers/mount points the request traversed.
    const isAdminRoute =
      typeof req.originalUrl === "string" &&
      ADMIN_ROUTE_PREFIXES.some((p) => req.originalUrl!.startsWith(p));
    const isPlatformAdmin = tokenRoles.includes("admin");
    
    // Admins can cross-shop ONLY on /api/admin/* routes
    if (isPlatformAdmin && !isAdminRoute) {
      // Admin accessing non-admin routes → must respect shop scoping
      if (tokenShop !== requestShop) {
        return next(
          new ForbiddenError(
            "Token was issued for a different shop. Please sign in again.",
          ),
        );
      }
    }
    
    // Non-admins always get shop-scoped enforcement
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
