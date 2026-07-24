// src/services/codeManager.js
import redisClient from '../config/redis.js';
import { randomInt } from 'crypto';
import { logger } from '../utils/logger.js';

/**
 * ذخیره یک کد تأیید برای یک شناسه (مثلاً شماره تلفن) در Redis.
 * @returns {Promise<string>} کد ۶ رقمی تولید شده.
 */
export const storeCode = async (identifier) => {
  const code = randomInt(100000, 999999).toString();
  await redisClient.set(`code:${identifier}`, code, 'EX', 900); // ۱۵ دقیقه انقضا
  logger.info(`Stored verification code for ${identifier}`);
  return code;
};

/**
 * تأیید می‌کند که آیا کد ارائه‌شده با کد ذخیره‌شده مطابقت دارد یا خیر.
 * @returns {Promise<boolean>} اگر کد معتبر باشد، true.
 */
export const verifyCode = async (identifier, code) => {
  const storedCode = await redisClient.get(`code:${identifier}`);
  if (storedCode && storedCode === code) {
    await redisClient.del(`code:${identifier}`); // یک‌بار مصرف
    return true;
  }
  return false;
};

/**
 * ذخیره یک nonce برای جلوگیری از استفاده مجدد از توکن.
 * @param {string} jti - شناسه یکتای JWT.
 */
export const storeNonce = async (jti) => {
  await redisClient.set(`nonce:${jti}`, '1', 'EX', 900);
  logger.info(`Stored nonce: ${jti}`);
};

/**
 * تأیید و مصرف یک nonce.
 * @param {string} jti - شناسه یکتای JWT برای تأیید.
 * @returns {Promise<boolean>} اگر nonce معتبر بود و حالا مصرف شده است، true.
 */
export const consumeNonce = async (jti) => {
  const exists = await redisClient.del(`nonce:${jti}`);
  if (exists) {
    logger.info(`Consumed nonce: ${jti}`);
    return true;
  }
  logger.warn(`Attempted to use an invalid or already consumed nonce: ${jti}`);
  return false;
};