import express from 'express';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db, pool } from '../config/drizzle.js';
import { users, sessions } from '../db/schema.js';
import { passwordResetLimiter, passwordResetByEmailLimiter } from '../middlewares/rateLimit.middleware.js';
import { hashPassword } from '../services/auth-orchestrator/helpers.js';
import { revokeSessionId } from '../services/secure-token-revocation.service.js';
import { logger } from '../utils/logger.js';
import jwt from 'jsonwebtoken';
import { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } from '../config/index.js';

const router = express.Router();

/** Parse a user.metadata value (jsonb object or JSON text) into an object. */
function normalizeMeta(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? raw : {};
}

/** Constant-time compare of a stored and a supplied recovery token. */
function tokensMatch(stored, provided) {
  const storedToken = typeof stored === 'string' ? stored : '';
  if (!storedToken || typeof provided !== 'string' || !provided) return false;
  const a = Buffer.from(storedToken, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.get('/status', async (req, res) => {
  try {
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);

    res.json({
      success: true,
      setupRequired: admins.length === 0,
    });
  } catch (error) {
    logger.error({ error }, 'Failed to check setup status');
    res.status(500).json({ success: false, error: 'Failed to check setup status' });
  }
});

router.post('/', async (req, res) => {
  try {
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);

    if (admins.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'Admin user already exists. Setup is no longer available.',
      });
    }

    const { email, password, firstName, lastName } = req.body;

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

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        error: 'A user with this email already exists.',
      });
    }

    const passwordHash = await hashPassword(password);
    const recoveryToken = crypto.randomBytes(32).toString('hex');
    const sessionId = crypto.randomUUID();

    const { newUser, accessToken, refreshToken } = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          email,
          passwordHash,
          firstName: firstName || 'Admin',
          lastName: lastName || 'User',
          isActive: true,
          isVerified: true,
          role: 'admin',
          metadata: JSON.stringify({ setupCompleted: true, recoveryToken }),
        })
        .returning();

      const createdUser = inserted[0];
      if (!createdUser) {
        throw new Error('Failed to create admin user');
      }

      const tokenPayload = {
        userId: createdUser.id,
        roles: [createdUser.role],
        sid: sessionId,
        jti: crypto.randomUUID(),
      };
      const access = jwt.sign(tokenPayload, JWT_ACCESS_SECRET, { expiresIn: '15m' });
      const refresh = jwt.sign(
        { ...tokenPayload, jti: crypto.randomUUID() },
        JWT_REFRESH_SECRET,
        { expiresIn: '7d' },
      );

      await tx.insert(sessions).values({
        id: sessionId,
        userId: createdUser.id,
        token: access,
        refreshToken: refresh,
        ipAddress: req.ip || null,
        userAgent: req.get('user-agent') || null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      return { newUser: createdUser, accessToken: access, refreshToken: refresh };
    });

    logger.info(`[Setup] Admin user created: ${newUser.id} (${email})`);

    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      ...(process.env.DOMAIN_NAME ? { domain: `.${process.env.DOMAIN_NAME}` } : {}),
      path: '/',
    };

    res.cookie('accessToken', accessToken, { ...cookieOpts, maxAge: 15 * 60 * 1000 });
    res.cookie('refreshToken', refreshToken, { ...cookieOpts, maxAge: 7 * 24 * 60 * 60 * 1000 });

    res.status(201).json({
      success: true,
      message: 'Admin account created successfully.',
      userId: newUser.id,
      accessToken,
      recoveryToken,
      recoveryTokenInstructions: 'Save this recovery token securely. You can use it to reset your password.',
    });
  } catch (error) {
    logger.error({ error }, 'Setup failed');
    res.status(500).json({ success: false, error: 'Setup failed: ' + error.message });
  }
});

router.post('/reset-password', passwordResetLimiter, passwordResetByEmailLimiter, async (req, res) => {
  try {
    const { email, recoveryToken, newPassword } = req.body;

    if (typeof email !== 'string' || !email || typeof recoveryToken !== 'string' || !recoveryToken || typeof newPassword !== 'string' || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Email, recovery token, and new password are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 8 characters.',
      });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found.',
      });
    }

    const meta = typeof user.metadata === 'string' ? JSON.parse(user.metadata) : (user.metadata || {});
    if (!tokensMatch(meta.recoveryToken, recoveryToken)) {
      return res.status(401).json({
        success: false,
        error: 'Invalid recovery token.',
      });
    }

    const newHash = await hashPassword(newPassword);
    const newRecoveryToken = crypto.randomBytes(32).toString('hex');

    // Manual BEGIN/COMMIT on a checked-out client: drizzle's db.transaction
    // releases the client in a finally that runs after BEGIN, so a rejected
    // BEGIN used to keep the client checked out of the pool for good.
    //
    // The row is locked and the token re-checked inside the transaction, so
    // two requests that hold the same token cannot both commit: the second
    // one sees the rotated token and stops before deleting sessions.
    const client = await pool.connect();
    // Session ids killed by this reset: their access tokens must be rejected
    // too, not just their refresh tokens.
    let revokedSids = [];
    try {
      await client.query('BEGIN');
      const locked = await client.query(
        'SELECT metadata FROM users WHERE id = $1::uuid FOR UPDATE',
        [user.id],
      );
      const lockedMeta = normalizeMeta(locked.rows[0]?.metadata);
      if (!tokensMatch(lockedMeta.recoveryToken, recoveryToken)) {
        await client.query('ROLLBACK').catch(() => {});
        return res.status(401).json({
          success: false,
          error: 'Invalid recovery token.',
        });
      }
      await client.query(
        'UPDATE users SET password_hash = $2, metadata = $3, updated_at = NOW() WHERE id = $1::uuid',
        [user.id, newHash, JSON.stringify({ ...lockedMeta, recoveryToken: newRecoveryToken })],
      );
      const userSessions = await client.query(
        'SELECT id FROM sessions WHERE user_id = $1::uuid',
        [user.id],
      );
      revokedSids = userSessions.rows.map((row) => row.id);
      await client.query('DELETE FROM sessions WHERE user_id = $1::uuid', [user.id]);
      await client.query('COMMIT');
    } catch (txError) {
      await client.query('ROLLBACK').catch(() => {});
      throw txError;
    } finally {
      client.release();
    }

    // Best effort: a revocation-store outage must not turn a committed reset
    // into an error. The session rows are already gone, so refresh is blocked.
    for (const sid of revokedSids) {
      await revokeSessionId(sid);
    }

    logger.info(`[Auth] Password reset for user: ${user.id}`);

    res.json({
      success: true,
      message: 'Password reset successfully.',
      newRecoveryToken,
    });
  } catch (error) {
    logger.error({ error }, 'Password reset failed');
    res.status(500).json({ success: false, error: 'Password reset failed' });
  }
});

export default router;
