// مسیر: packages/identity-logic/src/core/user.service.js

import { createHash, randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import User from './user.model.js';
import { hashPassword, comparePassword } from '../security/password.service.js';
import { logger } from '../utils/logger.js';

/**
 * تمام توابع این سرویس یک آبجکت injectedServices را به عنوان آخرین آرگومان دریافت می‌کنند.
 * این آبجکت شامل تمام وابستگی‌های خارجی مانند config، saleor، emailService، smsService و ... است.
 */

/** ثبت‌نام با ایمیل و رمز عبور */
export const registerWithEmailPassword = async (email, password, { saleor, config }) => {
  const existingUser = await User.findOne({ 'authMethods.email.email': email });
  if (existingUser) {
    const error = new Error('An account with this email already exists.');
    error.statusCode = 409;
    throw error;
  }
  const saleorResponse = await saleor.registerUser({ email, channel: config.CHANNEL });
  const hashedPassword = await hashPassword(password);
  const newUser = new User({
    authMethods: { email: { email, verified: false }, password: { hash: hashedPassword } },
    status: 'inactive',
    external: { saleorId: saleorResponse.user.id }
  });
  await newUser.save();
  return newUser;
};

/** ورود با ایمیل و رمز عبور */
export const loginWithEmailPassword = async (email, password) => {
  const user = await User.findOne({ 'authMethods.email.email': email });
  if (!user || !user.authMethods.password?.hash) {
    const error = new Error('Invalid credentials.');
    error.statusCode = 401;
    throw error;
  }
  const isPasswordMatch = await comparePassword(password, user.authMethods.password.hash);
  if (!isPasswordMatch) {
    const error = new Error('Invalid credentials.');
    error.statusCode = 401;
    throw error;
  }
  if (user.status !== 'active') {
    const error = new Error('Your account is not activated or has been disabled.');
    error.statusCode = 403;
    throw error;
  }
  return user;
};

/** پیدا کردن یا ایجاد کاربر با گوگل */
export const findOrCreateUserByGoogle = async ({ email, given_name, family_name, picture, sub: googleId }, { saleor, config }) => {
  let user = await User.findOne({ 'authMethods.google.googleId': googleId });
  if (user) {
    if (user.avatarUrl !== picture) {
      user.avatarUrl = picture;
      await user.save();
      await saleor.updateUserMetadata(user.external.saleorId, [{ key: 'avatar', value: picture }]);
    }
    return user;
  }
  user = await User.findOne({ 'authMethods.email.email': email });
  if (user) {
    user.authMethods.google = { email, googleId, verified: true };
    user.avatarUrl = picture;
    await user.save();
    await saleor.updateUserMetadata(user.external.saleorId, [{ key: 'avatar', value: picture }]);
    return user;
  }
  const saleorResponse = await saleor.registerUser({ email, channel: config.CHANNEL, firstName: given_name, lastName: family_name });
  const saleorId = saleorResponse.user.id;
  await saleor.updateUserMetadata(saleorId, [{ key: 'avatar', value: picture }]);
  const newUser = new User({
    authMethods: { google: { email, googleId, verified: true }, email: { email, verified: true } },
    status: 'active',
    avatarUrl: picture,
    external: { saleorId }
  });
  await newUser.save();
  return newUser;
};

/** ثبت‌نام با شماره تلفن */
export const registerWithPhone = async ({ phone, password }, { saleor, config }) => {
  const existingUser = await User.findOne({ 'authMethods.phone.number': phone });
  if (existingUser) {
    const error = new Error('An account with this phone number already exists.');
    error.statusCode = 409;
    throw error;
  }
  const virtualEmail = `${phone}@yourdomain.com`;
  const saleorResponse = await saleor.registerUser({ email: virtualEmail, channel: config.CHANNEL });
  const hashedPassword = await hashPassword(password);
  const newUser = new User({
    authMethods: { phone: { number: phone, verified: true }, password: { hash: hashedPassword } },
    status: 'active',
    external: { saleorId: saleorResponse.user.id, saleorEmail: virtualEmail }
  });
  await newUser.save();
  return newUser;
};

/** ورود با شماره تلفن و رمز عبور */
export const loginWithPhonePassword = async (phone, password) => {
  const user = await User.findOne({ 'authMethods.phone.number': phone });
  if (!user || !user.authMethods.password?.hash) {
    const error = new Error('Invalid credentials.');
    error.statusCode = 401;
    throw error;
  }
  const isPasswordMatch = await comparePassword(password, user.authMethods.password.hash);
  if (!isPasswordMatch) {
    const error = new Error('Invalid credentials.');
    error.statusCode = 401;
    throw error;
  }
  if (user.status !== 'active') {
    const error = new Error('Your account is not activated or has been disabled.');
    error.statusCode = 403;
    throw error;
  }
  return user;
};

/** فعال‌سازی حساب کاربری */
export const activateUserAccount = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found.');
  if (user.status === 'active') {
    logger.warn(`Attempted to activate an already active user: ${userId}`);
    return user;
  }
  user.status = 'active';
  if (user.authMethods.email) {
    user.authMethods.email.verified = true;
  }
  await user.save();
  logger.info(`User account ${userId} has been successfully activated.`);
  return user;
};

