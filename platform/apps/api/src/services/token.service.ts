// مسیر: apps/api/src/services/token.service.ts
import jwt from "jsonwebtoken";
import { logger } from "../utils/logger.js";

export interface TokenPayload {
  userId: string;
  roles?: string[];
  sid?: string; // Session ID
  jti?: string; // JWT ID for nonces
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
  const accessTokenPayload = {
    ...payload,
    sid: sessionId,
  };

  const refreshTokenPayload = {
    userId: payload.userId,
    roles: payload.roles,
    sid: sessionId,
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
 */
export function verifyToken(
  token: string,
  isRefreshToken: boolean,
  secrets: JWTSecrets,
): TokenPayload {
  try {
    const secret = isRefreshToken ? secrets.refresh : secrets.access;
    const decoded = jwt.verify(token, secret) as TokenPayload;

    logger.debug(`Token verified for user ${decoded.userId}`);

    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      logger.warn("Token expired:", error.message);
      throw new Error("Token has expired");
    } else if (error instanceof jwt.JsonWebTokenError) {
      logger.warn("Invalid token:", error.message);
      throw new Error("Invalid token");
    } else {
      logger.error("Token verification error:", error);
      throw new Error("Token verification failed");
    }
  }
}
