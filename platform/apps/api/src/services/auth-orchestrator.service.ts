// مسیر: apps/api/src/services/auth-orchestrator.service.ts
// Complete Auth Service - Migrated from MongoDB/Mongoose to PostgreSQL/Drizzle

import bcrypt from 'bcrypt';
import { eq, and, or, sql } from 'drizzle-orm';
import { db } from '../config/drizzle.js';
import { users, sessions } from '../db/schema.js';
import { logger } from '../utils/logger.js';

const SALT_ROUNDS = 12;
//TODO: Implament or
void or
// ===========================
// Type Definitions
// ===========================

interface User {
  id: string;
  email?: string | null;
  phone?: string | null;
  passwordHash?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  isActive: boolean;
  isVerified: boolean;
  role: string;
  metadata: any;
  saleorId?: string | null;
  strapiId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastLogin?: Date | null;
  // Legacy compatibility
  _id?: string;
  status?: string;
  roles?: string[];
  authMethods?: any;
  external?: any;
}

interface Session {
  id: string;
  userId: string;
  token: string;
  refreshToken?: string | null;
  deviceInfo: any;
  ipAddress?: string | null;
  userAgent?: string | null;
  expiresAt: Date;
  createdAt: Date;
  lastActivity: Date;
  // Legacy compatibility
  _id?: string;
}

interface SessionInfo {
  ipAddress?: string;
  userAgent?: string;
}

interface InjectedServices {
  config: any;
  saleor: any;
  email: any;
  sms: any;
  codes: any;
}

// ===========================
// Helper Functions
// ===========================

/**
 * Convert DB user to legacy format for backward compatibility
 */
function toLegacyUser(user: typeof users.$inferSelect): User {
  return {
    id: user.id,
    _id: user.id, // Legacy compatibility

    email: user.email || undefined,
    phone: user.phone || undefined,
    passwordHash: user.passwordHash || undefined,

    firstName: user.firstName || '',
    lastName: user.lastName || '',

    isActive: user.isActive ?? false,
    isVerified: user.isVerified ?? false,

    // role can never be null in legacy format → fallback to "customer"
    role: user.role ?? 'customer',

    // roles must be always an array of strings
    roles: [user.role ?? 'customer'],

    status: (user.isActive ?? false) ? 'active' : 'inactive',

    metadata: user.metadata || {},

    saleorId: user.saleorId || undefined,
    strapiId: user.strapiId || undefined,

    createdAt: user.createdAt ?? new Date(),
    updatedAt: user.updatedAt ?? new Date(),

    lastLogin: user.lastLogin || undefined,

    authMethods: {
      email: user.email ? { email: user.email } : undefined,
      phone: user.phone || undefined,
    },

    external: {
      saleorEmail: user.email || undefined,
    },
  };
}


/**
 * Convert DB session to legacy format
 */
function toLegacySession(session: typeof sessions.$inferSelect): Session {
  return {
    id: session.id,
    _id: session.id, // Legacy compatibility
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
async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare password with hash
 */
async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ===========================
// User Registration Functions
// ===========================

/**
 * Register a new user with email and password
 */
export async function registerWithEmailPassword(
  email: string,
  password: string,
  injectedServices: InjectedServices
): Promise<User> {
  try {
    logger.info(`[Auth] Registering new user with email: ${email}`);

    // Check if user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser.length > 0) {
      const error = new Error('User with this email already exists.');
      (error as any).statusCode = 409;
      throw error;
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create new user
const inserted = await db
  .insert(users)
  .values({
    email,
    passwordHash,
    isActive: true, // Auto-activate until SMTP is configured
    isVerified: true, // Skip email verification until SMTP is configured
    role: 'customer',
    metadata: {},
  })
  .returning();

const newUser = inserted[0];
if (!newUser) {
  const error = new Error('[Auth] Failed to create user.');
  (error as any).statusCode = 500;
  throw error;
}

logger.info(`[Auth] User registered successfully: ${newUser.id}`);

    // Sync with Saleor if available
    try {
      if (injectedServices.saleor?.createOrUpdateCustomer) {
        const saleorCustomer = await injectedServices.saleor.createOrUpdateCustomer({
          email: newUser.email,
          firstName: newUser.firstName,
          lastName: newUser.lastName,
        });
        
        if (saleorCustomer?.id) {
          await db
            .update(users)
            .set({ saleorId: saleorCustomer.id })
            .where(eq(users.id, newUser.id));
          
          newUser.saleorId = saleorCustomer.id;
        }
      }
    } catch (saleorError) {
      logger.warn(`[Auth] Saleor sync failed for user ${newUser.id}:`, saleorError);
    }

    return toLegacyUser(newUser);
  } catch (error) {
    logger.error('[Auth] Error registering user:', error);
    throw error;
  }
}

/**
 * Register a new user with phone and password
 */
export async function registerWithPhone(
  data: { phone: string; password: string },
  _injectedServices: InjectedServices
): Promise<User> {
  try {
    logger.info(`[Auth] Registering new user with phone: ${data.phone}`);

    // Check if user already exists
    const existingUser = await db
      .select()
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existingUser.length > 0) {
      const error = new Error('User with this phone number already exists.');
      (error as any).statusCode = 409;
      throw error;
    }

    // Hash password
    const passwordHash = await hashPassword(data.password);

    // Insert new user
    const inserted = await db
      .insert(users)
      .values({
        phone: data.phone,
        passwordHash,
        isActive: true, // Phone users become active after OTP verification
        isVerified: true,
        role: 'customer',
        metadata: {},
      })
      .returning();
    // ✅ نوع newUser دیگر undefined نخواهد بود
    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error('[Auth] Failed to create user with phone.');
      (error as any).statusCode = 500;
      throw error;
    }

    logger.info(`[Auth] User registered with phone successfully: ${newUser.id}`);

    return toLegacyUser(newUser);
  } catch (error) {
    logger.error('[Auth] Error registering user with phone:', error);
    throw error;
  }
}


