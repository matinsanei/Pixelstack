// apps/api/src/services/auth-orchestrator/device-trust.service.ts
import { db, sessions, eq, and, sql } from './config.js';
import { logger } from '../../utils/logger.js';

export async function isTrustedDevice(
  userId: string,
  deviceId: string
): Promise<boolean> {
  try {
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

    return existingSessions.length > 0;
  } catch (error) {
    logger.error('[Auth] Error checking trusted device:', error);
    return false;
  }
}