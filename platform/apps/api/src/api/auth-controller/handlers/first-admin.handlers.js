import { eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { db } from '../../../config/drizzle.js';
import { users } from '../../../db/schema.js';
import { hashPassword } from '../../../services/auth-orchestrator/helpers.js';
import { logger } from '../../../utils/logger.js';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } from '../../../config/index.js';

const DISABLE_FIRST_ADMIN = process.env.DISABLE_FIRST_ADMIN === 'true';

export const handleCreateFirstAdmin = async (req, res, next) => {
  try {
    // Hard disable — after initial setup, this endpoint should be permanently off
    if (DISABLE_FIRST_ADMIN) {
      return res.status(404).json({
        success: false,
        error: 'This endpoint is disabled.',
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

    const tokenPayload = { userId: newUser.id, roles: [newUser.role] };
    const accessToken = jwt.sign(tokenPayload, JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: '7d' });

    const DOMAIN = process.env.DOMAIN_NAME || '';
    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      ...(DOMAIN ? { domain: `.${DOMAIN}` } : {}),
      path: '/',
    };

    res.cookie('accessToken', accessToken, { ...cookieOpts, maxAge: 15 * 60 * 1000 });
    res.cookie('refreshToken', refreshToken, { ...cookieOpts, maxAge: 7 * 24 * 60 * 60 * 1000 });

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