// ===========================
// User Login Functions
// ===========================

/**
 * Login user with email and password
 */
export async function loginWithEmailPassword(
  email: string,
  password: string
): Promise<User> {
  try {
    logger.info(`[Auth] Login attempt for email: ${email}`);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      const error = new Error('Invalid email or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    if (!user.passwordHash) {
      const error = new Error('This account uses a different login method.');
      (error as any).statusCode = 400;
      throw error;
    }

    // Compare password
    const isPasswordValid = await comparePassword(password, user.passwordHash);

    if (!isPasswordValid) {
      const error = new Error('Invalid email or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    // Update last login
    await db
      .update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, user.id));

    user.lastLogin = new Date();

    logger.info(`[Auth] Login successful for user: ${user.id}`);

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error during login:', error);
    throw error;
  }
}

/**
 * Login user with phone and password
 */
export async function loginWithPhonePassword(
  phone: string,
  password: string
): Promise<User> {
  try {
    logger.info(`[Auth] Login attempt for phone: ${phone}`);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .limit(1);

    if (!user) {
      const error = new Error('Invalid phone or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    if (!user.passwordHash) {
      const error = new Error('This account uses a different login method.');
      (error as any).statusCode = 400;
      throw error;
    }

    // Compare password
    const isPasswordValid = await comparePassword(password, user.passwordHash);

    if (!isPasswordValid) {
      const error = new Error('Invalid phone or password.');
      (error as any).statusCode = 401;
      throw error;
    }

    // Update last login
    await db
      .update(users)
      .set({ lastLogin: new Date() })
      .where(eq(users.id, user.id));

    user.lastLogin = new Date();

    logger.info(`[Auth] Login successful for user: ${user.id}`);

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error during phone login:', error);
    throw error;
  }
}

// ===========================
// Google OAuth Functions
// ===========================

/**
 * Find or create user by Google profile
 */
/**
 * Find or create user by Google profile
 */
export async function findOrCreateUserByGoogle(
  googleUserInfo: any,
  injectedServices: InjectedServices
): Promise<User> {
  try {
    logger.info(`[Auth] Google OAuth for email: ${googleUserInfo.email}`);

    // Try to find existing user
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, googleUserInfo.email))
      .limit(1);

    if (existingUser) {
      // Update last login
      await db
        .update(users)
        .set({ lastLogin: new Date() })
        .where(eq(users.id, existingUser.id));

      existingUser.lastLogin = new Date();

      logger.info(`[Auth] Existing Google user logged in: ${existingUser.id}`);
      return toLegacyUser(existingUser);
    }

    // Create new user
    const inserted = await db
      .insert(users)
      .values({
        email: googleUserInfo.email,
        firstName: googleUserInfo.given_name || googleUserInfo.name?.split(' ')[0],
        lastName: googleUserInfo.family_name || googleUserInfo.name?.split(' ')[1],
        profileImage: googleUserInfo.picture,
        isActive: true, // Google users are auto-verified
        isVerified: true,
        role: 'customer',
        metadata: {
          googleId: googleUserInfo.sub,
          locale: googleUserInfo.locale,
        },
      })
      .returning();

    const newUser = inserted[0];
    if (!newUser) {
      const error = new Error('[Auth] Failed to create new Google user.');
      (error as any).statusCode = 500; // Internal Server Error
      throw error;
    }

    logger.info(`[Auth] New Google user created: ${newUser.id}`);

    // Sync with Saleor
    try {
      if (injectedServices.saleor?.createOrUpdateCustomer) {
        const saleorCustomer = await injectedServices.saleor.createOrUpdateCustomer({
          email: newUser.email,
          firstName: newUser.firstName,
          lastName: newUser.lastName,
        });
        
        if (saleorCustomer?.id) {
          await db
            .update(users)
            .set({ saleorId: saleorCustomer.id })
            .where(eq(users.id, newUser.id));
          
          newUser.saleorId = saleorCustomer.id;
        }
      }
    } catch (saleorError) {
      logger.warn(`[Auth] Saleor sync failed for Google user ${newUser.id}:`, saleorError);
    }

    return toLegacyUser(newUser);
  } catch (error) {
    logger.error('[Auth] Error in Google OAuth:', error);
    throw error;
  }
}

