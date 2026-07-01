// apps/api/src/api/auth-controller/handlers/email-password.handlers.js
import jwt from "jsonwebtoken";
import * as userService from "../../../services/auth-orchestrator.service.js";
import * as tokenService from "../../../services/token.service.js";
import { injectedServices, jwtSecrets, JWT_EMAIL_VERIFICATION_SECRET, JWT_REFRESH_SECRET } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";
import * as config from "../../../config/index.js";

export const handleRegister = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      const error = new Error("Email and password are required.");
      error.statusCode = 400;
      throw error;
    }

    const newUser = await userService.registerWithEmailPassword(email, password, injectedServices);

    // Try to send verification email, but don't block registration if SMTP is not configured
    try {
      const verificationToken = jwt.sign(
        { userId: newUser.id },
        JWT_EMAIL_VERIFICATION_SECRET,
        { expiresIn: "1h" }
      );
      await injectedServices.email.sendVerificationEmail(newUser.authMethods.email.email, verificationToken);
    } catch (emailError) {
      logger.warn("[Auth] Could not send verification email (SMTP may not be configured):", emailError.message);
    }

    res.status(201).json({
      success: true,
      message: "Registration successful. Account is active.",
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

    // --- SUPERUSER INTERCEPTION ---
    if (email === config.ADMIN_EMAIL && password === config.ADMIN_PASSWORD) {
      logger.info("[Auth] Superuser/Admin login successful bypass.");

      const tokenPayload = { userId: "superuser", roles: ["admin", "customer"] };
      const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

      // Create a mock session ID for token pairs so we don't have to hit DB
      const mockSessionId = "super-admin-session-" + Date.now();
      const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, mockSessionId, jwtSecrets);

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        domain: ".pixelstack.cloud",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      // Set accessToken as httpOnly cookie for cross-app auth
      res.cookie("accessToken", accessToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        domain: ".pixelstack.cloud",
        path: "/",
        maxAge: 15 * 60 * 1000, // 15 minutes
      });

      return res.status(200).json({ success: true, accessToken, isSuperuser: true });
    }
    // --- END SUPERUSER INTERCEPTION ---

    const user = await userService.loginWithEmailPassword(email, password);
    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, "password-email");

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};