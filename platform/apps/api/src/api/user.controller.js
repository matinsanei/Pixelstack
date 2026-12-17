// ✅ REFACTORED TO USE DRIZZLE ORM - PostgreSQL with UUID support
import { db } from '../config/drizzle.js';
import { users, sessions, addresses, orders, wallets, walletTransactions, reviews, tickets } from '../db/schema.js';
import { eq, and, ne, desc, count, sql } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import * as smsService from '../services/sms.service.js';
import * as emailService from '../services/email.service.js';
import * as codeManager from '../services/codeManager.js';
import redisClient from '../config/redis.js';
import { hashPassword, comparePassword } from '../services/auth-orchestrator/helpers.js';
import { RequestContextStore } from '../core/request-context.js';
import { syncUserProfileToSaleor } from '../services/saleor-user.service.js';

// Phase-1 multi-tenancy: "already registered" checks are scoped to the
// request shop — the same email/phone on ANOTHER shop is a different
// account and must not block changes here.
const requestShopId = () => RequestContextStore.get().shopId || 'default';

// Convert Persian/Arabic-Indic digits to ASCII so the stored/compared phone is
// always in the expected form regardless of the client's keyboard/locale.
const toEnDigits = (value) => {
  if (value == null) return '';
  return String(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
};

// Binding codes live under a distinct key namespace so a login code issued for
// the same phone/shop cannot overwrite an outstanding binding code.
const phoneBindingId = (phone) => `bind:${phone}`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;
const normalizePhone = (value) => toEnDigits(value).replace(/[\s()-]+/g, '').trim();
const isValidEmail = (value) =>
  typeof value === 'string' && value.trim().length <= 254 && EMAIL_RE.test(value.trim());

// 8–128 chars. Rules mirror what the frontend enforces, so the API stays the
// single source of truth and never trusts client-side validation alone.
const isValidPassword = (value) =>
  typeof value === 'string' && value.length >= 8 && value.length <= 128;

/**
 * Extract a DB user row into the public "settings" shape.
 * Never includes passwordHash.
 */
const formatUserSettings = (user) => ({
  id: user.id,
  email: user.email,
  phone: user.phone,
  hasEmail: !!user.email,
  hasPhone: !!user.phone,
  hasPassword: !!user.passwordHash,
  firstName: user.firstName,
  lastName: user.lastName,
  profileImage: user.profileImage,
  avatarUrl: user.profileImage, // alias consumed by the storefront Profile
  role: user.role,
  isVerified: user.isVerified,
  createdAt: user.createdAt,
  lastLogin: user.lastLogin,
  // ✅ Extract preferences from metadata JSONB
  secondaryEmail: user.metadata?.secondaryEmail || '',
  secondaryEmailVerified: !!user.metadata?.secondaryEmailVerified,
  preferences: user.metadata?.preferences || {},
  notifications: user.metadata?.notifications || {},
  language: user.metadata?.language || 'fa',
  theme: user.metadata?.theme || 'light',
});

// Normalise a unique-violation (SQLSTATE 23505) thrown by Drizzle into a clean
// 409. Works whether the code sits on the error or its `cause` (Drizzle wraps pg).
const isUniqueViolation = (error) =>
  error?.code === '23505' || error?.cause?.code === '23505';

const conflict = (message) => {
  const error = new Error(message);
  error.statusCode = 409;
  return error;
};

const badRequest = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

/**
 * Find another account in the same shop whose stored phone normalizes to the
 * same value (existing rows may be formatted like "0912 345-6789").
 */
const findNormalizedPhoneConflict = async (phone, shopId, excludeUserId) => {
  const [row] = await db
    .select({ id: users.id, phone: users.phone })
    .from(users)
    .where(
      and(
        eq(users.shopId, shopId),
        ne(users.id, excludeUserId),
        sql`translate(regexp_replace(replace(${users.phone}, chr(160), ''), '[\\s()-]+', '', 'g'), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789') = ${phone}`
      )
    )
    .limit(1);
  return row || null;
};

/**
 * Get user settings/profile
 * @route GET /api/user/settings
 */
export const getUserSettings = async (req, res, next) => {
  try {
    const { userId } = req.user;

    // ✅ Query users table using Drizzle ORM with UUID
    const userResult = await db
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        passwordHash: users.passwordHash,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImage: users.profileImage,
        role: users.role,
        metadata: users.metadata, // JSONB field for settings/preferences
        isVerified: users.isVerified,
        createdAt: users.createdAt,
        lastLogin: users.lastLogin,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (userResult.length === 0) {
      logger.warn(`⚠️ [User] User not found: ${userId}`);
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    logger.info(`✅ [User] Retrieved settings for user ${userId}`);
    res.status(200).json({ success: true, settings: formatUserSettings(userResult[0]) });
  } catch (error) {
    logger.error('❌ [User] Error fetching user settings:', error);
    next(error);
  }
};

/**
 * Update user settings/profile
 * @route PATCH /api/user/settings
 *
 * Wrapped in a transaction so the metadata read-merge-write is atomic — two
 * concurrent PATCHes can no longer clobber each other's metadata (lost update).
 * Email/phone/password are NOT whitelisted here on purpose: they are mutable
 * only through the dedicated verified endpoints (see below).
 */
export const updateUserSettings = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const updates = req.body;

    // ✅ Validate updates (prevent role/critical field updates)
    const allowedFields = [
      'firstName',
      'lastName',
      'profileImage',
      'preferences',
      'notifications',
      'language',
      'theme',
    ];

    // ✅ Separate direct fields from metadata fields
    const directUpdates = {};
    const metadataUpdates = {};

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        if (['firstName', 'lastName', 'profileImage'].includes(key)) {
          directUpdates[key] = value;
        } else {
          metadataUpdates[key] = value;
        }
      }
    }

    const result = await db.transaction(async (tx) => {
      // ✅ Get current user to merge metadata (inside the tx = same connection,
      // so no other writer can interleave between read and write)
      const currentUser = await tx
        .select({ metadata: users.metadata })
        .from(users)
        .where(eq(users.id, userId))
        .for('update')
        .limit(1);

      if (currentUser.length === 0) {
        const error = new Error('User not found.');
        error.statusCode = 404;
        throw error;
      }

      // ✅ Merge new metadata with existing
      const updatedMetadata = {
        ...(currentUser[0].metadata || {}),
        ...metadataUpdates,
      };

      // ✅ Update user in database
      const updatePayload = {
        ...directUpdates,
        metadata: updatedMetadata,
        updatedAt: new Date(),
      };

      return tx
        .update(users)
        .set(updatePayload)
        .where(eq(users.id, userId))
        .returning({
          id: users.id,
          email: users.email,
          phone: users.phone,
          passwordHash: users.passwordHash,
          firstName: users.firstName,
          lastName: users.lastName,
          profileImage: users.profileImage,
          role: users.role,
          metadata: users.metadata,
          isVerified: users.isVerified,
          createdAt: users.createdAt,
          lastLogin: users.lastLogin,
          updatedAt: users.updatedAt,
        });
    });

    if (result.length === 0) {
      const error = new Error('Failed to update user settings.');
      error.statusCode = 500;
      throw error;
    }

    logger.info(`✅ [User] Updated settings for user ${userId}`);
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[User] Non-critical Saleor profile sync error: ${err.message}`)
    );
    res.status(200).json({ success: true, settings: formatUserSettings(result[0]) });
  } catch (error) {
    logger.error('❌ [User] Error updating user settings:', error);
    next(error);
  }
};

/**
 * Send a one-time recovery code to the user's verified email or phone.
 * Used ONLY when the account has no password yet (OAuth / passwordless users)
 * so they can prove control of a contact channel before setting a password.
 * @route POST /api/user/password/send-code
 */
export const handleSendPasswordRecoveryCode = async (req, res, next) => {
  try {
    const { userId } = req.user;

    const [user] = await db
      .select({ email: users.email, phone: users.phone, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    if (user.passwordHash) {
      throw badRequest('You already have a password. Use the change-password flow instead.');
    }

    const code = await codeManager.storeCode(`me:pw:${userId}`);

    if (user.email) {
      await emailService.sendVerificationCode(user.email, code);
    } else if (user.phone) {
      await smsService.sendVerificationCode(user.phone, code);
    } else {
      throw badRequest('No verified contact method on this account.');
    }

    logger.info(`✅ [User] Password recovery code sent for user ${userId}`);
    res.status(200).json({ success: true, message: 'Verification code sent.' });
  } catch (error) {
    logger.error('❌ [User] Error sending password recovery code:', error);
    next(error);
  }
};

/**
 * Set or change the account password.
 *
 * - Users WITH a password must supply `currentPassword` (re-auth proof).
 * - Users WITHOUT a password (OAuth/passwordless) must supply a `verificationCode`
 *   previously sent to their verified email/phone (see send-code above).
 *
 * On success every OTHER session is revoked; the current one is kept. Runs in a
 * transaction so the hash write + session revoke are atomic.
 * @route POST /api/user/password
 */
export const handleChangePassword = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const currentSessionId = req.user?.sid || null;
    const { currentPassword, verificationCode, newPassword } = req.body;

    if (!isValidPassword(newPassword)) {
      throw badRequest('Password must be between 8 and 128 characters.');
    }

    const [user] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    if (user.passwordHash) {
      if (!currentPassword) {
        throw badRequest('Current password is required.');
      }
      const matches = await comparePassword(currentPassword, user.passwordHash);
      if (!matches) {
        throw badRequest('Current password is incorrect.');
      }
    } else {
      if (!verificationCode) {
        throw badRequest('A verification code is required to set a password.');
      }
      const ok = await codeManager.verifyCode(`me:pw:${userId}`, toEnDigits(verificationCode).trim());
      if (!ok) {
        throw badRequest('Invalid or expired verification code.');
      }
    }

    const newHash = await hashPassword(newPassword);

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash: newHash, updatedAt: new Date() })
        .where(eq(users.id, userId));

      // Revoke every session EXCEPT the current one → stolen sessions die with
      // the old password, but the user isn't force-logged-out of this device.
      if (currentSessionId) {
        await tx
          .delete(sessions)
          .where(and(eq(sessions.userId, userId), ne(sessions.id, currentSessionId)));
      } else {
        await tx.delete(sessions).where(eq(sessions.userId, userId));
      }
    });

    logger.info(`✅ [User] Password updated for user ${userId}`);
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[User] Non-critical Saleor profile sync error: ${err.message}`)
    );
    res.status(200).json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    logger.error('❌ [User] Error changing password:', error);
    next(error);
  }
};