/** پیدا کردن کاربر با ایمیل یا تلفن */
export const findUserByEmailOrPhone = async ({ email, phone }) => {
  let user;
  if (email) {
    user = await User.findOne({ 'authMethods.email.email': email });
  } else if (phone) {
    user = await User.findOne({ 'authMethods.phone.number': phone });
  }
  if (!user) {
    const error = new Error('No account found with the provided credentials.');
    error.statusCode = 404;
    throw error;
  }
  return user;
};

/** ایجاد سشن */
export const createSession = async (userId, refreshToken, sessionInfo, deviceId, authMethod = 'unknown') => {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found for session creation.');
  const refreshTokenHash = createHash('sha256').update(refreshToken).digest('hex');
  let isNewDevice = false;
  const existingSessionIndex = deviceId ? user.sessions.findIndex(s => s.deviceId === deviceId) : -1;
  if (existingSessionIndex > -1) {
    logger.info(`Updating existing session for deviceId: ${deviceId}`);
    user.sessions[existingSessionIndex].refreshTokenHash = refreshTokenHash;
    user.sessions[existingSessionIndex].lastUsedAt = new Date();
    user.sessions[existingSessionIndex].authMethod = authMethod;
  } else {
    isNewDevice = !!deviceId;
    const newSession = {
      deviceId,
      refreshTokenHash,
      ipAddress: sessionInfo.ipAddress,
      userAgent: sessionInfo.userAgent,
      authMethod,
    };
    user.sessions.push(newSession);
  }
  await user.save();
  const savedSession = user.sessions[user.sessions.length - 1];
  return { newSession: savedSession, isNewDevice };
};

/** پیدا کردن کاربر با سشن معتبر */
export const findUserByValidSession = async (userId, sessionId) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      logger.warn(`findUserByValidSession: User with ID ${userId} not found.`);
      return null;
    }
    const session = user.sessions.id(sessionId);
    if (!session) {
      logger.warn(`findUserByValidSession: Session with ID ${sessionId} not found for user ${userId}.`);
      return null;
    }
    session.lastUsedAt = new Date();
    await user.save();
    return user;
  } catch (error) {
    logger.error(`Error in findUserByValidSession for user ${userId}, session ${sessionId}:`, error);
    return null;
  }
};

/** اختصاص دستگاه به آخرین سشن */
export const associateDeviceWithLatestSession = async (userId, deviceId) => {
  const user = await User.findById(userId);
  if (!user || user.sessions.length === 0) {
    throw new Error('No active sessions found for this user.');
  }
  const latestSession = user.sessions[user.sessions.length - 1];
  latestSession.deviceId = deviceId;
  await user.save();
  return user;
};

/** بررسی دستگاه مورد اعتماد */
export const isTrustedDevice = async (userId, deviceId) => {
  if (!userId || !deviceId) return false;
  const user = await User.findById(userId).select('sessions.deviceId');
  if (!user) return false;
  const isKnown = user.sessions.some(session => session.deviceId === deviceId);
  if (isKnown) {
    logger.info(`Device check passed for user ${userId}, deviceId: ${deviceId}`);
  } else {
    logger.warn(`Device check failed for user ${userId}. Untrusted deviceId: ${deviceId}`);
  }
  return isKnown;
};

/** پیدا کردن کاربر با شناسه */
export const findUserById = async (userId) => {
  try {
    const user = await User.findById(userId);
    if (!user) {
      logger.warn(`User with ID ${userId} not found.`);
    }
    return user;
  } catch (error) {
    logger.error(`Error finding user by ID ${userId}:`, error);
    throw error;
  }
};

/** پیدا کردن کاربر برای پروفایل */
export const findUserByIdForProfile = async (userId) => {
  return User.findById(userId).select('username email phone role status createdAt lastLogin avatarUrl');
};

/** به‌روزرسانی تنظیمات کاربر */
export const updateUserSettings = async (userId, updates) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }
  const allowedUpdates = ['email', 'phone', 'username', 'avatarUrl'];
  Object.keys(updates).forEach(key => {
    if (allowedUpdates.includes(key)) {
      user[key] = updates[key];
    }
  });
  await user.save();
  return findUserByIdForProfile(userId);
};

