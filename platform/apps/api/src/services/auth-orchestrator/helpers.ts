// apps/api/src/services/auth-orchestrator/helpers.ts
import bcrypt from 'bcryptjs';
import { SALT_ROUNDS, users, sessions } from './config.js';
import type { User, Session } from './types.js';

/**
 * Convert DB user to legacy format for backward compatibility
 */
export function toLegacyUser(user: typeof users.$inferSelect): User {
  return {
    id: user.id,
    _id: user.id,

    email: user.email || undefined,
    phone: user.phone || undefined,
    passwordHash: user.passwordHash || undefined,

    firstName: user.firstName || '',
    lastName: user.lastName || '',

    profileImage: user.profileImage || undefined,
    avatarUrl: user.profileImage || undefined,

    isActive: user.isActive ?? false,
    isVerified: user.isVerified ?? false,

    role: user.role ?? 'customer',
    roles: [user.role ?? 'customer'],

    status: (user.isActive ?? false) ? 'active' : 'inactive',

    metadata: user.metadata || {},

    saleorId: user.saleorId || undefined,
    strapiId: user.strapiId || undefined,

    createdAt: user.createdAt ?? new Date(),
    updatedAt: user.updatedAt ?? new Date(),

    lastLogin: user.lastLogin || undefined,

    authMethods: {
      email: user.email ? { email: user.email, verified: user.isVerified ?? false } : undefined,
      phone: user.phone ? { number: user.phone, verified: user.isVerified ?? false } : undefined,
    },

    external: {
      saleorEmail: user.email || undefined,
    },
  };
}

/**
 * Convert DB session to legacy format
 */
export function toLegacySession(session: typeof sessions.$inferSelect): Session {
  return {
    id: session.id,
    _id: session.id,
    userId: session.userId,
    token: session.token,
    refreshToken: session.refreshToken,
    deviceInfo: session.deviceInfo,
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
    expiresAt: session.expiresAt,
    createdAt: session.createdAt!,
    lastActivity: session.lastActivity!,
  };
}

/**
 * Hash password using bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare password with hash
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}