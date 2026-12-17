import { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { logger } from "../utils/logger.js";
import { verifyTokenWithCache } from "../services/jwt-verification-cache.service.js";

import {
  isTokenRevoked,
  isSessionRevoked,
} from "../services/secure-token-revocation.service.js";
import { isSessionActive } from "./auth.middleware.js";

/**
 * Tries to authenticate if a Bearer token is present.
 * If missing/invalid, the request continues as guest — no error thrown.
 * Revoked tokens are ALSO downgraded to guest (revoked means revoked
 * everywhere, not just on protected routes).
 * Always ensures req.guestId is set (from cookie or freshly generated).
 *
 * NOTE (Express 4): async, but fully wrapped in try/catch — rejections
 * never escape; worst case the request proceeds as guest.
 */
export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1] ?? "";
      const secrets = {
        access: process.env.JWT_ACCESS_SECRET!,
        refresh: process.env.JWT_REFRESH_SECRET!,
      };

      if (secrets.access && secrets.refresh) {
        try {
          const payload = verifyTokenWithCache(
            token,
            false,
            secrets as unknown as { access: string; refresh: string },
          );
          if (payload && payload.userId) {
            const uuidRe =
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            if (
              (await isTokenRevoked(payload.jti)) ||
              (await isSessionRevoked(payload.sid)) ||
              typeof payload.sid !== "string" ||
              !uuidRe.test(payload.sid) ||
              !(await isSessionActive(payload.sid))
            ) {
              logger.warn(
                `[OptionalAuth] Revoked or invalid session for ${payload.userId} – proceeding as guest`,
              );
            } else {
              req.user = payload;
              // Preserve the existing guest session id (if any) even for
              // authenticated requests. Cart migration after login depends on
              // this: the migrate call arrives with a Bearer token AND the
              // guestSessionId cookie, and must still see req.guestId to find
              // the guest cart. Do NOT mint a new guest id here.
              if (req.cookies?.guestSessionId) {
                req.guestId = req.cookies.guestSessionId as string;
              }
              logger.debug(
                `[OptionalAuth] Authenticated user: ${payload.userId}`,
              );
              return next();
            }
          }
        } catch {
          logger.warn("[OptionalAuth] Invalid token – proceeding as guest");
        }
      }
    }

    // Guest path: read or create guestSessionId cookie
    let guestId = req.cookies?.guestSessionId as string | undefined;
    if (!guestId) {
      guestId = randomUUID();
      res.cookie("guestSessionId", guestId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });
    }
    req.guestId = guestId;

    next();
  } catch (error) {
    logger.warn("[OptionalAuth] Unexpected error – proceeding as guest");
    next();
  }
};
