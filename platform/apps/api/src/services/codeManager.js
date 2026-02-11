import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';

// Nonces expire after 15 minutes
const cache = new NodeCache({ stdTTL: 900, checkperiod: 120 });

/**
 * Stores a verification code for a given identifier (e.g., phone number).
 * @returns {string} The generated 6-digit code.
 */
export const storeCode = (identifier) => {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  cache.set(identifier, code);
  logger.info(`Stored verification code for ${identifier}: ${code}`);
  return code;
};

/**
 * Verifies if the provided code matches the stored code.
 * @returns {boolean} True if the code is valid.
 */
export const verifyCode = (identifier, code) => {
  const storedCode = cache.get(identifier);
  if (storedCode && storedCode === code) {
    cache.del(identifier); // Use the code only once
    return true;
  }
  return false;
};

/**
 * Stores a nonce (number used once) to prevent token reuse.
 * @param {string} jti - The unique ID of the JWT.
 */
export const storeNonce = (jti) => {
  cache.set(jti, true);
  logger.info(`Stored nonce: ${jti}`);
};

/**
 * Verifies if a nonce exists and consumes it.
 * @param {string} jti - The unique ID of the JWT to verify.
 * @returns {boolean} True if the nonce was valid and has now been consumed.
 */
export const consumeNonce = (jti) => {
  if (cache.has(jti)) {
    cache.del(jti); // Consume the nonce so it cannot be used again
    logger.info(`Consumed nonce: ${jti}`);
    return true;
  }
  logger.warn(`Attempted to use an invalid or already consumed nonce: ${jti}`);
  return false;
};