// ===========================
// Session Management Functions
// ===========================

/**
 * Create a new session for a user
 */
export async function createSession(
  userId: string,
  tempRefreshToken: string,
  sessionInfo: SessionInfo,
  deviceId: string | null,
  loginMethod: string
): Promise<{ newSession: Session; isNewDevice: boolean }> {
  try {
    logger.info(`[Auth] Creating session for user ${userId}`);

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const deviceInfo = {
      deviceId: deviceId || 'unknown',
      loginMethod,
      browser: sessionInfo.userAgent?.split('/')[0],
    };

    // Check if this is a new device
    let isNewDevice = true;
    if (deviceId) {
      const existingSessions = await db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.userId, userId),
            sql`${sessions.deviceInfo}->>'deviceId' = ${deviceId}`
          )
        )
        .limit(1);

      isNewDevice = existingSessions.length === 0;
    }

    // Create new session
    const inserted = await db
      .insert(sessions)
      .values({
        userId,
        token: tempRefreshToken,
        refreshToken: tempRefreshToken,
        deviceInfo,
        ipAddress: sessionInfo.ipAddress,
        userAgent: sessionInfo.userAgent,
        expiresAt,
      })
      .returning();

    const newSession = inserted[0];
    if (!newSession) {
      const err = new Error('[Auth] Failed to create session.');
      (err as any).statusCode = 500;
      throw err;
    }

    logger.info(`[Auth] Session created: ${newSession.id}`);

    return {
      newSession: toLegacySession(newSession),
      isNewDevice,
    };
  } catch (error) {
    logger.error('[Auth] Error creating session:', error);
    throw error;
  }
}


/**
 * Find user by valid session
 */
export async function findUserByValidSession(
  userId: string,
  sessionId: string
): Promise<User | null> {
  try {
    logger.debug(`[Auth] Validating session ${sessionId} for user ${userId}`);

    const [session] = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.id, sessionId),
          eq(sessions.userId, userId)
        )
      )
      .limit(1);

    if (!session) {
      logger.warn(`[Auth] Session not found: ${sessionId}`);
      return null;
    }

    // Check if session is expired
    if (session.expiresAt < new Date()) {
      logger.warn(`[Auth] Session expired: ${sessionId}`);
      
      // Delete expired session
      await db.delete(sessions).where(eq(sessions.id, sessionId));
      
      return null;
    }

    // Update last activity
    await db
      .update(sessions)
      .set({ lastActivity: new Date() })
      .where(eq(sessions.id, sessionId));

    // Get user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      logger.warn(`[Auth] User not found for session: ${userId}`);
      return null;
    }

    return toLegacyUser(user);
  } catch (error) {
    logger.error('[Auth] Error validating session:', error);
    throw error;
  }
}

// ===========================
// User Query Functions
// ===========================

/**
 * Find user by ID
 */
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

/**
 * Find user by email or phone
 */
