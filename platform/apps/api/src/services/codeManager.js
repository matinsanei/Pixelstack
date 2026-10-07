// src/services/codeManager.js
import redisClient from '../config/redis.js';
import { randomInt } from 'crypto';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';

/**
 * Phase-1 multi-tenancy: OTP codes are namespaced per shop.
 * A code issued on shop A NEVER verifies on shop B — previously the key was
 * global (`code:<identifier>`), so a shop-A code + a global user lookup
 * produced cross-shop logins.
 *
 * @param {string} identifier phone or email (already normalized by caller)
 * @param {string} [scope] explicit scope (e.g. 'hub'); defaults to the
 *   request shop from AsyncLocalStorage.
 * @returns {Promise<string>} کد ۶ رقمی تولید شده.
 */
export const storeCode = async (identifier, scope) => {
  const code = randomInt(100000, 999999).toString();
  const ns = scope || RequestContextStore.get().shopId || 'default';
  await redisClient.set(`code:${ns}:${identifier}`, code, 'EX', 900); // ۱۵ دقیقه انقضا
  logger.info(`Stored verification code for ${identifier} (scope=${ns})`);
  return code;
};

/**
 * تأیید می‌کند که آیا کد ارائه‌شده با کد ذخیره‌شده مطابقت دارد یا خیر.
 * Same shop scope rule as storeCode — scope MUST match what storeCode used.
 * @returns {Promise<boolean>} اگر کد معتبر باشد، true.
 */
export const verifyCode = async (identifier, code, scope) => {
  const ns = scope || RequestContextStore.get().shopId || 'default';
  const storedCode = await redisClient.get(`code:${ns}:${identifier}`);
  if (storedCode && storedCode === code) {
    await redisClient.del(`code:${ns}:${identifier}`); // یک‌بار مصرف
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