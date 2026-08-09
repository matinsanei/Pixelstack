// apps/api/src/services/auth-orchestrator/user-registration.service.ts
import { db, users, eq } from './config.js';
import { hashPassword } from './helpers.js';
import { toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { InjectedServices, User } from './types.js';

export async function registerWithEmailPassword(
  email: string,
  password: string,
  fullName?: string,
): Promise<User> {
  try {
    logger.info(`[Auth] Registering new user with email: ${email}`);

    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser.length > 0) {
      const error = new Error('User with this email already exists.');
      (error as any).statusCode = 409;
      throw error;
    }

    const passwordHash = await hashPassword(password);

    const nameSegments = (fullName || '').trim().split(/\s+/).filter(Boolean);
    const firstName = nameSegments[0] ?? null;
    const lastName = nameSegments.length > 1 ? nameSegments.slice(1).join(' ') : null;

    const inserted = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        firstName,
        lastName,
        isActive: false,
        isVerified: false,
        role: 'customer',
        metadata: {},
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error('[Auth] Failed to create user.');
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] User registered successfully: ${newUser.id}`);


    return toLegacyUser(newUser);
  } catch (error: any) {
    if (error.code === '23505') {
      const e = new Error('User with this email already exists.');
      (e as any).statusCode = 409;
      throw e;
    }
    logger.error('[Auth] Error registering user:', error);
    throw error;
  }
}

export async function registerWithPhone(
  data: { phone: string; password: string },
  _injectedServices: InjectedServices
): Promise<User> {
  try {
    logger.info(`[Auth] Registering new user with phone: ${data.phone}`);

    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existingUser.length > 0) {
      const error = new Error('User with this phone number already exists.');
      (error as any).statusCode = 409;
      throw error;
    }

    const passwordHash = await hashPassword(data.password);

    const inserted = await db
      .insert(users)
      .values({
        phone: data.phone,
        passwordHash,
        isActive: true,
        isVerified: true,
        role: 'customer',
        metadata: {},
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error('[Auth] Failed to create user with phone.');
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] User registered with phone successfully: ${newUser.id}`);

    return toLegacyUser(newUser);
  } catch (error: any) {
    if (error.code === '23505') {
      const e = new Error('User with this phone number already exists.');
      (e as any).statusCode = 409;
      throw e;
    }
    logger.error('[Auth] Error registering user with phone:', error);
    throw error;
  }
}