/**
 * Send a verification code to the user's NEW email address.
 * The target email is held in a pending Redis slot so the verify step can
 * confirm the address actually went through this flow. One-time, 15 min TTL.
 * @route POST /api/user/email/send-code
 */
export const handleSendEmailChangeCode = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const email = String(req.body.email || '').trim().toLowerCase();

    if (email.length > 255) {
      throw badRequest('Email is too long.');
    }
    if (!isValidEmail(email)) {
      throw badRequest('A valid email address is required.');
    }

    const [user] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }
    if (user.email && email === user.email) {
      throw badRequest('This is already your current email.');
    }

    // Prevent claiming another user's email. The unique index is the final
    // authority at commit time; this pre-check just fails fast with a clear error.
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), eq(users.shopId, requestShopId())))
      .limit(1);

    if (existing && existing.id !== userId) {
      throw conflict('This email is already registered to another account.');
    }

    const code = await codeManager.storeCode(`me:email:${userId}`);
    await redisClient.set(`pending:email:${userId}`, email, { EX: 900 });
    await emailService.sendVerificationCode(email, code);

    logger.info(`✅ [User] Email change code sent for user ${userId}`);
    res.status(200).json({ success: true, message: 'Verification code sent to your new email.' });
  } catch (error) {
    logger.error('❌ [User] Error sending email change code:', error);
    next(error);
  }
};

