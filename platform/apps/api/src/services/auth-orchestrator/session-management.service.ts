// apps/api/src/services/auth-orchestrator/session-management.service.ts
import { db, users, sessions, eq, and, sql, currentShopId } from './config.js';
import { toLegacyUser, toLegacySession } from './helpers.js';
import { logger } from '../../utils/logger.js';
import { wasRotated } from '../../services/secure-token-revocation.service.js';
import type { User, Session, SessionInfo } from './types.js';

export async function createSession(
  userId: string,
  tempRefreshToken: string,
  sessionInfo: SessionInfo,
  deviceId: string | null,
  loginMethod: string
): Promise<{ newSession: Session; isNewDevice: boolean }> {
  try {
    logger.info(`[Auth] Creating session for user ${userId}`);

    // Must match refresh token TTL (30d default, configurable via JWT_REFRESH_EXPIRES_IN)
    const refreshTtlMs = (() => {
      const raw: string = process.env.JWT_REFRESH_EXPIRES_IN || "30d";
      const m = raw.match(/^(\d+)([dhms])$/);
      if (!m || !m[1] || !m[2]) return 30 * 24 * 60 * 60 * 1000;
      const n = parseInt(m[1], 10);
      const unit = m[2] as string;
      const mult: Record<string, number> = { d: 24*60*60*1000, h: 60*60*1000, m: 60*1000, s: 1000 };
      return n * (mult[unit] ?? 24*60*60*1000);
    })();
    const expiresAt = new Date(Date.now() + refreshTtlMs);

    const deviceInfo = {
      deviceId: deviceId || 'unknown',
      loginMethod,
      browser: sessionInfo.userAgent?.split('/')[0],
    };

    let isNewDevice = true;
    if (deviceId) {
      const existingSessions = await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.userId, userId),
            sql`${sessions.deviceInfo}->>'deviceId' = ${deviceId}`
          )
        )
        .limit(1);

      isNewDevice = existingSessions.length === 0;
    }

    const inserted = await db
      .insert(sessions)
      .values({
        userId,
        token: tempRefreshToken,
        refreshToken: tempRefreshToken,
        deviceInfo,
        ipAddress: sessionInfo.ipAddress,
        userAgent: sessionInfo.userAgent,
        expiresAt,
        // Stamped so RLS WITH CHECK passes on non-default shops and the
        // session row is owned by the shop it was minted for.
        shopId: currentShopId(),
      })
      .returning();

    const newSession = inserted[0];
    if (!newSession) {
      const err = new Error('[Auth] Failed to create session.');
      (err as any).statusCode = 500;
      throw err;
    }

    logger.info(`[Auth] Session created: ${newSession.id}`);

    return {
      newSession: toLegacySession(newSession),
      isNewDevice,
    };
  } catch (error) {
    logger.error('[Auth] Error creating session:', error);
    throw error;
  }
}

export async function findUserByValidSession(
  userId: string,
  sessionId: string,
  presentedRefreshToken?: string,
  presentedJti?: string,
): Promise<User | null> {
  try {
    logger.debug(`[Auth] Validating session ${sessionId} for user ${userId}`);

    // Shop-bound: a session row from another shop never validates here,
    // even if its id leaks. (JWT shop claim is the primary gate; this is
    // the second lock, and keeps RLS-scoped reads consistent.)
    const [session] = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.id, sessionId),
          eq(sessions.userId, userId),
          eq(sessions.shopId, currentShopId())
        )
      )
      .limit(1);

    if (!session) {
      logger.warn(`[Auth] Session not found: ${sessionId}`);
      return null;
    }

    if (session.expiresAt < new Date()) {
      logger.warn(`[Auth] Session expired: ${sessionId}`);
      
      await db.delete(sessions).where(eq(sessions.id, sessionId));
      
      return null;
    }

    if (presentedRefreshToken && session.refreshToken !== presentedRefreshToken) {
      // Mismatch is usually benign concurrency (two tabs rotated at once),
      // not theft: if the presented token was retired moments ago, accept
      // it and rotate again. Outside the grace window it 401s (lockdown for
      // genuinely replayed tokens) — but NEVER deletes the session here.
      // Nuking on suspicion logged innocent users out on every race.
      if (presentedJti && (await wasRotated(presentedJti))) {
        logger.info(`[Auth] Accepting recently-rotated refresh token for session ${sessionId} (concurrent refresh).`);
      } else {
        logger.warn(`[Auth] Refresh token mismatch for session ${sessionId} — rejecting without deleting (replay outside grace window).`);
        return null;
      }
    }

    await db
      .update(sessions)
      .set({ lastActivity: new Date() })
      .where(eq(sessions.id, sessionId));

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      logger.warn(`[Auth] User not found for session: ${userId}`);
      return null;
    }

    if (user.isActive === false) {
      logger.warn(`[Auth] Deactivated user attempted access: ${userId}`);
      return null;
    }

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error validating session:', error);
    throw error;
  }
}