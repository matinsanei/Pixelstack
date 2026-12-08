// apps/api/src/api/auth-controller/handlers/email-verification.handlers.js
import jwt from "jsonwebtoken";
import { paymentUrls } from '../../../config/shop-settings.js';
import * as userService from "../../../services/auth-orchestrator.service.js";
import { JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { redisClient } from "../../../services/cache.service.js";
import { logger } from "../../../utils/logger.js";

const LEGACY_FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3001';
// Fleet: per-shop storefront base for redirects.
const frontendUrl = () => paymentUrls().frontendUrl || LEGACY_FRONTEND_URL;
const USED_TOKEN_KEY = 'email-verify:used:';
const USED_TOKEN_TTL = 3600;

/**
 * POST /api/auth/verify-email — token in body, one-time-use
 * The email link points to the frontend, which extracts the token
 * and POSTs it here.
 */
export const handleVerifyEmail = async (req, res, next) => {
  logger.info("--- Verification process started ---");
  try {
    const { token } = req.body;
    if (!token) {
      const err = new Error("Verification token is required.");
      err.statusCode = 400;
      return next(err);
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET);
    } catch (jwtErr) {
      const err = new Error("Invalid or expired verification link.");
      err.statusCode = 400;
      return next(err);
    }

    // One-time-use: reject if token was already used
    const jti = decoded.jti;
    if (jti) {
      const alreadyUsed = await redisClient.get(`${USED_TOKEN_KEY}${jti}`);
      if (alreadyUsed) {
        const err = new Error("This verification link has already been used.");
        err.statusCode = 400;
        return next(err);
      }
    }

    // Check if user is already verified
    const user = await userService.findUserById(decoded.userId);
    if (user?.isVerified) {
      if (jti) await redisClient.set(`${USED_TOKEN_KEY}${jti}`, '1', 'EX', USED_TOKEN_TTL);
      return res.status(200).json({
        success: true,
        message: "Email is already verified. You can sign in.",
      });
    }

    await userService.activateUserAccount(decoded.userId);

    // Mark token as used (one-time-use)
    if (jti) await redisClient.set(`${USED_TOKEN_KEY}${jti}`, '1', 'EX', USED_TOKEN_TTL);

    logger.info(`[Auth] Email verified for user ${decoded.userId}`);

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You can now sign in.",
    });
  } catch (error) {
    logger.error("--- ERROR caught during verification process ---", error);
    const err = new Error("Invalid or expired verification link.");
    err.statusCode = 400;
    return next(err);
  }
};