/**
 * Confirm the code from the pending email change and commit it.
 * The one-time code + unique index together prevent both replay and takeover races.
 * @route POST /api/user/email/verify
 */
export const handleVerifyEmailChange = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const email = String(req.body.email || '').trim().toLowerCase();
    const code = toEnDigits(req.body.code).trim();

    if (email.length > 255) {
      throw badRequest('Email is too long.');
    }
    if (!isValidEmail(email)) {
      throw badRequest('A valid email address is required.');
    }

    const pendingEmail = await redisClient.get(`pending:email:${userId}`);
    if (!pendingEmail || pendingEmail !== email) {
      throw badRequest('No pending email change for this address. Please request a new code.');
    }

    const ok = await codeManager.verifyCode(`me:email:${userId}`, code);
    if (!ok) {
      throw badRequest('Invalid or expired verification code.');
    }

    let result;
    try {
      result = await db
        .update(users)
        .set({ email, isVerified: true, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();
    } catch (dbError) {
      if (isUniqueViolation(dbError)) {
        throw conflict('This email is already registered to another account.');
      }
      throw dbError;
    }

    if (result.length === 0) {
      const error = new Error('Failed to update email.');
      error.statusCode = 500;
      throw error;
    }

    await redisClient.del(`pending:email:${userId}`);

    logger.info(`✅ [User] Email changed for user ${userId}`);
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[User] Non-critical Saleor profile sync error: ${err.message}`)
    );
    res.status(200).json({
      success: true,
      message: 'Email updated successfully.',
      settings: formatUserSettings(result[0]),
    });
  } catch (error) {
    logger.error('❌ [User] Error verifying email change:', error);
    next(error);
  }
};

/**
 * Send a verification code to the user's secondary email address.
 * @route POST /api/me/secondary-email/send-code
 */
export const handleSendSecondaryEmailCode = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!isValidEmail(email)) {
      throw badRequest('A valid email address is required.');
    }
    if (email.length > 255) {
      throw badRequest('Email is too long.');
    }

    const [user] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }
    if (user.email && email === user.email.toLowerCase()) {
      throw badRequest('Secondary email must be different from your primary email.');
    }

    const code = await codeManager.storeCode(`me:secondary-email:${userId}:${email}`);
    await redisClient.set(`pending:secondary-email:${userId}`, email, { EX: 900 });
    await emailService.sendVerificationCode(email, code);

    logger.info(`✅ [User] Secondary email verification code sent for user ${userId}`);
    res.status(200).json({ success: true, message: 'Verification code sent to your secondary email.' });
  } catch (error) {
    logger.error('❌ [User] Error sending secondary email code:', error);
    next(error);
  }
};

/**
 * Confirm the code for the pending secondary email and save it in user metadata.
 * Does not modify the primary email address.
 * @route POST /api/me/secondary-email/verify
 */
export const handleVerifySecondaryEmail = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const email = String(req.body.email || '').trim().toLowerCase();
    const code = String(req.body.code || '').trim();

    if (!isValidEmail(email)) {
      throw badRequest('A valid email address is required.');
    }

    const pendingEmail = await redisClient.get(`pending:secondary-email:${userId}`);
    if (!pendingEmail || pendingEmail !== email) {
      throw badRequest('No pending secondary email verification for this address. Please request a new code.');
    }

    const ok = await codeManager.verifyCode(`me:secondary-email:${userId}:${email}`, code);
    if (!ok) {
      throw badRequest('Invalid or expired verification code.');
    }

    const result = await db.transaction(async (tx) => {
      const [currentUser] = await tx
        .select({ metadata: users.metadata })
        .from(users)
        .where(eq(users.id, userId))
        .for('update')
        .limit(1);

      if (!currentUser) {
        const error = new Error('User not found.');
        error.statusCode = 404;
        throw error;
      }

      const updatedMetadata = {
        ...(currentUser.metadata || {}),
        secondaryEmail: email,
        secondaryEmailVerified: true,
      };

      return tx
        .update(users)
        .set({ metadata: updatedMetadata, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();
    });

    if (result.length === 0) {
      const error = new Error('Failed to save secondary email.');
      error.statusCode = 500;
      throw error;
    }

    // Delete the pending marker only if it still holds this verified address,
    // so a newer challenge created by another tab is preserved.
    const pendingKey = `pending:secondary-email:${userId}`;
    await redisClient.eval(
      "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end",
      { keys: [pendingKey], arguments: [email] }
    );

    logger.info(`✅ [User] Secondary email verified for user ${userId}`);
    res.status(200).json({
      success: true,
      message: 'Secondary email verified successfully.',
      settings: formatUserSettings(result[0]),
    });
  } catch (error) {
    logger.error('❌ [User] Error verifying secondary email:', error);
    next(error);
  }
};

/**
 * Send a verification OTP to the user's NEW phone number.
 * @route POST /api/user/phone/send-code
 */
export const handleSendPhoneChangeCode = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const phone = normalizePhone(req.body.phone);

    if (!PHONE_RE.test(phone)) {
      throw badRequest('A valid phone number is required.');
    }

    const [user] = await db
      .select({ phone: users.phone })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }
    if (user.phone && phone === user.phone) {
      throw badRequest('This is already your current phone number.');
    }

    const existing = await findNormalizedPhoneConflict(phone, requestShopId(), userId);
    if (existing) {
      throw conflict('This phone number is already registered to another account.');
    }

    const code = await codeManager.storeCode(`me:phone:${userId}`);
    await redisClient.set(`pending:phone:${userId}`, phone, { EX: 900 });
    await smsService.sendVerificationCode(phone, code);

    logger.info(`✅ [User] Phone change OTP sent for user ${userId}`);
    res.status(200).json({ success: true, message: 'Verification code sent to your new phone.' });
  } catch (error) {
    logger.error('❌ [User] Error sending phone change code:', error);
    next(error);
  }
};

/**
 * Confirm the OTP from the pending phone change and commit it.
 * @route POST /api/user/phone/verify
 */
export const handleVerifyPhoneChange = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const phone = normalizePhone(req.body.phone);
    const code = toEnDigits(req.body.code).trim();

    if (!PHONE_RE.test(phone)) {
      throw badRequest('A valid phone number is required.');
    }

    const pendingPhone = await redisClient.get(`pending:phone:${userId}`);
    if (!pendingPhone || pendingPhone !== phone) {
      throw badRequest('No pending phone change for this number. Please request a new code.');
    }

    const ok = await codeManager.verifyCode(`me:phone:${userId}`, code);
    if (!ok) {
      throw badRequest('Invalid or expired verification code.');
    }

    // Re-check under the normalized comparison: a legacy formatted row may
    // already belong to another account even though the raw value differs.
    const existing = await findNormalizedPhoneConflict(phone, requestShopId(), userId);
    if (existing) {
      throw conflict('This phone number is already registered to another account.');
    }

    let result;
    try {
      result = await db
        .update(users)
        .set({ phone, isVerified: true, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();
    } catch (dbError) {
      if (isUniqueViolation(dbError)) {
        throw conflict('This phone number is already registered to another account.');
      }
      throw dbError;
    }

    if (result.length === 0) {
      const error = new Error('Failed to update phone number.');
      error.statusCode = 500;
      throw error;
    }

    await redisClient.del(`pending:phone:${userId}`);

    logger.info(`✅ [User] Phone changed for user ${userId}`);
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[User] Non-critical Saleor profile sync error: ${err.message}`)
    );
    res.status(200).json({
      success: true,
      message: 'Phone number updated successfully.',
      settings: formatUserSettings(result[0]),
    });
  } catch (error) {
    logger.error('❌ [User] Error verifying phone change:', error);
    next(error);
  }
};

