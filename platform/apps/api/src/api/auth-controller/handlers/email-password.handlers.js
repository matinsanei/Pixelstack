// apps/api/src/api/auth-controller/handlers/email-password.handlers.js
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices, JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";

export const handleRegister = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      const error = new Error("Email and password are required.");
      error.statusCode = 400;
      throw error;
    }

    const newUser = await userService.registerWithEmailPassword(email, password, injectedServices);

    try {
      const jti = crypto.randomUUID();
      const verificationToken = jwt.sign(
        { userId: newUser.id, jti },
        JWT_EMAIL_VERIFICATION_SECRET,
        { expiresIn: "1h" }
      );
      await injectedServices.email.sendVerificationEmail(newUser.authMethods.email.email, verificationToken);
    } catch (emailError) {
      logger.warn("[Auth] Could not send verification email (SMTP may not be configured):", emailError.message);
    }

    res.status(201).json({
      success: true,
      message: "Registration successful. Please verify your email.",
      userId: newUser.id,
    });
  } catch (error) {
    next(error);
  }
};

export const handleLogin = async (req, res, next) => {
  try {
    const { email, password, deviceId } = req.body;
    if (!email || !password) {
      const err = new Error("Email and password are required.");
      err.statusCode = 400;
      throw err;
    }

    const user = await userService.loginWithEmailPassword(email, password);
    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, "password-email");

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};
