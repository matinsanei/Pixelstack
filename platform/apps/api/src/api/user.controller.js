// ✅ REFACTORED TO USE DRIZZLE ORM - PostgreSQL with UUID support
import { db } from '../config/drizzle.js';
import { users } from '../db/schema.js';
import { eq } from 'drizzle-orm';
import { logger } from '../utils/logger.js';
import * as smsService from '../services/sms.service.js';
import * as codeManager from '../services/codeManager.js';

// Convert Persian/Arabic-Indic digits to ASCII so the stored/compared phone is
// always in the expected form regardless of the client's keyboard/locale.
const toEnDigits = (value) => {
  if (value == null) return '';
  return String(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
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

    const user = userResult[0];

    // ✅ Format response (extract settings from metadata JSONB)
    const userSettings = {
      id: user.id,
      email: user.email,
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      profileImage: user.profileImage,
      avatarUrl: user.profileImage, // alias consumed by the storefront Profile
      role: user.role,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      lastLogin: user.lastLogin,
      // ✅ Extract preferences from metadata JSONB
      preferences: user.metadata?.preferences || {},
      notifications: user.metadata?.notifications || {},
      language: user.metadata?.language || 'fa',
      theme: user.metadata?.theme || 'light',
    };

    logger.info(`✅ [User] Retrieved settings for user ${userId}`);
    res.status(200).json({ success: true, settings: userSettings });
  } catch (error) {
    logger.error('❌ [User] Error fetching user settings:', error);
    next(error);
  }
};

/**
 * Update user settings/profile
 * @route PUT /api/user/settings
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

    // ✅ Get current user to merge metadata
    const currentUser = await db
      .select({ metadata: users.metadata })
      .from(users)
      .where(eq(users.id, userId))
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

    const result = await db
      .update(users)
      .set(updatePayload)
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        email: users.email,
        phone: users.phone,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImage: users.profileImage,
        metadata: users.metadata,
        updatedAt: users.updatedAt,
      });

    if (result.length === 0) {
      const error = new Error('Failed to update user settings.');
      error.statusCode = 500;
      throw error;
    }

    const updatedUser = result[0];

    // ✅ Format response
    const formattedSettings = {
      id: updatedUser.id,
      email: updatedUser.email,
      phone: updatedUser.phone,
      firstName: updatedUser.firstName,
      lastName: updatedUser.lastName,
      profileImage: updatedUser.profileImage,
      avatarUrl: updatedUser.profileImage, // alias consumed by the storefront Profile
      preferences: updatedUser.metadata?.preferences || {},
      notifications: updatedUser.metadata?.notifications || {},
      language: updatedUser.metadata?.language || 'fa',
      theme: updatedUser.metadata?.theme || 'light',
      updatedAt: updatedUser.updatedAt,
    };

    logger.info(`✅ [User] Updated settings for user ${userId}`);
    res.status(200).json({ success: true, settings: formattedSettings });
  } catch (error) {
    logger.error('❌ [User] Error updating user settings:', error);
    next(error);
  }
};

/**
 * Send phone verification OTP for checkout
 * @route POST /api/user/send-phone-otp
 */
export const handleSendPhoneVerificationOtp = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const phone = toEnDigits(req.body.phone);

    if (!phone) {
      const error = new Error('Phone number is required.');
      error.statusCode = 400;
      throw error;
    }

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

    // ✅ Generate and store OTP code
    const code = await codeManager.storeCode(phone);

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
 * Verify phone OTP and add phone to user
 * @route POST /api/user/verify-phone-otp
 */
export const handleVerifyPhoneOtp = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const phone = toEnDigits(req.body.phone);
    const code = req.body.code;

    if (!phone || !code) {
      const error = new Error('Phone and code are required.');
      error.statusCode = 400;
      throw error;
    }

    // ✅ Verify OTP code
    if (!codeManager.verifyCode(phone, code)) {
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
    } catch (dbError) {
      // Drizzle wraps the pg error — the SQLSTATE code lives on dbError.cause.
      if (dbError.code === '23505' || dbError.cause?.code === '23505') {
        // unique_violation — phone already exists for another user
        const error = new Error('This phone number is already registered to another account. Please use a different number.');
        error.statusCode = 409;
        throw error;
      }
      throw dbError;
    }

    if (result.length === 0) {
      const error = new Error('Failed to update phone number.');
      error.statusCode = 500;
      throw error;
    }

    const updatedUser = result[0];

    logger.info(`✅ [User] Verified and added phone ${phone} for user ${userId}`);
    res.status(200).json({
      success: true,
      message: 'Phone number verified successfully.',
      user: updatedUser,
    });
  } catch (error) {
    logger.error('❌ [User] Error verifying phone OTP:', error);
    next(error);
  }
};