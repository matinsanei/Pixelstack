// apps/api/src/api/auth-controller/handlers/email-verification.handlers.js
import jwt from "jsonwebtoken";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { logger } from "../../../utils/logger.js";

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3001';

// In-memory one-time-use token tracker (survives across requests, resets on restart)
// In production, use Redis: `SET used:{jti} 1 EX 3600`
const usedTokens = new Set();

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
    if (jti && usedTokens.has(jti)) {
      const err = new Error("This verification link has already been used.");
      err.statusCode = 400;
      return next(err);
    }

    // Check if user is already verified
    const user = await userService.findUserById(decoded.userId);
    if (user?.isVerified) {
      // Mark as used anyway, then return success
      if (jti) usedTokens.add(jti);
      return res.status(200).json({
        success: true,
        message: "Email is already verified. You can sign in.",
      });
    }

    await userService.activateUserAccount(decoded.userId);

    // Mark token as used (one-time-use)
    if (jti) usedTokens.add(jti);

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