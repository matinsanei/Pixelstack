// apps/api/src/api/auth-controller/handlers/session.handlers.js
import * as tokenService from "../../../services/token.service.js";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { jwtSecrets, cookieOptions } from "../config.js";
import { setRefreshTokenCookie } from "../helpers.js";
import { logger } from "../../../utils/logger.js";

export const handleRefreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ success: false, message: "No refresh token provided." });
    }

    const payload = tokenService.verifyToken(refreshToken, true, jwtSecrets);
    if (!payload || !payload.userId || !payload.sid) {
      return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
    }

    const user = await userService.findUserByValidSession(payload.userId, payload.sid);

    if (!user) {
      return res.status(401).json({ success: false, message: "Session is not valid or has been revoked." });
    }

    const { accessToken, refreshToken: newRefreshToken } = tokenService.issueTokenPair(
      { userId: user.id, roles: user.roles },
      payload.sid,
      jwtSecrets
    );

    setRefreshTokenCookie(res, newRefreshToken);

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    logger.error("Error in handleRefreshToken:", error);
    return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
  }
};

export const handleLogout = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (refreshToken) {
      try {
        const payload = tokenService.verifyToken(refreshToken, true, jwtSecrets);
        if (payload && payload.sid) {
          const { db } = await import('../../../config/drizzle.js');
          const { sessions } = await import('../../../db/schema.js');
          const { eq } = await import('drizzle-orm');
          await db.delete(sessions).where(eq(sessions.id, payload.sid));
          logger.info(`[Auth] Session ${payload.sid} invalidated on logout.`);
        }
      } catch (e) {
        logger.warn('[Auth] Could not invalidate session on logout:', e.message);
      }
    }
    res.clearCookie("refreshToken", cookieOptions);
    res.status(200).json({ success: true, message: "Successfully logged out." });
  } catch (error) {
    logger.error('[Auth] Error during logout:', error);
    res.clearCookie("refreshToken");
    res.status(200).json({ success: true, message: "Successfully logged out." });
  }
};