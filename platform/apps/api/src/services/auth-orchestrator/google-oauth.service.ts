// apps/api/src/services/auth-orchestrator/google-oauth.service.ts
import { db, users, eq, and, currentShopId } from './config.js';
import { toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

export async function findOrCreateUserByGoogle(
  googleUserInfo: any,

): Promise<User> {
  try {
    logger.info(`[Auth] Google OAuth for email: ${googleUserInfo.email}`);

    // Shop-scoped: the same Google email owns a separate account per shop.
    const [existingUser] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, googleUserInfo.email), eq(users.shopId, currentShopId())))
      .limit(1);

    if (existingUser) {
      const updates: any = { lastLogin: new Date() };
      // Keep the Google avatar fresh for returning users too — previously only
      // NEW users got profileImage stored, so existing accounts never showed
      // their picture.
      if (googleUserInfo.picture) {
        updates.profileImage = googleUserInfo.picture;
      }

      await db
        .update(users)
        .set(updates)
        .where(eq(users.id, existingUser.id));

      existingUser.lastLogin = new Date();
      if (googleUserInfo.picture) {
        existingUser.profileImage = googleUserInfo.picture;
      }

      logger.info(`[Auth] Existing Google user logged in: ${existingUser.id}`);
      return toLegacyUser(existingUser);
    }

    const inserted = await db
      .insert(users)
      .values({
        email: googleUserInfo.email,
        firstName: googleUserInfo.given_name || googleUserInfo.name?.split(' ')[0],
        lastName: googleUserInfo.family_name || googleUserInfo.name?.split(' ')[1],
        profileImage: googleUserInfo.picture,
        isActive: true,
        isVerified: true,
        role: 'customer',
        metadata: {
          googleId: googleUserInfo.sub,
          locale: googleUserInfo.locale,
        },
        shopId: currentShopId(),
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error('[Auth] Failed to create new Google user.');
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] New Google user created: ${newUser.id}`);



    return toLegacyUser(newUser);
  } catch (error) {
    logger.error('[Auth] Error in Google OAuth:', error);
    throw error;
  }
}