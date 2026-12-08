// apps/api/src/services/auth-orchestrator/user-activation.service.ts
import { db, users, eq } from './config.js';
import { toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

export async function activateUserAccount(userId: string): Promise<User> {
  try {
    logger.info(`[Auth] Activating user account: ${userId}`);

    const [updatedUser] = await db
      .update(users)
      .set({
        isActive: true,
        isVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updatedUser) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    logger.info(`[Auth] User activated: ${userId}`);

    // Synchronize active status directly to Saleor account_user
    const { syncUserProfileToSaleor } = await import('../saleor-user.service.js');
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[Auth] Non-critical Saleor activation sync error: ${err.message}`)
    );

    return toLegacyUser(updatedUser);
  } catch (error) {
    logger.error('[Auth] Error activating user:', error);
    throw error;
  }
}