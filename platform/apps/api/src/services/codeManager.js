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
 * @returns {Promise<string>} the generated 6-digit code.
 */
export const storeCode = async (identifier, scope) => {
  const code = randomInt(100000, 999999).toString();
  const ns = scope || RequestContextStore.get().shopId || 'default';
  await redisClient.set(`code:${ns}:${identifier}`, code, { EX: 900 }); // 15-minute expiry
  logger.info(`Stored verification code for ${identifier} (scope=${ns})`);
  return code;
};

/**
* Verifies whether the provided code matches the stored one.
 * Same shop scope rule as storeCode — scope MUST match what storeCode used.
 * @returns {Promise<boolean>} true when the code is valid.
 */
export const verifyCode = async (identifier, code, scope) => {
  const ns = scope || RequestContextStore.get().shopId || 'default';
  const storedCode = await redisClient.get(`code:${ns}:${identifier}`);
  if (storedCode && storedCode === code) {
    await redisClient.del(`code:${ns}:${identifier}`); // One-time use
    return true;
  }
  return false;
};

/**
 * Stores a nonce to prevent token replay.
 * @param {string} jti - unique JWT ID.
 */
export const storeNonce = async (jti) => {
  await redisClient.set(`nonce:${jti}`, '1', { EX: 900 });
  logger.info(`Stored nonce: ${jti}`);
};

/**
 * Verifies and consumes a nonce.
 * @param {string} jti - unique JWT ID to verify.
 * @returns {Promise<boolean>} true if the nonce was valid and is now consumed.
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
