// src/services/sms.service.js
import { Smsir } from 'smsir-js';
import { logger } from '../utils/logger.js';
import { OTP_DEBUG_MODE } from '../config/index.js';
import { smsConfig } from '../config/shop-settings.js';
import { RequestContextStore } from '../core/request-context.js';
import { smsCircuitBreaker } from './circuit-breaker.service.js';

// Fleet: one sms.ir client per shop (API key + sender line differ per
// seller). Cached by shop id; single-shop deployments get exactly one.
const clients = new Map();

function clientForShop() {
  const shopId = RequestContextStore.get().shopId || 'default';
  const cfg = smsConfig(shopId);
  let entry = clients.get(shopId);
  // Recreate when credentials rotated (cheap — constructor only).
  if (!entry || entry.key !== cfg.apiKey || entry.sender !== cfg.senderNumber) {
    if (!cfg.apiKey || !cfg.senderNumber) {
      logger.error(`[SMS:${shopId}] SMS_API_KEY or SMS_SENDER_NUMBER is not configured.`);
      return null;
    }
    entry = { key: cfg.apiKey, sender: cfg.senderNumber, client: new Smsir(cfg.apiKey, cfg.senderNumber) };
    clients.set(shopId, entry);
  }
  return { entry, templateId: cfg.templateId };
}

/**
 * Sends a verification code using the sms.ir VERIFY service and handles the response.
 * @param {string} phone The recipient's phone number.
 * @param {string} code The 6-digit verification code.
 * @returns {Promise<true>} Returns true on success.
 * @throws {Error} Throws an error if the SMS sending fails.
 */
export const sendVerificationCode = async (phone, code) => {
  // The VERIFY template must be created in the sms.ir panel (Send Verify
  // section) and its numeric ID set per shop. A missing/invalid ID surfaces
  // matching sms.ir status 113 "template not found".
  const exec = clientForShop();
  if (!exec) {
    throw new Error('SMS is not configured for this shop.');
  }
  const { entry, templateId: SMS_TEMPLATE_ID } = exec;
  const smsir = entry.client;
  if (!Number.isInteger(SMS_TEMPLATE_ID) || SMS_TEMPLATE_ID <= 0) {
    throw new Error('SMS_TEMPLATE_ID is not configured — create the VERIFY template in the sms.ir panel first.');
  }

  // Debug mode: log OTP to console so it can be used during development
  if (OTP_DEBUG_MODE) {
    logger.warn(`[OTP DEBUG] Code for ${phone}: ${code}`);
  }

  try {
    const codeStr = typeof code === 'string' ? code : String(code);

    // Circuit-broken + hard 15s timeout so a hung SMS provider never blocks the
    // login flow indefinitely; when the circuit is OPEN the request fails fast.
    const response = await smsCircuitBreaker.execute(async () => {
      const res = await smsir.SendVerifyCode(phone, SMS_TEMPLATE_ID, [
        { Name: 'Code', Value: codeStr },
      ]);

      if (res?.data?.status !== 1) {
        logger.error('SMS API returned a non-success status:', res?.data);
        throw new Error(res?.data?.message || 'SMS API returned an error.');
      }

      return res;
    });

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