export async function findUserByEmailOrPhone(
  identifier: { email?: string; phone?: string }
): Promise<User> {
  try {
    let query;

    if (identifier.email) {
      query = db
        .select()
        .from(users)
        .where(eq(users.email, identifier.email))
        .limit(1);
    } else if (identifier.phone) {
      query = db
        .select()
        .from(users)
        .where(eq(users.phone, identifier.phone))
        .limit(1);
    } else {
      throw new Error('Either email or phone must be provided');
    }

    const [user] = await query;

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

// ===========================
// User Activation Functions
// ===========================

/**
 * Activate user account
 */
export async function activateUserAccount(userId: string): Promise<User> {
  try {
    logger.info(`[Auth] Activating user account: ${userId}`);

    const [updatedUser] = await db
      .update(users)
      .set({
        isActive: true,
        isVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updatedUser) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    logger.info(`[Auth] User activated: ${userId}`);

    return toLegacyUser(updatedUser);
  } catch (error) {
    logger.error('[Auth] Error activating user:', error);
    throw error;
  }
}

// ===========================
// Device Trust Functions
// ===========================

/**
 * Check if a device is trusted for a user
 */
export async function isTrustedDevice(
  userId: string,
  deviceId: string
): Promise<boolean> {
  try {
    const existingSessions = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.userId, userId),
          sql`${sessions.deviceInfo}->>'deviceId' = ${deviceId}`
        )
      )
      .limit(1);

    return existingSessions.length > 0;
  } catch (error) {
    logger.error('[Auth] Error checking trusted device:', error);
    return false;
  }
}

// ===========================
// Profile Management Functions
// ===========================

/**
 * Complete user profile
 */
export async function completeUserProfile(
  userId: string,
  username: string,
  injectedServices: InjectedServices
): Promise<User> {
  try {
    logger.info(`[Auth] Completing profile for user: ${userId}`);

    // Check if username is taken (using firstName as username field)
    const [existingUser] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.firstName, username),
          sql`${users.id}::text <> ${userId}`
        )
      )
      .limit(1);

    if (existingUser) {
      const error = new Error('Username is already taken.');
      (error as any).statusCode = 409;
      throw error;
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        firstName: username,
        isActive: true,
        isVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updatedUser) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    logger.info(`[Auth] Profile completed for user: ${userId}`);

    // Sync with Saleor
    try {
      if (injectedServices.saleor?.createOrUpdateCustomer) {
        await injectedServices.saleor.createOrUpdateCustomer({
          email: updatedUser.email,
          firstName: updatedUser.firstName,
          lastName: updatedUser.lastName,
        });
      }
    } catch (saleorError) {
      logger.warn(`[Auth] Saleor sync failed during profile completion:`, saleorError);
    }

    return toLegacyUser(updatedUser);
  } catch (error) {
    logger.error('[Auth] Error completing profile:', error);
    throw error;
  }
}

// ===========================
// Authentication Initiation
// ===========================

/**
 * Initiate authentication process (send email or SMS)
 */
export async function initiateAuthProcess(
  identifier: string,
  injectedServices: InjectedServices
): Promise<void> {
  try {
    const isEmail = identifier.includes('@');

    if (isEmail) {
      // Find user by email
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, identifier))
        .limit(1);

      if (!user) {
        const error = new Error('User not found.');
        (error as any).statusCode = 404;
        throw error;
      }

      // Generate and store magic link code
      const code = injectedServices.codes.storeCode(identifier);

      // Send email verification code
      await injectedServices.email.sendVerificationCode(identifier, code);

      logger.info(`[Auth] Verification email sent to: ${identifier}`);
    } else {
      // Treat as phone number
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.phone, identifier))
        .limit(1);

      if (!user) {
        // Create inactive user with phone
        const inserted = await db
          .insert(users)
          .values({
            phone: identifier,
            isActive: false,
            isVerified: false,
            role: 'customer',
            metadata: {},
          })
          .returning();

        // ✅ Type-safe check
        const newUser = inserted[0];
        if (!newUser) {
          const error = new Error('[Auth] Failed to create user for phone verification.');
          (error as any).statusCode = 500;
          throw error;
        }

        logger.info(`[Auth] New user created with phone: ${newUser.id}`);
      }

      // Generate and store OTP
      const code = injectedServices.codes.storeCode(identifier);

      // Send SMS verification code
      await injectedServices.sms.sendVerificationCode(identifier, code);

      logger.info(`[Auth] Verification SMS sent to: ${identifier}`);
    }
  } catch (error) {
    logger.error('[Auth] Error initiating auth process:', error);
    throw error;
  }
}


// ===========================
// Export All Functions
// ===========================

export default {
  registerWithEmailPassword,
  registerWithPhone,
  loginWithEmailPassword,
  loginWithPhonePassword,
  findOrCreateUserByGoogle,
  createSession,
  findUserByValidSession,
  findUserById,
  findUserByEmailOrPhone,
  activateUserAccount,
  isTrustedDevice,
  completeUserProfile,
  initiateAuthProcess,
};
