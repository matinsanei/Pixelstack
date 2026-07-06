// apps/api/src/services/auth-orchestrator/user-login.service.ts
import { db, users, eq } from './config.js';
import { comparePassword, toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  try {
    logger.info(`[Auth] Login attempt for email: ${email}`);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      const error = new Error('Invalid email or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    if (!user.passwordHash) {
      const error = new Error('This account uses a different login method.');
      (error as any).statusCode = 400;
      throw error;
    }

    const isPasswordValid = await comparePassword(password, user.passwordHash);

    if (!isPasswordValid) {
      const error = new Error('Invalid email or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    await db
      .update(users)
      .set({ lastLogin: new Date().toISOString() })
      .where(eq(users.id, user.id));

    user.lastLogin = new Date().toISOString();

    logger.info(`[Auth] Login successful for user: ${user.id}`);

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error during login:', error);
    throw error;
  }
}

export async function loginWithPhonePassword(
  phone: string,
  password: string
): Promise<User> {
  try {
    logger.info(`[Auth] Login attempt for phone: ${phone}`);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    if (!user) {
      const error = new Error('Invalid phone or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    if (!user.passwordHash) {
      const error = new Error('This account uses a different login method.');
      (error as any).statusCode = 400;
      throw error;
    }

    const isPasswordValid = await comparePassword(password, user.passwordHash);

    if (!isPasswordValid) {
      const error = new Error('Invalid phone or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    await db
      .update(users)
      .set({ lastLogin: new Date().toISOString() })
      .where(eq(users.id, user.id));

    user.lastLogin = new Date().toISOString();

    logger.info(`[Auth] Login successful for user: ${user.id}`);

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error during phone login:', error);
    throw error;
  }
}