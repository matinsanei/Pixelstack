// apps/api/src/services/auth-orchestrator/profile-management.service.ts
import { db, users, eq } from './config.js';
import { toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

export async function completeUserProfile(
  userId: string,
  username: string,

): Promise<User> {
  try {
    logger.info(`[Auth] Completing profile for user: ${userId}`);

    const fields: Partial<typeof users.$inferInsert> = {
      isActive: true,
      isVerified: true,
      updatedAt: new Date(),
    };

    // Optional display handle — not required, not unique, may contain any characters (incl. Persian).
    if (username) {
      fields.firstName = username;
    }

    const [updatedUser] = await db
      .update(users)
      .set(fields)
      .where(eq(users.id, userId))
      .returning();

    if (!updatedUser) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    logger.info(`[Auth] Profile completed for user: ${userId}`);

    // Synchronize newly completed profile directly to Saleor account_user
    const { syncUserProfileToSaleor } = await import('../saleor-user.service.js');
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[Auth] Non-critical Saleor profile sync error: ${err.message}`)
    );

    return toLegacyUser(updatedUser);
  } catch (error) {
    logger.error('[Auth] Error completing profile:', error);
    throw error;
  }
}