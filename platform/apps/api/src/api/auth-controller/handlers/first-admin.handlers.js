import { eq } from 'drizzle-orm';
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

    // Check if ANY admin exists — this is the one-time gate
    const existingAdmin = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);

    if (existingAdmin.length > 0) {
      logger.warn(`[FirstAdmin] BLOCKED: Admin already exists — someone tried to create a second admin`);
      return res.status(403).json({
        success: false,
        error: 'Admin user already exists. Setup is no longer available.',
      });
    }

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
        firstName: fullName?.split(' ')[0] || 'Admin',
        lastName: fullName?.split(' ').slice(1).join(' ') || 'User',
        isActive: true,
        isVerified: true,
        role: 'admin',
        metadata: JSON.stringify({ isFirstAdmin: true, recoveryToken, createdAt: new Date().toISOString() }),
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
