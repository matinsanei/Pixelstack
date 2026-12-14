import express from 'express';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../config/drizzle.js';
import { users, sessions } from '../db/schema.js';
import { strictLimiter } from '../middlewares/rateLimit.middleware.js';
import { hashPassword } from '../services/auth-orchestrator/helpers.js';
import { logger } from '../utils/logger.js';
import jwt from 'jsonwebtoken';
import { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } from '../config/index.js';

const router = express.Router();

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

    const inserted = await db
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

    const newUser = inserted[0];
    if (!newUser) {
      throw new Error('Failed to create admin user');
    }

    logger.info(`[Setup] Admin user created: ${newUser.id} (${email})`);

    const tokenPayload = { userId: newUser.id, roles: [newUser.role] };
    const accessToken = jwt.sign(tokenPayload, JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: '7d' });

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

router.post('/reset-password', strictLimiter, async (req, res) => {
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
    const storedToken = typeof meta.recoveryToken === 'string' ? meta.recoveryToken : '';
    const providedBuf = Buffer.from(recoveryToken, 'utf8');
    const storedBuf = Buffer.from(storedToken, 'utf8');
    if (
      !storedToken ||
      providedBuf.length !== storedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, storedBuf)
    ) {
      return res.status(401).json({
        success: false,
        error: 'Invalid recovery token.',
      });
    }

    const newHash = await hashPassword(newPassword);
    const newRecoveryToken = crypto.randomBytes(32).toString('hex');

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          passwordHash: newHash,
          metadata: JSON.stringify({ ...meta, recoveryToken: newRecoveryToken }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(users.id, user.id));

      await tx.delete(sessions).where(eq(sessions.userId, user.id));
    });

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