/** شروع فرآیند احراز هویت */
export const initiateAuthProcess = async (identifier, { email, sms, config, saleor, codes }) => {
  const isEmail = identifier.includes('@');
  const query = isEmail ? { 'authMethods.email.email': identifier } : { 'authMethods.phone.number': identifier };
  let user = await User.findOne(query);

  if (user) {
    logger.info(`Login process initiated for existing user: ${identifier}`);
    const jti = randomUUID();
    codes.storeNonce(jti);
    const loginToken = jwt.sign(
      { userId: user._id, jti, type: 'login' },
      config.JWT_MAGIC_LINK_SECRET,
      { expiresIn: '15m' }
    );
    if (isEmail) {
      await email.sendMagicLinkEmail(identifier, loginToken);
    } else {
      const code = codes.storeCode(identifier);
      await sms.sendVerificationCode(identifier, code);
    }
  } else {
    logger.info(`Signup process initiated for new user: ${identifier}`);
    const virtualEmail = isEmail ? identifier : `${identifier}@yourdomain.com`;
    const saleorResponse = await saleor.registerUser({ email: virtualEmail, channel: config.CHANNEL });
    const saleorId = saleorResponse.user.id;
    const newUser = new User({
      status: 'inactive',
      authMethods: isEmail
        ? { email: { email: identifier, verified: false } }
        : { phone: { number: identifier, verified: false } },
      external: { saleorId, ...( !isEmail && { saleorEmail: virtualEmail }) }
    });
    await newUser.save();
    const verificationToken = jwt.sign(
      { userId: newUser._id, type: 'signup' },
      config.JWT_EMAIL_VERIFICATION_SECRET,
      { expiresIn: '1h' }
    );
    if (isEmail) {
      await email.sendVerificationEmail(identifier, verificationToken);
    } else {
      const code = codes.storeCode(identifier);
      await sms.sendVerificationCode(identifier, code);
    }
  }
};

/** تکمیل پروفایل کاربر */
export const completeUserProfile = async (userId, username, { saleor }) => {
  const user = await User.findById(userId);
  if (!user || user.status !== 'active') {
    throw new Error('User not found or not activated.');
  }
  user.username = username;
  await saleor.updateUserMetadata(user.external.saleorId, [{ key: 'username', value: username }]);
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error('This username is already taken.');
      err.statusCode = 409;
      throw err;
    }
    throw error;
  }
  return user;
};

/** ارسال کد تأیید برای پرداخت */
export const sendVerificationOtpForCheckout = async (userId, newPhoneNumber, { smsService, codes }) => {
  const otherUser = await User.findOne({
    'authMethods.phone.number': newPhoneNumber,
    '_id': { $ne: userId }
  });
  if (otherUser) {
    logger.warn(`User ${userId} tried to verify phone number ${newPhoneNumber} which is already in use by user ${otherUser._id}.`);
    return;
  }
  const code = codes.storeCode(newPhoneNumber);
  await smsService.sendVerificationCode(newPhoneNumber, code);
  logger.info(`Checkout verification code sent to ${newPhoneNumber} for user ${userId}.`);
};

/** تأیید و افزودن شماره تلفن به کاربر */
export const verifyAndAddPhoneToUser = async (userId, phoneNumber, code, { saleor, codes }) => {
  if (!codes.verifyCode(phoneNumber, code)) {
    const error = new Error('Invalid or expired verification code.');
    error.statusCode = 400;
    throw error;
  }
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found.');
  user.authMethods.phone = { number: phoneNumber, verified: true };
  const virtualEmail = `${phoneNumber}@yourdomain.com`;
  user.external.saleorEmail = virtualEmail;
  await saleor.updateUserMetadata(user.external.saleorId, [{ key: 'email', value: virtualEmail }]);
  await user.save();
  return findUserByIdForProfile(userId);
};



/**
 * ✅ تابع جدید: دریافت تمام نشست‌های فعال یک کاربر
 */
export const getActiveSessionsForUser = async (userId) => {
  const user = await User.findById(userId).select('sessions').lean(); // از lean() برای دریافت آبجکت ساده استفاده می‌کنیم
  if (!user) {
    throw new Error('User not found.');
  }
  return user.sessions || [];
};

/**
 * ✅ تابع جدید: حذف (باطل کردن) یک نشست خاص برای یک کاربر
 */
export const revokeUserSession = async (userId, sessionId) => {
  const result = await User.updateOne(
    { _id: userId },
    { $pull: { sessions: { _id: sessionId } } }
  );

  if (result.modifiedCount === 0) {
    // این یعنی یا کاربر پیدا نشده یا سشنی با این آیدی وجود نداشته است
    logger.warn(`Revoke session attempt failed for userId: ${userId}, sessionId: ${sessionId}. Session not found or user mismatch.`);
    throw new Error('Session not found or could not be revoked.');
  }
  
  logger.info(`Session ${sessionId} for user ${userId} successfully revoked.`);
  return true;
};