/**
 * Send phone verification OTP for checkout (existing flow, unchanged)
 * @route POST /api/user/send-phone-otp
 */
export const handleSendPhoneVerificationOtp = async (req, res, next) => {
  if (typeof req.body?.phone !== 'string') {
    return res.status(400).json({ success: false, message: 'Valid phone number is required.' });
  }
  const phone = normalizePhone(req.body.phone);
  if (!phone || !PHONE_RE.test(phone)) {
    return res.status(400).json({ success: false, message: 'Valid phone number is required.' });
  }

  try {
    const { userId } = req.user;

    // ✅ Check if user exists
    const userResult = await db
      .select({ id: users.id, phone: users.phone })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (userResult.length === 0) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    // ✅ Generate and store OTP code (binding-specific namespace)
    const code = await codeManager.storeCode(phoneBindingId(phone));

    // ✅ Send SMS (error handling inside service)
    await smsService.sendVerificationCode(phone, code);

    logger.info(`✅ [User] Sent verification OTP to phone ${phone} for user ${userId}`);

    // ✅ Always return success to prevent enumeration attacks
    res.status(200).json({ success: true, message: 'Verification code sent.' });
  } catch (error) {
    logger.error('❌ [User] Error sending phone OTP:', error);
    // Still return success to prevent enumeration
    res.status(200).json({ success: true, message: 'Verification code sent.' });
  }
};

