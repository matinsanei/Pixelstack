// apps/api/src/api/auth-controller/helpers.js
import jwt from "jsonwebtoken";
import * as tokenService from "../../services/token.service.js";
import * as userService from "../../services/auth-orchestrator.service.js";
import { jwtSecrets, JWT_REFRESH_SECRET, cookieOptions } from "./config.js";
import { logger } from "../../utils/logger.js";
import { db } from "../../config/drizzle.js";
import { sessions } from "../../db/schema.js";
import { eq } from "drizzle-orm";

/**
 * Create a session, issue a token pair and set the refreshToken cookie
 */
export async function createSessionAndSetCookie(res, user, sessionInfo, deviceId, loginMethod) {
  const tokenPayload = { userId: user.id, roles: user.roles };
  const refreshTtl = process.env.JWT_REFRESH_EXPIRES_IN || "30d";
  const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: refreshTtl });

  const { newSession, isNewDevice } = await userService.createSession(
    user.id,
    tempRefreshToken,
    sessionInfo,
    deviceId || null,
    loginMethod
  );

  const { accessToken, refreshToken } = tokenService.issueTokenPair(
    tokenPayload,
    newSession.id,
    jwtSecrets
  );

  await db
    .update(sessions)
    .set({ token: refreshToken, refreshToken: refreshToken })
    .where(eq(sessions.id, newSession.id));

  if (isNewDevice && deviceId) {
    logger.warn(`New device detected for user ${user.id}. Device ID: ${deviceId}`);
  }

  res.cookie("refreshToken", refreshToken, cookieOptions);

  // Set accessToken as httpOnly cookie for cross-app auth (Artemis, Admin Panel)
  res.cookie("accessToken", accessToken, {
    ...cookieOptions,
    maxAge: 15 * 60 * 1000, // 15 minutes (shorter than refresh)
  });

  return { accessToken, refreshToken, newSession, isNewDevice };
}

/**
 * Set refreshToken cookie (for refresh token rotation)
 */
export function setRefreshTokenCookie(res, refreshToken) {
  res.cookie("refreshToken", refreshToken, cookieOptions);
}

/**
 * Get session info from request
 */
export function getSessionInfo(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('User-Agent'),
  };
}
