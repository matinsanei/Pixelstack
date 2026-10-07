// apps/api/src/services/auth-orchestrator/user-login.service.ts
import { db, users, eq, and, currentShopId } from './config.js';
import { comparePassword, toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

const DUMMY_HASH = '$2b$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
const GENERIC_ERROR = 'Invalid email or password.';

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  try {
    logger.info(`[Auth] Login attempt for email: ${email.replace(/(.{2}).*(@.*)/, '$1***$2')}`);

    // Shop-scoped: credentials from another shop never match here.
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.shopId, currentShopId())))
      .limit(1);

    const hashToCompare = user?.passwordHash || DUMMY_HASH;
    const isPasswordValid = await comparePassword(password, hashToCompare);

    if (!user || !isPasswordValid) {
      const error = new Error(GENERIC_ERROR);
      (error as any).statusCode = 401;
      throw error;
    }

    if (!user.isActive) {
      const error = new Error('Account is not active. Please verify your email or contact support.');
      (error as any).statusCode = 403;
      throw error;
    }

    await db
      .update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, user.id));

    user.lastLogin = new Date();

    logger.info(`[Auth] Login successful for user: ${user.id}`);

    return toLegacyUser(user);
  } catch (error: any) {
    if (error.statusCode) throw error;
    logger.error('[Auth] Error during login:', error);
    throw error;
  }
}

export async function loginWithPhonePassword(
  phone: string,
  password: string
): Promise<User> {
  try {
    logger.info(`[Auth] Login attempt for phone: ${phone.replace(/(\d{4})\d+(\d{2})/, '$1***$2')}`);

    // Shop-scoped: credentials from another shop never match here.
    const [user] = await db
      .select()
      .from(users)
      .where(and(eq(users.phone, phone), eq(users.shopId, currentShopId())))
      .limit(1);

    const hashToCompare = user?.passwordHash || DUMMY_HASH;
    const isPasswordValid = await comparePassword(password, hashToCompare);

    if (!user || !isPasswordValid) {
      const error = new Error(GENERIC_ERROR);
      (error as any).statusCode = 401;
      throw error;
    }

    if (!user.isActive) {
      const error = new Error('Account is not active. Please contact support.');
      (error as any).statusCode = 403;
      throw error;
    }

    await db
      .update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, user.id));

    user.lastLogin = new Date();

    logger.info(`[Auth] Login successful for user: ${user.id}`);

    return toLegacyUser(user);
  } catch (error: any) {
    if (error.statusCode) throw error;
    logger.error('[Auth] Error during phone login:', error);
    throw error;
  }
}
