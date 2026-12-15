// apps/api/src/services/auth-orchestrator/user-query.service.ts
import { db, users, eq, and, sql, currentShopId } from './config.js';
import { toLegacyUser } from './helpers.js';
import { logger } from '../../utils/logger.js';
import type { User } from './types.js';

export async function findUserById(userId: string): Promise<User | null> {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return null;
    }

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error finding user by ID:', error);
    throw error;
  }
}

export async function findUserByEmailOrPhone(
  identifier: { email?: string; phone?: string }
): Promise<User> {
  try {
    let user;

    // Shop-scoped: OTP/magic-link verification must resolve the account of
    // THIS shop only — never a same-identifier row from another shop.
    const shop = currentShopId();
    if (identifier.email) {
      [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.email, identifier.email), eq(users.shopId, shop)))
        .limit(1);
    } else if (identifier.phone) {
      const canonicalPhone = identifier.phone.replace(/[\s()-]+/g, '').trim();
      [user] = await db
        .select()
        .from(users)
        .where(and(eq(users.phone, canonicalPhone), eq(users.shopId, shop)))
        .limit(1);

      if (!user) {
        // Legacy fallback: existing accounts may have formatted phone values
        // (e.g. "0912 345-6789") that would otherwise miss the exact lookup.
        [user] = await db
          .select()
          .from(users)
          .where(
            and(
              sql`translate(REGEXP_REPLACE(replace(${users.phone}, chr(160), ''), '[\\s()-]+', '', 'g'), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789') = ${canonicalPhone}`,
              eq(users.shopId, shop)
            )
          )
          .limit(1);
      }
    } else {
      throw new Error('Either email or phone must be provided');
    }

    if (!user) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error finding user:', error);
    throw error;
  }
}
