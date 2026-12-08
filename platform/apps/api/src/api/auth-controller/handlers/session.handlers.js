// apps/api/src/api/auth-controller/handlers/session.handlers.js
import * as tokenService from "../../../services/token.service.js";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { jwtSecrets, cookieOptions } from "../config.js";
import { setRefreshTokenCookie } from "../helpers.js";
import { RequestContextStore } from "../../../core/request-context.js";
import { runAsShop } from "../../../core/tenant-scope.js";
import { isTokenRevoked, revokeTokenByJti, ttlUntilExp, rememberRotation } from "../../../services/secure-token-revocation.service.js";
import { logger } from "../../../utils/logger.js";
import { db } from '../../../config/drizzle.js';
import { sessions, users } from '../../../db/schema.js';
import { eq } from 'drizzle-orm';

// Per-user refresh rate limit: 30 per hour, tracked in DB
const MAX_REFRESH_PER_HOUR = 30;
const REFRESH_WINDOW_MS = 60 * 60 * 1000;

async function checkUserRefreshLimit(userId) {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return true;

    const metadata = user.metadata || {};
    const refreshLog = metadata.refreshLog || [];
    const now = Date.now();

    // Clean old entries
    const recentRefreshes = refreshLog.filter(ts => now - ts < REFRESH_WINDOW_MS);

    if (recentRefreshes.length >= MAX_REFRESH_PER_HOUR) {
      logger.warn(`[Auth] User ${userId} exceeded refresh limit (${recentRefreshes.length}/${MAX_REFRESH_PER_HOUR})`);
      return false;
    }

    // Log this refresh
    recentRefreshes.push(now);
    await db.update(users)
      .set({ metadata: { ...metadata, refreshLog: recentRefreshes } })
      .where(eq(users.id, userId));

    return true;
  } catch (error) {
    // Don't block on rate limit check failure
    logger.warn(`[Auth] Refresh rate limit check failed: ${error.message}`);
    return true;
  }
}

export const handleRefreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
      // ANONYMOUS GUEST: no refresh cookie means there is nothing to
      // refresh. 200 with a null token instead of 401 — the browser prints
      // every 4xx/5xx response as a red console error (user complaint), and
      // the web client already treats ok+null as "not signed in".
      return res.status(200).json({ success: true, accessToken: null, guest: true });
    }

    const payload = tokenService.verifyToken(refreshToken, true, jwtSecrets);
    if (!payload || !payload.userId || !payload.sid) {
      return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
    }

    // A revoked refresh token must never mint a new pair, even though its
    // signature is still valid (logout-everywhere / stolen-token kill).
    if (await isTokenRevoked(payload.jti)) {
      res.clearCookie("refreshToken", cookieOptions);
      return res.status(401).json({ success: false, message: "Session has been revoked. Please sign in again." });
    }

    // Phase-1 multi-tenancy: the refresh runs INSIDE the token's own shop
    // (runAsShop), not the request's. The session lookup is shop-scoped, so
    // a refresh token can only ever renew a session of its own shop — there
    // is no shop to "swap" to, because the new pair inherits the token's
    // shop claim. This is what keeps HUB sessions (shop='hub') refreshable
    // from the platform API host (context 'default'): the old host-equality
    // gate 403'd them AND wiped the cookie, killing hub logins after the
    // 15-minute access token expired. Legacy tokens (no shop) stay 'default'.
    const tokenShop = (typeof payload.shop === "string" && payload.shop) || "default";
    const requestShop = RequestContextStore.get().shopId || "default";
    if (tokenShop !== requestShop) {
      logger.info(`[Auth] Refresh scoped to token shop: token=${tokenShop} request=${requestShop} user=${payload.userId}`);
    }

    return runAsShop(tokenShop, async () => {
      const user = await userService.findUserByValidSession(payload.userId, payload.sid, refreshToken, payload.jti);

      if (!user) {
        return res.status(401).json({ success: false, message: "Session is not valid or has been revoked." });
      }

      // Per-user rate limit: max 30 refreshes per hour. Exceeding it 429s
      // WITHOUT touching the session: deleting the row + cookie on a busy
      // signal turned every burst (multi-tab, retry storm) into a logout.
      const withinLimit = await checkUserRefreshLimit(user.id);
      if (!withinLimit) {
        logger.warn(`[Auth] Refresh rate limit exceeded for user ${user.id} — 429, session kept`);
        return res.status(429).json({ success: false, message: "Too many refresh attempts. Slow down and retry." });
      }

      const { accessToken, refreshToken: newRefreshToken } = tokenService.issueTokenPair(
        { userId: user.id, roles: user.roles },
        payload.sid,
        jwtSecrets
      );

      await db
        .update(sessions)
        .set({ token: newRefreshToken, refreshToken: newRefreshToken })
        .where(eq(sessions.id, payload.sid));

      // Leave a rotation-grace record so a concurrent refresh presenting
      // this now-superseded token is accepted instead of nuking the session.
      await rememberRotation(payload.jti);

      setRefreshTokenCookie(res, newRefreshToken);

      return res.status(200).json({ success: true, accessToken });
    });
  } catch (error) {
    logger.error("Error in handleRefreshToken:", error);
    return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
  }
};

export const handleLogout = async (req, res) => {
  try {
    // Best-effort jti revocation for BOTH cookies: the refresh token's jti
    // AND the access token's jti (15-min window otherwise stays valid after
    // logout). Logout itself never fails because of revocation trouble —
    // session-row deletion below remains the primary control.
    for (const [cookieName, isRefresh] of [["refreshToken", true], ["accessToken", false]]) {
      const raw = req.cookies?.[cookieName];
      if (!raw) continue;
      try {
        const decoded = tokenService.verifyToken(raw, isRefresh, jwtSecrets);
        if (decoded?.jti) {
          // New service signature: (jti, userId, ttlSeconds, reason)
          await revokeTokenByJti(decoded.jti, decoded.userId, ttlUntilExp(decoded.exp));
        }
      } catch {
        // Expired/tampered token on the way out — nothing to revoke.
      }
    }
    const refreshToken = req.cookies.refreshToken;
    if (refreshToken) {
      try {
        const payload = tokenService.verifyToken(refreshToken, true, jwtSecrets);
        if (payload && payload.sid) {
          // Shop-scoped delete: a hub (or other-shop) session row is
          // invisible in the request's default context under RLS, so the
          // delete must run in the token's own shop — otherwise hub logout
          // only revokes jtis and leaks the row until expiry.
          const logoutShop = (typeof payload.shop === "string" && payload.shop) || "default";
          await runAsShop(logoutShop, () => db.delete(sessions).where(eq(sessions.id, payload.sid)));
          logger.info(`[Auth] Session ${payload.sid} invalidated on logout (shop=${logoutShop}).`);
        }
      } catch (e) {
        logger.warn('[Auth] Could not invalidate session on logout:', e.message);
      }
    }
    res.clearCookie("refreshToken", cookieOptions);
    res.clearCookie("accessToken", { ...cookieOptions, maxAge: 0 });
    res.status(200).json({ success: true, message: "Successfully logged out." });
  } catch (error) {
    logger.error('[Auth] Error during logout:', error);
    res.clearCookie("refreshToken", cookieOptions);
    res.clearCookie("accessToken", { ...cookieOptions, maxAge: 0 });
    res.status(200).json({ success: true, message: "Successfully logged out." });
  }
};