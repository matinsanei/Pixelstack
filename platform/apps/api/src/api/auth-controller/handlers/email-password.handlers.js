// apps/api/src/api/auth-controller/handlers/email-password.handlers.js
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices, JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";
import { shopProfile } from "../../../config/shop-settings.js";

// Password auth is per-shop gated: shops without the `password` method must
// not offer it (the storefront hides the form; this is the server backstop).
function assertPasswordEnabled() {
  let methods;
  try {
    methods = shopProfile().settings.authMethods;
  } catch {
    methods = null;
  }
  const enabled = methods?.length ? methods : ["otp", "email"];
  if (!enabled.includes("password")) {
    const error = new Error("The password sign-in method is not available for this store.");
    error.statusCode = 403;
    error.code = "AUTH_METHOD_DISABLED";
    throw error;
  }
}

export const handleRegister = async (req, res, next) => {
  try {
    assertPasswordEnabled();
    const { email, password, full_name } = req.body;
    if (!email || !password) {
      const error = new Error("Email and password are required.");
      error.statusCode = 400;
      throw error;
    }

    const newUser = await userService.registerWithEmailPassword(email, password, full_name);

    try {
      const jti = randomUUID();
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
    assertPasswordEnabled();
    // `identifier` is the single field the app sends (email, phone or
    // username); `email` is kept for older clients.
    const identifier = req.body.identifier || req.body.email;
    const { password, deviceId } = req.body;
    if (!identifier || !password) {
      const err = new Error("Email, phone or username and password are required.");
      err.statusCode = 400;
      throw err;
    }

    const kind = userService.classifyPasswordIdentifier(identifier);
    const user = await userService.loginWithPassword(identifier, password);
    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(
      res,
      user,
      sessionInfo,
      deviceId,
      `password-${kind}`
    );

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};