/**
 * Verify phone OTP and add phone to user (existing flow, unchanged)
 * @route POST /api/user/verify-phone-otp
 */
export const handleVerifyPhoneOtp = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const phone = normalizePhone(req.body.phone);
    const code = toEnDigits(req.body.code).trim();

    if (!phone || !code) {
      const error = new Error('Phone and code are required.');
      error.statusCode = 400;
      throw error;
    }

    if (!PHONE_RE.test(phone)) {
      const error = new Error('Invalid phone number.');
      error.statusCode = 400;
      throw error;
    }

    // ✅ Claim the binding code without consuming it. The claim blocks
    // concurrent requests, while keeping the code lets the user retry if the
    // database update below fails.
    const bindingId = phoneBindingId(phone);
    if (!(await codeManager.claimCode(bindingId, code))) {
      const error = new Error('Invalid or expired verification code.');
      error.statusCode = 400;
      throw error;
    }

    // ✅ Update user phone in database
    let result;
    try {
      result = await db
        .update(users)
        .set({
          phone,
          isVerified: true, // Mark as verified
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning({
          id: users.id,
          email: users.email,
          phone: users.phone,
          isVerified: users.isVerified,
        });

      if (result.length === 0) {
        const error = new Error('Failed to update phone number.');
        error.statusCode = 500;
        throw error;
      }
    } catch (dbError) {
      // Release the claim but keep the code so the update can be retried.
      await codeManager.releaseCodeClaim(bindingId);
      // Drizzle wraps the pg error — the SQLSTATE code lives on dbError.cause.
      if (dbError.code === '23505' || dbError.cause?.code === '23505') {
        // unique_violation — phone already exists for another user
        const error = new Error('This phone number is already registered to another account. Please use a different number.');
        error.statusCode = 409;
        throw error;
      }
      throw dbError;
    }

    // Success: the database update is already committed, so a failed code
    // cleanup must not turn this into an error response.
    try {
      await codeManager.consumeCode(bindingId, code);
    } catch (cleanupError) {
      logger.warn(
        `[User] Phone verification committed but code cleanup failed for ${bindingId}: ${cleanupError.message}`
      );
    }

    const updatedUser = result[0];

    logger.info(`✅ [User] Verified and added phone ${phone} for user ${userId}`);
    syncUserProfileToSaleor(userId).catch((err) =>
      logger.warn(`[User] Non-critical Saleor profile sync error: ${err.message}`)
    );
    res.status(200).json({
      success: true,
      message: 'Phone number verified successfully.',
      user: {
        ...updatedUser,
        authMethods: {
          email: updatedUser.email ? { email: updatedUser.email, verified: updatedUser.isVerified } : undefined,
          phone: updatedUser.phone ? { number: updatedUser.phone, verified: updatedUser.isVerified } : undefined,
        },
      },
    });
  } catch (error) {
    logger.error('❌ [User] Error verifying phone OTP:', error);
    next(error);
  }
};

