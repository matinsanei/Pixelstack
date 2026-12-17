// apps/api/src/api/auth-controller/handlers/auth-init.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices } from "../config.js";
import { otpSendCooldown } from "../../../services/otp-cooldown.service.js";
import { logger } from "../../../utils/logger.js";
import { normalizeIdentifier } from "../../../utils/phone-normalize.js";

const ipOf = (req) => req.ip || req.socket?.remoteAddress || "unknown";

export const handleAuthenticationInitiation = async (req, res, next) => {
  try {
    // Canonical form before the cooldown, the stored code and the send: the
    // verification step reads the same key, so "0912 345-6789" and
    // "09123456789" must not be two different OTP keys.
    const identifier = normalizeIdentifier(req.body.identifier);
    if (!identifier) {
      const error = new Error("Email or phone number is required.");
      error.statusCode = 400;
      throw error;
    }

    // Server-side growing cooldown — every request consumes the same
    // identifier + IP buckets, so rotating accounts cannot bypass it.
    const cooldown = await otpSendCooldown.checkAndRecordAttempt(
      identifier,
      ipOf(req)
    );
    if (!cooldown.allowed) {
      const error = new Error("Too many code requests. Please wait before requesting a new code.");
      error.statusCode = 429;
      error.code = "OTP_COOLDOWN";
      error.retryAfter = cooldown.retryAfterSeconds;
      throw error;
    }

    try {
      await userService.initiateAuthProcess(identifier, injectedServices);
    } catch (sendError) {
      await otpSendCooldown.releaseVerifiedRelogin(identifier, ipOf(req), cooldown.verifiedReloginToken);
      throw sendError;
    }
    await otpSendCooldown.consumeVerifiedRelogin(identifier, ipOf(req), cooldown.verifiedReloginToken);
    const retryAfterSeconds =
      cooldown.verifiedReloginToken ? await otpSendCooldown.getCooldownRemaining(identifier, ipOf(req)) : cooldown.retryAfterSeconds;

    res.status(200).json({
      success: true,
      message: "Authentication process initiated. Please check your email or SMS.",
      retryAfter: retryAfterSeconds,
    });
  } catch (error) {
    logger.warn(`[Auth] Initiate failed: ${error.message}`);
    next(error);
  }
};
