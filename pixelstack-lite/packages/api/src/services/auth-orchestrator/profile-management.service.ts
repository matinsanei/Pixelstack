// apps/api/src/services/auth-orchestrator/profile-management.service.ts
import { db, users, eq, and, sql } from './config.js';
import { toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

export async function completeUserProfile(
  userId: string,
  username: string,

): Promise<User> {
  try {
    logger.info(`[Auth] Completing profile for user: ${userId}`);

    const [existingUser] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.firstName, username),
          sql`${users.id}::text <> ${userId}`
        )
      )
      .limit(1);

    if (existingUser) {
      const error = new Error('Username is already taken.');
      (error as any).statusCode = 409;
      throw error;
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        firstName: username,
        isActive: true,
        isVerified: true,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updatedUser) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    logger.info(`[Auth] Profile completed for user: ${userId}`);



    return toLegacyUser(updatedUser);
  } catch (error) {
    logger.error('[Auth] Error completing profile:', error);
    throw error;
  }
}