/**
 * Export all personal data held for the current user (GDPR-style).
 * @route GET /api/me/data-export
 */
export const exportUserData = async (req, res, next) => {
  try {
    const { userId } = req.user;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    const [userAddresses, userOrders, userWallet, userSessions, userReviews, userTickets] =
      await Promise.all([
        db.select().from(addresses).where(eq(addresses.userId, userId)),
        db
          .select({
            id: orders.id,
            orderNumber: orders.orderNumber,
            totalAmount: orders.totalAmount,
            currency: orders.currency,
            status: orders.status,
            createdAt: orders.createdAt,
          })
          .from(orders)
          .where(eq(orders.userId, userId))
          .orderBy(desc(orders.createdAt)),
        db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1),
        db
          .select({
            id: sessions.id,
            deviceInfo: sessions.deviceInfo,
            ipAddress: sessions.ipAddress,
            createdAt: sessions.createdAt,
            lastActivity: sessions.lastActivity,
          })
          .from(sessions)
          .where(eq(sessions.userId, userId)),
        db
          .select({
            id: reviews.id,
            productId: reviews.productId,
            rating: reviews.rating,
            comment: reviews.comment,
            status: reviews.status,
            createdAt: reviews.createdAt,
          })
          .from(reviews)
          .where(eq(reviews.userId, userId)),
        db
          .select({
            id: tickets.id,
            subject: tickets.subject,
            description: tickets.description,
            status: tickets.status,
            category: tickets.category,
            createdAt: tickets.createdAt,
          })
          .from(tickets)
          .where(eq(tickets.userId, userId)),
      ]);

    const walletTransactions = userWallet?.[0]
      ? await db
          .select({
            id: walletTransactions.id,
            type: walletTransactions.type,
            category: walletTransactions.category,
            amount: walletTransactions.amount,
            status: walletTransactions.status,
            description: walletTransactions.description,
            createdAt: walletTransactions.createdAt,
          })
          .from(walletTransactions)
          .where(eq(walletTransactions.walletId, userWallet[0].id))
      : [];

    res.status(200).json({
      success: true,
      data: {
        profile: formatUserSettings(user),
        addresses: userAddresses,
        orders: userOrders,
        wallet: {
          ...userWallet?.[0],
          transactions: walletTransactions,
        },
        sessions: userSessions,
        reviews: userReviews,
        tickets: userTickets,
        exportedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    logger.error('❌ [User] Error exporting user data:', error);
    next(error);
  }
};

/**
 * Delete the current user's account.
 *
 * - If the account has order history or a positive wallet balance the row is
 *   ANONYMIZED (PII stripped, deactivated, sessions revoked) so financial
 *   records stay intact — the GDPR path.
 * - Otherwise the account is HARD-deleted; FK cascades clean up sessions,
 *   addresses, wallet, tickets, reviews and orders.
 * @route DELETE /api/me/delete-account
 */
export const deleteOwnAccount = async (req, res, next) => {
  try {
    const { userId } = req.user;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    const [orderCount, wallet] = await Promise.all([
      db.select({ count: count() }).from(orders).where(eq(orders.userId, userId)),
      db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1),
    ]);

    const hasFinancialHistory =
      Number(orderCount?.[0]?.count || 0) > 0 ||
      Number(wallet?.[0]?.balance || 0) > 0;

    if (hasFinancialHistory) {
      // Anonymize: keep orders + wallet balance for financial integrity, strip
      // every piece of personal data and revoke all sessions.
      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({
            email: `deleted-${userId}@null.local`,
            phone: null,
            passwordHash: null,
            firstName: null,
            lastName: null,
            profileImage: null,
            metadata: {},
            isActive: false,
            isVerified: false,
            updatedAt: new Date(),
          })
          .where(eq(users.id, userId));
        await tx.delete(sessions).where(eq(sessions.userId, userId));
        await tx.delete(addresses).where(eq(addresses.userId, userId));
      });

      logger.info(`[User] Account ${userId} anonymized (had financial history)`);
      return res.status(200).json({
        success: true,
        message: 'Account deleted. Personal data has been removed; order history retained for legal/financial records.',
      });
    }

    await db.transaction(async (tx) => {
      await tx.delete(users).where(eq(users.id, userId));
    });

    logger.info(`[User] Account ${userId} hard-deleted`);
    res.status(200).json({ success: true, message: 'Account deleted.' });
  } catch (error) {
    logger.error('❌ [User] Error deleting account:', error);
    next(error);
  }
};
