// apps/api/src/api/auth-controller/handlers/phone.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { otpSendCooldown } from "../../../services/otp-cooldown.service.js";
import { logger } from "../../../utils/logger.js";

// Normalize Persian/Arabic-Indic digits to ASCII so the stored/compared phone
// is always in the expected form regardless of the client's keyboard/locale.
const toEnDigits = (value) => {
  if (value == null) return '';
  return String(value)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
};
const normalizePhone = (value) => toEnDigits(value).replace(/[\s()-]+/g, '').trim();

export const handleSendPhoneCode = async (req, res, next) => {
  try {
    const phone = normalizePhone(req.body.phone);
    if (!phone) throw new Error("Phone number is required.");

    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    // Server-side growing cooldown (resend button: 150s base).
    const cooldown = await otpSendCooldown.checkAndRecordAttempt(phone, clientIp);
    if (!cooldown.allowed) {
      const error = new Error("Too many code requests. Please wait before requesting a new code.");
      error.statusCode = 429;
      error.code = "OTP_COOLDOWN";
      error.retryAfter = cooldown.retryAfterSeconds;
      throw error;
    }

    try {
      const code = await injectedServices.codes.storeCode(phone);
      await injectedServices.sms.sendVerificationCode(phone, code);
    } catch (sendError) {
      await otpSendCooldown.releaseVerifiedRelogin(phone, clientIp, cooldown.verifiedReloginToken);
      throw sendError;
    }
    await otpSendCooldown.consumeVerifiedRelogin(phone, clientIp, cooldown.verifiedReloginToken);
    const retryAfterSeconds =
      cooldown.verifiedReloginToken ? await otpSendCooldown.getCooldownRemaining(phone, clientIp) : cooldown.retryAfterSeconds;

    res.status(200).json({
      success: true,
      message: "Verification code sent.",
      retryAfter: retryAfterSeconds,
    });
  } catch (error) {
    next(error);
  }
};

export const handleRegisterWithPhone = async (req, res, next) => {
  try {
    const { password, deviceId } = req.body;
    const code = toEnDigits(req.body.code).trim();
    const phone = normalizePhone(req.body.phone);
    if (!phone || !code || !password || !deviceId) {
      const error = new Error("Phone, code, password, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    const isValid = await injectedServices.codes.verifyCode(phone, code); // await added
    if (!isValid) {
      const error = new Error("Invalid or expired verification code.");
      error.statusCode = 400;
      throw error;
    }

    const newUser = await userService.registerWithPhone({ phone, password }, injectedServices);
    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(res, newUser, sessionInfo, deviceId, "password-phone");

    res.status(201).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};

export const handleLoginWithPhone = async (req, res, next) => {
  try {
    const { password, deviceId } = req.body;
    const phone = normalizePhone(req.body.phone);
    if (!phone || !password || !deviceId) {
      const error = new Error("Phone, password, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await userService.loginWithPhonePassword(phone, password);
    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, "password-phone");

    res.status(200).json({
      success: true,
      message: "Successfully logged in.",
      accessToken,
    });
  } catch (error) {
    next(error);
  }
};
