// src/services/sms.service.js
import { Smsir } from 'smsir-js';
import { logger } from '../utils/logger.js';
import { SMS_API_KEY, SMS_SENDER_NUMBER, OTP_DEBUG_MODE } from '../config/index.js';

if (!SMS_API_KEY || !SMS_SENDER_NUMBER) {
  logger.error('SMS_API_KEY or SMS_SENDER_NUMBER is not defined in your .env file.');
}

const smsir = new Smsir(SMS_API_KEY, SMS_SENDER_NUMBER);

/**
 * Sends a verification code using the sms.ir service and handles the response.
 * @param {string} phone The recipient's phone number.
 * @param {string} code The 6-digit verification code.
 * @returns {Promise<true>} Returns true on success.
 * @throws {Error} Throws an error if the SMS sending fails.
 */
export const sendVerificationCode = async (phone, code) => {
  const TEMPLATE_ID = 123456;

  // Debug mode: log OTP to console so it can be used during development
  if (OTP_DEBUG_MODE) {
    logger.warn(`[OTP DEBUG] Code for ${phone}: ${code}`);
  }

  try {
    const codeStr = typeof code === 'string' ? code : String(code);

    const response = await smsir.SendVerifyCode(phone, TEMPLATE_ID, [
      { Name: 'Code', Value: codeStr },
    ]);

    if (response?.data?.status !== 1) {
      logger.error('SMS API returned a non-success status:', response?.data);
      throw new Error(response?.data?.message || 'SMS API returned an error.');
    }

    logger.info(`Verification code successfully sent to ${phone}`);
    return true;
  } catch (error) {
    logger.error('SMS send process failed:', {
      message: error.message,
      ...(error.response?.data && { details: error.response.data }),
    });
    throw new Error('Failed to send verification code.');
  }
};