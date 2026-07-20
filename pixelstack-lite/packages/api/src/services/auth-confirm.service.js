// src/services/auth-confirm.service.js
// Lite version — verifies email against local PostgreSQL users table.

import { db } from '../config/drizzle.js';
import { users } from '../db/schema.js';
import { eq, and } from 'drizzle-orm';
import { logger } from '../utils/logger.js';

export const confirmAccount = async ({ token, email }) => {
  try {
    // Find user by email
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      throw new Error('User not found.');
    }

    // Verify token matches recovery_token or email verification
    if (user.recoveryToken && user.recoveryToken === token) {
      // Activate user
      await db
        .update(users)
        .set({ isVerified: true, is_active: true })
        .where(eq(users.id, user.id));

      logger.info(`Account confirmed for email: ${email}`);
      return {
        user: { id: user.id, isActive: true },
        errors: [],
      };
    }

    throw new Error('Invalid or expired confirmation token.');
  } catch (error) {
    logger.error(`Error confirming account: ${error.message}`);
    throw new Error(error.message || 'Error confirming account');
  }
};
