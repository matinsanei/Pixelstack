import { eq, sql } from 'drizzle-orm';
import { db } from '../../../config/drizzle.js';
import { users } from '../../../db/schema.js';
import { hashPassword } from '../../../services/auth-orchestrator/helpers.js';
import { logger } from '../../../utils/logger.js';
import { RequestContextStore } from '../../../core/request-context.js';
import { createSessionAndSetCookie, getSessionInfo } from '../helpers.js';
import crypto from 'crypto';

export const handleCreateFirstAdmin = async (req, res, next) => {
  try {
    // Require explicit opt-in and respect hard disable flag
    if (process.env.ENABLE_FIRST_ADMIN !== 'true' || process.env.DISABLE_FIRST_ADMIN === 'true') {
      return res.status(403).json({
        success: false,
        error: 'First admin creation is disabled.',
      });
    }

    const shopId = RequestContextStore.get().shopId || req.context?.shopId || 'default';
    if (shopId !== 'default') {
      logger.warn(`[FirstAdmin] BLOCKED: Attempted first-admin creation on non-primary tenant '${shopId}'`);
      return res.status(403).json({
        success: false,
        error: 'First admin setup is only permitted on the primary platform tenant.',
      });
    }

    const { email, password, username, fullName } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters.',
      });
    }

    // TRULY ATOMIC: The count-check + INSERT inside ONE transaction that
    // holds pg_advisory_xact_lock — two concurrent bootstrap requests are
    // serialized: the second one re-counts AFTER the first committed and
    // gets the 403. The earlier DROP-context race is both caught here and
    // impossible to exploit DB-side (no rows are visible for the loser).
    let newUser = null;
    let recoveryToken = null;
    try {
      await db.transaction(async (tx) => {
        // Platform-wide bootstrap lock (any bigint; constant chosen once)
        await tx.execute(sql`SELECT pg_advisory_xact_lock(918273645)`);

        const adminCount = await tx.execute(sql`
          SELECT COUNT(*)::int as cnt FROM users WHERE role = 'admin'
        `);
        if (Number(adminCount.rows[0]?.cnt ?? 0) > 0) {
          logger.warn(`[FirstAdmin] BLOCKED: Admin already exists — someone tried to create a second admin`);
          return "admin-exists";
        }

        const existingUser = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (existingUser.length > 0) {
          return "email-exists";
        }

        const passwordHash = await hashPassword(password);
        recoveryToken = crypto.randomBytes(32).toString('hex');

        const inserted = await tx
          .insert(users)
          .values({
            email,
            passwordHash,
            firstName: fullName?.split(' ')[0] || 'Admin',
            lastName: fullName?.split(' ').slice(1).join(' ') || 'User',
            isActive: true,
            isVerified: true,
            role: 'admin',
            metadata: JSON.stringify({ isFirstAdmin: true, recoveryToken, createdAt: new Date().toISOString() }),
          })
          .returning();

        newUser = inserted[0];

        if (newUser) {
          logger.info(`[FirstAdmin] First admin user created: ${newUser.id} (${email})`);
        }
        return "created";
      });
    } catch (txError) {
      logger.error('[FirstAdmin] Bootstrap transaction failed:', txError);
      return res.status(500).json({
        success: false,
        error: 'Failed to create admin user.',
      });
    }

    if (!newUser) {
      // Transaction decided NOT to create (admin already exists / email exists)
      const existingAdmin = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, 'admin'))
        .limit(1);
      if (existingAdmin.length > 0) {
        return res.status(403).json({
          success: false,
          error: 'Admin user already exists. Setup is no longer available.',
        });
      }
      return res.status(409).json({
        success: false,
        error: 'A user with this email already exists.',
      });
    }

    const sessionInfo = getSessionInfo(req);
    try {
      await createSessionAndSetCookie(
        res,
        { id: newUser.id, roles: [newUser.role] },
        sessionInfo,
        req.headers['x-device-id'] || null,
        'first-admin',
      );
    } catch (sessionError) {
      logger.warn('[FirstAdmin] Admin created but initial session creation failed; caller must log in using recoveryToken:', sessionError);
    }

    res.status(201).json({
      success: true,
      message: 'First admin user created successfully.',
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
      },
      recoveryToken,
    });

  } catch (error) {
    logger.error('[FirstAdmin] Error creating first admin:', error);
    next(error);
  }
};
