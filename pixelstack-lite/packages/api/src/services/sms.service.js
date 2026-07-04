// Stub SMS service - smsir-js removed in lite mode
import { logger } from '../utils/logger.js';

export const sendVerificationCode = async (phone, code) => {
  logger.warn(`[SMS STUB] Would send code ${code} to ${phone} (SMS not configured in lite mode)`);
  return true;
};
