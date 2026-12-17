// apps/api/src/api/auth-controller/handlers/passwordless-phone.handlers.js
import jwt from "jsonwebtoken";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices, JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { otpSendCooldown, otpVerifyCooldown } from "../../../services/otp-cooldown.service.js";
import { RequestContextStore } from "../../../core/request-context.js";
import { logger } from "../../../utils/logger.js";

const ipOf = (req) => req.ip || req.socket?.remoteAddress || "unknown";
const toEnDigits = (value) => {
  if (value == null) return "";
  return String(value)
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
};
const normalizePhone = (value) => toEnDigits(value).replace(/[\s()-]+/g, "").trim();

export const handleRequestPhoneOtp = async (req, res, next) => {
  try {
    const phone = normalizePhone(req.body.phone);
    if (!phone) {
      throw new Error("Phone number is required.");
    }

    // Server-side growing cooldown (resend button: 150s base).
    const cooldown = await otpSendCooldown.checkAndRecordAttempt(phone, ipOf(req));
    if (!cooldown.allowed) {
      const error = new Error("Too many code requests. Please wait before requesting a new code.");
      error.statusCode = 429;
      error.code = "OTP_COOLDOWN";
      error.retryAfter = cooldown.retryAfterSeconds;
      throw error;
    }

    try {
      await userService.findUserByEmailOrPhone({ phone });
      const code = await injectedServices.codes.storeCode(phone);
      await injectedServices.sms.sendVerificationCode(phone, code);
    } catch (sendError) {
      await otpSendCooldown.releaseVerifiedRelogin(phone, ipOf(req), cooldown.verifiedReloginToken);
      throw sendError;
    }
    await otpSendCooldown.consumeVerifiedRelogin(phone, ipOf(req), cooldown.verifiedReloginToken);
    const retryAfterSeconds =
      cooldown.verifiedReloginToken ? await otpSendCooldown.getCooldownRemaining(phone, ipOf(req)) : cooldown.retryAfterSeconds;

    res.status(200).json({
      success: true,
      message: "Login code sent to your phone.",
      retryAfter: retryAfterSeconds,
    });
  } catch (error) {
    next(error);
  }
};

export const handleVerifyPhoneOtpAndLogin = async (req, res, next) => {
  try {
    const { email, deviceId } = req.body;
    const phone = normalizePhone(req.body.phone);
    const code = toEnDigits(req.body.code).trim();
    const identifier = email || phone;
    if (!identifier || !code || !deviceId) {
      const error = new Error("Phone/email, code, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    const remaining = await otpVerifyCooldown.getCooldownRemaining(identifier, ipOf(req));
    if (remaining > 0) {
      const error = new Error(`Too many verification attempts. Please wait ${remaining} seconds.`);
      error.statusCode = 429;
      error.code = "OTP_COOLDOWN";
      error.retryAfter = remaining;
      throw error;
    }

    const isValid = await injectedServices.codes.verifyCode(identifier, code);
    if (!isValid) {
      // Each failed attempt adds seconds to the verification cooldown so a
      // brute-force is throttled progressively — the client renders the timer.
      const cooldown = await otpVerifyCooldown.checkAndRecordAttempt(identifier, ipOf(req));
      const error = new Error("Invalid or expired login code.");
      error.statusCode = 429;
      error.code = "OTP_INVALID_CODE";
      error.retryAfter = cooldown.retryAfterSeconds;
      throw error;
    }

    // Code proven correct — clear the growing cooldowns for this identifier.
    // The SEND cooldown is reset too so a logout → immediate re-login is never
    // blocked by the leftover 150s resend cooldown from the previous session.
    await Promise.all([
      otpVerifyCooldown.resetAttemptCooldown(identifier, ipOf(req)),
      otpSendCooldown.resetAttemptCooldown(identifier, ipOf(req)),
    ]);

    // The code is now proven correct. Only at this point may an identifier
    // that is not registered yet get an account — and even then the row is
    // deferred to profile completion so abandoned verifications never
    // pollute the DB. Email and phone share the lazy flow (hub-like login:
    // no pre-registration needed).
    let user;
    try {
      user = await userService.findUserByEmailOrPhone(
        email ? { email } : { phone }
      );
    } catch (error) {
      // No account for this verified identifier: issue a completion token
      // bound to it (email or phone). The user is created in
      // handleCompleteProfile → createUserByPhoneAndComplete /
      // createUserByEmailAndComplete.
      const completeProfileToken = jwt.sign(
        email
          ? { email, action: "complete-profile", purpose: "complete-profile", shop: RequestContextStore.get().shopId || "default" }
          : { phone, action: "complete-profile", purpose: "complete-profile", shop: RequestContextStore.get().shopId || "default" },
        JWT_EMAIL_VERIFICATION_SECRET,
        { expiresIn: "1h" }
      );
      return res.status(200).json({
        success: true,
        message: email
          ? "Email verified. Please complete your profile."
          : "Phone number verified. Please complete your profile.",
        nextStep: "complete-profile",
        token: completeProfileToken,
      });
    }

    if (user.status === "inactive") {
      await userService.activateUserAccount(user.id);

      const completeProfileToken = jwt.sign(
        { userId: user.id, action: "complete-profile", purpose: "complete-profile", shop: RequestContextStore.get().shopId || "default" },
        JWT_EMAIL_VERIFICATION_SECRET,
        { expiresIn: "1h" }
      );

      return res.status(200).json({
        success: true,
        message: "Phone number verified. Please complete your profile.",
        nextStep: "complete-profile",
        token: completeProfileToken,
      });
    } else {
      const sessionInfo = getSessionInfo(req);
      const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, "otp");

      return res.status(200).json({
        success: true,
        message: "Successfully logged in.",
        nextStep: "dashboard",
        accessToken,
      });
    }
  } catch (error) {
    next(error);
  }
};
