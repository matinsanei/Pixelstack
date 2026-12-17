// apps/api/src/services/auth-orchestrator/user-registration.service.ts
import { db, users, eq, and, sql, currentShopId } from './config.js';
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

    // Shop-scoped: the same email may exist on other shops — only a row
    // in THIS shop blocks registration here.
    const existingUser = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.shopId, currentShopId())))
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
        shopId: currentShopId(),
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
    if (error?.code === '23505' || error?.cause?.code === '23505') {
      const e = new Error('User with this email already exists.');
      (e as any).statusCode = 409;
      throw e;
    }
    logger.error('[Auth] Error registering user:', error);
    throw error;
  }
}

/**
 * Lazily create an inactive user row for a phone that passed OTP verification.
 * Used by the passwordless login flow: the account must only exist once the
 * code is proven correct, not when the phone is merely submitted. Race-safe:
 * two concurrent verifies can both miss the SELECT, but the unique index on
 * phone lets only one INSERT win; on 23505 we adopt the concurrent row.
 */
export async function findOrCreateInactiveUserByPhone(
  phone: string,
): Promise<User> {
  const [existing] = await db
    .select()
    .from(users)
    .where(and(eq(users.phone, phone), eq(users.shopId, currentShopId())))
    .limit(1);

  if (existing) {
    logger.info(`[Auth] Reusing existing user for verified phone: ${existing.id}`);
    return toLegacyUser(existing);
  }

  try {
    const inserted = await db
      .insert(users)
      .values({
        phone,
        isActive: false,
        isVerified: false,
        role: 'customer',
        metadata: {},
        shopId: currentShopId(),
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error('[Auth] Failed to create user for verified phone.');
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] User created after OTP verification: ${newUser.id}`);
    return toLegacyUser(newUser);
  } catch (error: any) {
    const isUniqueViolation = error?.code === '23505' || error?.cause?.code === '23505';
    if (!isUniqueViolation) throw error;

    logger.info(`[Auth] Phone created concurrently, reusing row: ${phone}`);
    const [concurrent] = await db
      .select()
      .from(users)
      .where(and(eq(users.phone, phone), eq(users.shopId, currentShopId())))
      .limit(1);

    if (!concurrent) throw error;
    return toLegacyUser(concurrent);
  }
}

/**
 * Create the user row at PROFILE-COMPLETION time for a phone number that passed
 * OTP verification but had no account yet. The passwordless flow hands out a
 * phone-bound token instead of writing a row at verify time — so abandoned
 * verifications never pollute the users table. Race-safe: two concurrent
 * completions for the same phone collide on the unique index; the loser adopts
 * the winning row.
 */
export async function createUserByPhoneAndComplete(
  phone: string,
  username: string,
): Promise<User> {
  const firstName = (username || "").trim() || null;

  try {
    const inserted = await db
      .insert(users)
      .values({
        phone,
        firstName,
        isActive: true,
        isVerified: true,
        role: "customer",
        metadata: {},
        shopId: currentShopId(),
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error("[Auth] Failed to create user on profile completion.");
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] User created on profile completion: ${newUser.id}`);
    return toLegacyUser(newUser);
  } catch (error: any) {
    const isUniqueViolation = error?.code === "23505" || error?.cause?.code === "23505";
    if (!isUniqueViolation) throw error;

    logger.info(`[Auth] Phone completed concurrently, adopting row: ${phone}`);
    const [concurrent] = await db
      .select()
      .from(users)
      .where(and(eq(users.phone, phone), eq(users.shopId, currentShopId())))
      .limit(1);

    if (!concurrent) throw error;
    return toLegacyUser(concurrent);
  }
}

export async function createUserByEmailAndComplete(
  email: string,
  username: string,
): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();
  const firstName = (username || "").trim() || null;

  try {
    const inserted = await db
      .insert(users)
      .values({
        email: cleanEmail,
        firstName,
        isActive: true,
        isVerified: true,
        role: "customer",
        metadata: {},
        shopId: currentShopId(),
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error("[Auth] Failed to create user on profile completion.");
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] User created on profile completion: ${newUser.id}`);
    return toLegacyUser(newUser);
  } catch (error: any) {
    const isUniqueViolation = error?.code === "23505" || error?.cause?.code === "23505";
    if (!isUniqueViolation) throw error;

    logger.info(`[Auth] Email completed concurrently, adopting row: ${cleanEmail}`);
    const [concurrent] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, cleanEmail), eq(users.shopId, currentShopId())))
      .limit(1);

    if (!concurrent) throw error;
    return toLegacyUser(concurrent);
  }
}

export async function registerWithPhone(
  data: { phone: string; password: string },
  _injectedServices: InjectedServices
): Promise<User> {
  try {
    logger.info(`[Auth] Registering new user with phone: ${data.phone}`);

    const canonicalPhone = data.phone.replace(/[\s()-]+/g, '').trim();

    const existingUser = await db
      .select()
      .from(users)
      .where(
        and(
          sql`translate(REGEXP_REPLACE(replace(${users.phone}, chr(160), ''), '[\\s()-]+', '', 'g'), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789') = ${canonicalPhone}`,
          eq(users.shopId, currentShopId())
        )
      )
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
        phone: canonicalPhone,
        passwordHash,
        isActive: true,
        isVerified: true,
        role: 'customer',
        metadata: {},
        shopId: currentShopId(),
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
    if (error?.code === '23505' || error?.cause?.code === '23505') {
      const e = new Error('User with this phone number already exists.');
      (e as any).statusCode = 409;
      throw e;
    }
    logger.error('[Auth] Error registering user with phone:', error);
    throw error;
  }
}
