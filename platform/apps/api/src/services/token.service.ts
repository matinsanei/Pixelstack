// مسیر: apps/api/src/services/token.service.ts
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { logger } from "../utils/logger.js";
import { RequestContextStore } from "../core/request-context.js";

export interface TokenPayload {
  userId: string;
  roles?: string[];
  sid?: string; // Session ID
  jti?: string; // JWT ID for nonces
  /** Owning shop (Phase-1 multi-tenancy). Stamped at mint time. */
  shop?: string;
  [key: string]: any;
}

export interface JWTSecrets {
  access: string;
  refresh: string;
}

/**
 * Issue a pair of access and refresh tokens
 * @param payload - User data to encode (userId, roles, etc.)
 * @param sessionId - The session ID to embed in the tokens
 * @param secrets - JWT secrets for access and refresh tokens
 * @returns Object containing accessToken and refreshToken
 */
export function issueTokenPair(
  payload: TokenPayload,
  sessionId: string,
  secrets: JWTSecrets,
): { accessToken: string; refreshToken: string } {
  // Phase-1 multi-tenancy: bind the token to the requesting shop. Explicit
  // payload.shop wins (tests, bootstrap flows); otherwise the request's
  // resolved shop; background jobs fall back to 'default' (single shop).
  const shop =
    payload.shop ?? RequestContextStore.get().shopId ?? "default";

  // Distinct jtis per token: either half can be revoked independently
  // (see token-revocation.service). Session linkage stays via sid.
  const accessTokenPayload = {
    ...payload,
    shop,
    sid: sessionId,
    jti: randomUUID(),
  };

  const refreshTokenPayload = {
    userId: payload.userId,
    roles: payload.roles,
    shop,
    sid: sessionId,
    jti: randomUUID(),
  };

  const accessToken = jwt.sign(accessTokenPayload, secrets.access, {
    expiresIn: "15m",
  });

  // Refresh token: 30 days (was 7d — too short, caused frequent re-login + loop risk)
  // Configurable via JWT_REFRESH_EXPIRES_IN env (e.g. "30d", "14d")
  const refreshExpiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || "30d") as any;
  const refreshToken = jwt.sign(refreshTokenPayload, secrets.refresh, {
    expiresIn: refreshExpiresIn,
  });

  logger.debug(
    `Token pair issued for user ${payload.userId}, session ${sessionId}`,
  );

  return { accessToken, refreshToken };
}

/**
 * Verify a JWT token
 * @param token - The JWT token to verify
 * @param isRefreshToken - Whether this is a refresh token (uses refresh secret)
 * @param secrets - JWT secrets for access and refresh tokens
 * @returns Decoded payload if valid, throws error if invalid
 *
 * Secret rotation: `JWT_<ACCESS|REFRESH>_SECRET_PREVIOUS` env vars hold the
 * outgoing secret during rotation. Verification tries current first, then
 * previous (signature errors only — expiry is payload-based and identical
 * under both, so an expired token fails fast without a second attempt).
 * See docs/JWT-SECRET-ROTATION-RUNBOOK.md.
 */
function previousSecret(isRefreshToken: boolean): string | undefined {
  const raw = isRefreshToken
    ? process.env.JWT_REFRESH_SECRET_PREVIOUS
    : process.env.JWT_ACCESS_SECRET_PREVIOUS;
  return raw && raw.trim() ? raw : undefined;
}

export function verifyToken(
  token: string,
  isRefreshToken: boolean,
  secrets: JWTSecrets,
): TokenPayload {
  const secret = isRefreshToken ? secrets.refresh : secrets.access;
  try {
    const decoded = jwt.verify(token, secret) as TokenPayload;
    logger.debug(`Token verified for user ${decoded.userId}`);
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      logger.warn("Token expired:", error.message);
      throw new Error("Token has expired");
    }
    const previous = previousSecret(isRefreshToken);
    if (previous && error instanceof jwt.JsonWebTokenError) {
      try {
        const decoded = jwt.verify(token, previous) as TokenPayload;
        logger.warn(
          `Token verified with PREVIOUS secret for user ${decoded.userId} — rotation in progress?`,
        );
        return decoded;
      } catch (inner) {
        // Expiry is payload fact, identical under both secrets — surface it
        // instead of masking it as "invalid".
        if (inner instanceof jwt.TokenExpiredError) {
          logger.warn("Token expired:", inner.message);
          throw new Error("Token has expired");
        }
        // Fall through to the invalid-token error below.
      }
    }
    if (error instanceof jwt.JsonWebTokenError) {
      logger.warn("Invalid token:", error.message);
      throw new Error("Invalid token");
    }
    logger.error("Token verification error:", error);
    throw new Error("Token verification failed");
  }
}
