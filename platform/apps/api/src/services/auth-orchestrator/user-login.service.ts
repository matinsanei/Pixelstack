// apps/api/src/services/auth-orchestrator/user-login.service.ts
import { db, users, eq, and, sql, currentShopId } from './config.js';
import { platformProfiles } from '../../db/schema.js';
import { comparePassword, toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

const DUMMY_HASH = '$2b$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
const GENERIC_ERROR = 'Invalid email or password.';
const GENERIC_USERNAME_ERROR = 'Invalid username or password.';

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

    const canonicalPhone = phone.replace(/[\s()-]+/g, '').trim();
    const shop = currentShopId();

    // Shop-scoped: check both canonical and legacy formatted phone rows so
    // collisions between "0912 345-6789" and "09123456789" don't lock out either account.
    const candidates = await db
      .select()
      .from(users)
      .where(
        and(
          sql`REGEXP_REPLACE(replace(${users.phone}, chr(160), ''), '[\\s()-]+', '', 'g') = ${canonicalPhone}`,
          eq(users.shopId, shop)
        )
      );

    // Deterministic order: the canonical row (phone stored without separators)
    // first, then the rest by id. The OTP lookup resolves the canonical row
    // first too, so one phone number never maps to two different accounts.
    candidates.sort((a, b) => {
      const aCanonical = String(a.phone ?? "") === canonicalPhone ? 0 : 1;
      const bCanonical = String(b.phone ?? "") === canonicalPhone ? 0 : 1;
      if (aCanonical !== bCanonical) return aCanonical - bCanonical;
      return String(a.id).localeCompare(String(b.id));
    });

    let user: typeof candidates[number] | undefined;
    let isPasswordValid = false;
    if (candidates.length === 0) {
      await comparePassword(password, DUMMY_HASH);
    } else {
      for (const candidate of candidates) {
        const matched = await comparePassword(password, candidate.passwordHash || DUMMY_HASH);
        if (matched && !user) {
          user = candidate;
          isPasswordValid = true;
        }
      }
      if (!user) {
        user = candidates[0];
      }
    }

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

/**
 * Username + password login (last-resort path: Google → email → OTP → this).
 *
 * Usernames live in `platform_profiles` (globally unique, lowercase) and are
 * joined to the per-shop `users` row, so the shop scope is enforced on the
 * user side — a username only ever signs into the shop that owns that row.
 */
export async function loginWithUsernamePassword(
  username: string,
  password: string
): Promise<User> {
  const handle = normalizeLoginUsername(username);
  if (!handle) {
    const error = new Error(GENERIC_USERNAME_ERROR);
    (error as any).statusCode = 401;
    throw error;
  }

  try {
    logger.info(`[Auth] Login attempt for username: ${handle}`);

    const [row] = await db
      .select({ user: users })
      .from(users)
      .innerJoin(platformProfiles, eq(platformProfiles.userId, users.id))
      .where(
        and(
          eq(platformProfiles.username, handle),
          eq(users.shopId, currentShopId())
        )
      )
      .limit(1);

    const user = row?.user;
    const hashToCompare = user?.passwordHash || DUMMY_HASH;
    const isPasswordValid = await comparePassword(password, hashToCompare);

    if (!user || !isPasswordValid) {
      const error = new Error(GENERIC_USERNAME_ERROR);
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
    logger.error('[Auth] Error during username login:', error);
    throw error;
  }
}

/** Username handles are stored lowercase; `@handle` and `handle` both work. */
export function normalizeLoginUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export type PasswordLoginKind = 'email' | 'phone' | 'username';

/**
 * Classify the single `identifier` field into the credential kind the
 * password login will use. Deliberately simple: `@` means email, a leading
 * `+` or an all-digit string means phone, everything else is a username.
 */
export function classifyPasswordIdentifier(identifier: string): PasswordLoginKind {
  const value = String(identifier || '').trim();
  // `@handle` is a username, not an address — strip the marker first.
  if (/^@[a-z0-9_.-]{1,39}$/i.test(value)) return 'username';
  if (value.includes('@')) return 'email';
  if (/^\+?\d{6,15}$/.test(value.replace(/[\s()-]+/g, ''))) return 'phone';
  return 'username';
}

/** Persian/Arabic-Indic digits → ASCII, so phone login survives local keyboards. */
function toAsciiDigits(value: string): string {
  return value.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/** One entry point for `POST /auth/login` (email, phone or username). */
export async function loginWithPassword(
  identifier: string,
  password: string
): Promise<User> {
  const value = toAsciiDigits(String(identifier || '').trim());
  const kind = classifyPasswordIdentifier(value);
  if (kind === 'email') return loginWithEmailPassword(value, password);
  if (kind === 'phone') return loginWithPhonePassword(value.replace(/[\s()-]+/g, ''), password);
  return loginWithUsernamePassword(value, password);
}
