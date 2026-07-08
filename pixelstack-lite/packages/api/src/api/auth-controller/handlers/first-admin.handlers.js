import { eq, sql } from 'drizzle-orm';
import { db } from '../../../config/drizzle.js';
import { users } from '../../../db/schema.js';
import { hashPassword } from '../../../services/auth-orchestrator/helpers.js';
import { logger } from '../../../utils/logger.js';
import crypto from 'crypto';

export const handleCreateFirstAdmin = async (req, res, next) => {
  try {
    const { email, password, username, fullName } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required.',
      });
    }

    const emailRegex = /\S+@\S+\.\S+/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid email format.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters.',
      });
    }

    // Check if any admin user already exists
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

    // Check if email already exists
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser.length > 0) {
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
        username: username || email.split('@')[0],
        firstName: fullName?.split(' ')[0] || 'Admin',
        lastName: fullName?.split(' ').slice(1).join(' ') || 'User',
        isActive: true,
        isVerified: true,
        role: 'admin',
        recoveryToken,
        metadata: JSON.stringify({ isFirstAdmin: true, createdAt: new Date().toISOString() }),
      })
      .returning();

    const newUser = inserted[0];

    if (!newUser) {
      return res.status(500).json({
        success: false,
        error: 'Failed to create admin user.',
      });
    }

    logger.info(`[FirstAdmin] First admin user created: ${newUser.id} (${email})`);

    // Return tokens for immediate login
    const jwt = (await import('jsonwebtoken')).default;
    const { JWT_ACCESS_SECRET, JWT_REFRESH_SECRET } = await import('../../../config/index.js');

    const tokenPayload = { userId: newUser.id, roles: [newUser.role] };
    const accessToken = jwt.sign(tokenPayload, JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: '7d' });

    const cookieDomain = process.env.COOKIE_DOMAIN || '.pixelstack.cloud';
    const secure = process.env.COOKIE_SECURE !== 'false';

    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'none',
      domain: cookieDomain,
      path: '/',
      maxAge: 15 * 60 * 1000,
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'none',
      domain: cookieDomain,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      success: true,
      message: 'First admin user created successfully.',
      user: {
        id: newUser.id,
        email: newUser.email,
        username: newUser.username,
        role: newUser.role,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
      },
      accessToken,
      refreshToken,
    });

  } catch (error) {
    logger.error('[FirstAdmin] Error creating first admin:', error);
    next(error);
  }
};
