// Auth controller (file: apps/api/src/api/auth.controller.js)

import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import * as userService from '../services/auth-orchestrator.service.js';
import * as tokenService from '../services/token.service.js';
import * as emailService from "../services/email.service.js";
import * as smsService from "../services/sms.service.js";
import {
  storeCode,
  verifyCode,
  storeNonce,
  consumeNonce,
} from "../services/codeManager.js";
import {
  JWT_ACCESS_SECRET,
  JWT_EMAIL_VERIFICATION_SECRET,
  JWT_MAGIC_LINK_SECRET,
  JWT_REFRESH_SECRET,
} from "../config/index.js";
import { logger } from "../utils/logger.js";
import {
  getGoogleAuthUrl,
  getGoogleUserInfo,
} from "../services/oauth.service.js";
import * as config from "../config/index.js";
import * as saleorService from "../services/saleor.client.js";
import * as codeManager from "../services/codeManager.js";

// --- Secrets Configuration ---
const jwtSecrets = {
  access: JWT_ACCESS_SECRET,
  refresh: JWT_REFRESH_SECRET
};

// --- Injected Services Object ---
const injectedServices = {
  config,
  saleor: saleorService,
  email: emailService,
  sms: smsService,
  codes: codeManager,
};

// --- Email & Password Handlers ---
export const handleRegister = async (req, res, next) => {
  try {
    const { email, password, username, full_name } = req.body;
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
        secure: false, // Make sure to change to true on HTTPS
        sameSite: "lax",
        domain: ".pixelstack.cloud",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return res.status(200).json({ success: true, accessToken, isSuperuser: true });
    }
    // --- END SUPERUSER INTERCEPTION ---

    const user = await userService.loginWithEmailPassword(email, password);

    const tokenPayload = { userId: user.id, roles: user.roles };
    const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

    const sessionInfo = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const { newSession, isNewDevice } = await userService.createSession(
      user.id,
      tempRefreshToken,
      sessionInfo,
      deviceId || null,
      "password-email"
    );
    const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, newSession.id, jwtSecrets);

    if (isNewDevice && deviceId) {
      logger.warn(`New device detected for user ${user.id}. Device ID: ${deviceId}`);
    }

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: false, // Must be false for HTTP (change to true only with HTTPS)
      sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
      domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};

// --- Google OAuth Handlers ---
export const handleGoogleAuthRedirect = (req, res) => {
  const url = getGoogleAuthUrl();
  logger.info(`Redirecting to Google Auth URL: ${url}`);
  res.redirect(url);
};

export const handleGoogleCallback = async (req, res, next) => {
  logger.info("Received Google callback.");
  try {
    const code = req.query.code;
    if (!code) {
      logger.error("Google callback: Authorization code is missing.");
      return res.redirect("http://localhost:4029/auth?error=google-failed-no-code");
    }

    logger.info(`Google callback: Code received: ${code.substring(0, 10)}...`);
    const googleUserInfo = await getGoogleUserInfo(code);
    logger.info("Google callback: User info from Google received.");

    const user = await userService.findOrCreateUserByGoogle(googleUserInfo, injectedServices);
    logger.info(`Google callback: User found/created: ${user.id}`);

    const tokenPayload = { userId: user.id, roles: user.roles };
    const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

    const sessionInfo = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const { newSession } = await userService.createSession(
      user.id,
      tempRefreshToken,
      sessionInfo,
      null,
      "google"
    );
    logger.info(`Google callback: Session created with ID: ${newSession.id}`);

    const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, newSession.id, jwtSecrets);
    logger.info("Google callback: Token pair issued.");

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: false, // Must be false for HTTP (change to true only with HTTPS)
      sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
      domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
    logger.info("Google callback: Refresh Token cookie set.");

    const frontendRedirectUrl = `http://localhost:4029/auth/callback?token=${accessToken}`;
    logger.info(`Google callback: Redirecting to frontend URL: ${frontendRedirectUrl}`);
    res.redirect(frontendRedirectUrl);
  } catch (error) {
    logger.error("Error during Google callback:", error);
    res.redirect("http://localhost:4029/auth?error=google-failed");
  }
};

// --- Refresh Token Handler ---
export const handleRefreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ success: false, message: "No refresh token provided." });
    }

    const payload = tokenService.verifyToken(refreshToken, true, jwtSecrets);
    if (!payload || !payload.userId || !payload.sid) {
      return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
    }

    const user = await userService.findUserByValidSession(payload.userId, payload.sid);

    if (!user) {
      return res.status(401).json({ success: false, message: "Session is not valid or has been revoked." });
    }

    const { accessToken, refreshToken: newRefreshToken } = tokenService.issueTokenPair(
      { userId: user.id, roles: user.roles },
      payload.sid,
      jwtSecrets
    );

    res.cookie("refreshToken", newRefreshToken, {
      httpOnly: true,
      secure: false, // Must be false for HTTP (change to true only with HTTPS)
      sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
      domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    logger.error("Error in handleRefreshToken:", error);
    return res.status(401).json({ success: false, message: "Invalid or expired refresh token." });
  }
};

// --- Phone Handlers ---
export const handleSendPhoneCode = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) throw new Error("Phone number is required.");

    const code = injectedServices.codes.storeCode(phone);
    await injectedServices.sms.sendVerificationCode(phone, code);

    res.status(200).json({ success: true, message: "Verification code sent." });
  } catch (error) {
    next(error);
  }
};

export const handleRegisterWithPhone = async (req, res, next) => {
  try {
    const { phone, code, password, deviceId } = req.body;
    if (!phone || !code || !password || !deviceId) {
      const error = new Error("Phone, code, password, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    if (!injectedServices.codes.verifyCode(phone, code)) {
      const error = new Error("Invalid or expired verification code.");
      error.statusCode = 400;
      throw error;
    }

    const newUser = await userService.registerWithPhone({ phone, password }, injectedServices);

    const tokenPayload = { userId: newUser.id, roles: newUser.roles };
    const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

    const sessionInfo = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const { newSession, isNewDevice } = await userService.createSession(
      newUser.id,
      tempRefreshToken,
      sessionInfo,
      deviceId,
      "password-phone"
    );
    const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, newSession.id, jwtSecrets);

    if (isNewDevice) {
      logger.warn(`New device detected for user ${newUser.id}. Device ID: ${deviceId}`);
    }

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: false, // Must be false for HTTP (change to true only with HTTPS)
      sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
      domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(201).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};

export const handleLoginWithPhone = async (req, res, next) => {
  try {
    const { phone, password, deviceId } = req.body;
    if (!phone || !password || !deviceId) {
      const error = new Error("Phone, password, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await userService.loginWithPhonePassword(phone, password);

    const tokenPayload = { userId: user.id, roles: user.roles };
    const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

    const sessionInfo = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const { newSession, isNewDevice } = await userService.createSession(
      user.id,
      tempRefreshToken,
      sessionInfo,
      deviceId,
      "password-phone"
    );
    const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, newSession.id, jwtSecrets);

    if (isNewDevice) {
      logger.warn(`New device detected for user ${user.id}. Device ID: ${deviceId}`);
    }

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: false, // Must be false for HTTP (change to true only with HTTPS)
      sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
      domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({
      success: true,
      message: "Successfully logged in.",
      accessToken,
    });
  } catch (error) {
    next(error);
  }
};

// --- Email Verification Handler ---
export const handleVerifyEmail = async (req, res, next) => {
  logger.info("--- Verification process started ---");
  try {
    const { token } = req.query;
    if (!token) {
      logger.error("Verification failed: Token is missing from query.");
      const err = new Error("Verification token is missing.");
      err.statusCode = 400;
      return next(err);
    }

    const decoded = jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET);
    await userService.activateUserAccount(decoded.userId);

    const successPageHtml = `
      <!DOCTYPE html>
      <html lang="en" dir="ltr">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Your email has been successfully verified</title>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap" rel="stylesheet">
          <style>
            body { display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background-color: #E3F2FD; font-family: 'Inter', system-ui, sans-serif; }
            .card { background-color: #FFFFFF; padding: 2.5rem; border-radius: 1rem; box-shadow: 0 8px 30px rgba(0,0,0,0.12); text-align: center; max-width: 400px; width: 90%; animation: fadeIn 0.5s ease-out; }
            @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
            .icon { color: #28a745; font-size: 5rem; line-height: 1; }
            h1 { font-size: 1.75rem; color: #155724; margin-bottom: 1rem; margin-top: 1rem; }
            p { font-size: 1rem; color: #546E7A; line-height: 1.6; margin-bottom: 2rem; }
            .button { display: inline-block; background-color: #007bff; color: #FFFFFF; padding: 0.8rem 2rem; border-radius: 0.5rem; text-decoration: none; font-weight: 700; transition: background-color 0.3s, transform 0.2s; }
            .button:hover { background-color: #0056b3; transform: translateY(-2px); }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">✓</div>
            <h1>Verified!</h1>
            <p>Your account has been successfully activated. You can now sign in.</p>
            <a class="button" href="http://localhost:3001/login">Sign in to your account</a>
          </div>
        </body>
      </html>
    `;

    return res.status(200).send(successPageHtml);
  } catch (error) {
    logger.error("--- ERROR caught during verification process ---", error);
    const err = new Error("Invalid or expired verification link.");
    err.statusCode = 400;
    return next(err);
  }
};

// --- Magic Link Handlers ---
export const handleMagicLinkRequest = async (req, res, next) => {
  try {
    const { email, deviceId } = req.body;
    if (!email || !deviceId) {
      const error = new Error("Email and deviceId are required for a magic link request.");
      error.statusCode = 400;
      throw error;
    }

    const user = await userService.findUserByEmailOrPhone({ email });

    const isTrusted = await userService.isTrustedDevice(user.id, deviceId);
    if (!isTrusted) {
      const error = new Error("Magic links can only be requested from a trusted device.");
      error.statusCode = 403;
      throw error;
    }

    const jti = randomUUID();
    const magicToken = jwt.sign(
      { userId: user.id, jti },
      JWT_MAGIC_LINK_SECRET,
      { expiresIn: "15m" }
    );
    injectedServices.codes.storeNonce(jti);

    await injectedServices.email.sendMagicLinkEmail(email, magicToken);

    res.status(200).json({ success: true, message: "Magic link sent. Please check your inbox." });
  } catch (error) {
    next(error);
  }
};

export const handleMagicLinkVerify = async (req, res, next) => {
  try {
    const { token } = req.query;
    if (!token) throw new Error("Magic token is missing.");

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_MAGIC_LINK_SECRET, { ignoreExpiration: true }) ||
        jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET);
    } catch (err) {
      throw new Error("Invalid or expired magic link.");
    }

    if (decoded.type === "login" && !injectedServices.codes.consumeNonce(decoded.jti)) {
      throw new Error("Invalid or already used magic link.");
    }

    if (decoded.type === "signup") {
      const user = await userService.activateUserAccount(decoded.userId);

      const completeProfileToken = jwt.sign(
        { userId: user.id, action: "complete-profile" },
        JWT_REFRESH_SECRET,
        { expiresIn: "1h" }
      );

      return res.redirect(`http://localhost:4029/complete-profile?token=${completeProfileToken}`);
    } else {
      const user = await userService.findUserById(decoded.userId);
      if (!user || user.status !== "active") {
        throw new Error("User not found or account not active.");
      }

      const tokenPayload = { userId: user.id, roles: user.roles };
      const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

      const sessionInfo = {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      };

      const { newSession } = await userService.createSession(
        user.id,
        tempRefreshToken,
        sessionInfo,
        null,
        "magic-link"
      );
      const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, newSession.id, jwtSecrets);

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: false, // Must be false for HTTP (change to true only with HTTPS)
        sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
        domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      return res.redirect(`http://localhost:4029/auth/callback?token=${accessToken}`);
    }
  } catch (error) {
    const err = new Error("Invalid or expired magic link.");
    err.statusCode = 400;
    next(err);
  }
};

// --- Passwordless Login via Phone OTP ---
export const handleRequestPhoneOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      throw new Error("Phone number is required.");
    }

    await userService.findUserByEmailOrPhone({ phone });
    const code = injectedServices.codes.storeCode(phone);
    await injectedServices.sms.sendVerificationCode(phone, code);

    res.status(200).json({ success: true, message: "Login code sent to your phone." });
  } catch (error) {
    next(error);
  }
};

export const handleVerifyPhoneOtpAndLogin = async (req, res, next) => {
  try {
    const { phone, code, deviceId } = req.body;
    if (!phone || !code || !deviceId) {
      const error = new Error("Phone, code, and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    if (!injectedServices.codes.verifyCode(phone, code)) {
      const error = new Error("Invalid or expired login code.");
      error.statusCode = 400;
      throw error;
    }

    const user = await userService.findUserByEmailOrPhone({ phone });

    if (user.status === "inactive") {
      await userService.activateUserAccount(user.id);

      const completeProfileToken = jwt.sign(
        { userId: user.id, action: "complete-profile" },
        JWT_REFRESH_SECRET,
        { expiresIn: "1h" }
      );

      return res.status(200).json({
        success: true,
        message: "Phone number verified. Please complete your profile.",
        nextStep: "complete-profile",
        token: completeProfileToken,
      });
    } else {
      const tokenPayload = { userId: user.id, roles: user.roles };
      const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

      const sessionInfo = {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
      };

      const { newSession, isNewDevice } = await userService.createSession(
        user.id,
        tempRefreshToken,
        sessionInfo,
        deviceId,
        "otp"
      );
      const { accessToken, refreshToken } = tokenService.issueTokenPair(tokenPayload, newSession.id, jwtSecrets);

      if (isNewDevice) {
        logger.warn(`New device detected for user ${user.id}. Device ID: ${deviceId}`);
      }

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: false, // Must be false for HTTP (change to true only with HTTPS)
        sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
        domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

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

export const handleCompleteProfile = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { username } = req.body;
    const deviceId = req.headers["x-device-id"];

    if (!username || !deviceId) {
      const error = new Error("Username and deviceId are required.");
      error.statusCode = 400;
      throw error;
    }

    const user = await userService.completeUserProfile(userId, username, injectedServices);

    const tokenPayload = { userId: user.id, roles: user.roles };
    const tempRefreshToken = jwt.sign(tokenPayload, JWT_REFRESH_SECRET, { expiresIn: "7d" });

    const sessionInfo = {
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const { newSession } = await userService.createSession(
      user.id,
      tempRefreshToken,
      sessionInfo,
      deviceId,
      user.authMethods?.phone ? "otp" : "email-magiclink"
    );

    const { accessToken, refreshToken } = tokenService.issueTokenPair(
      tokenPayload,
      newSession.id,
      jwtSecrets
    );

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: false, // Must be false for HTTP (change to true only with HTTPS)
      sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
      domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
  }
};

export const handleLogout = async (req, res) => {
  try {
    // Attempt to invalidate the session in the database
    const refreshToken = req.cookies.refreshToken;
    if (refreshToken) {
      try {
        const payload = tokenService.verifyToken(refreshToken, true, jwtSecrets);
        if (payload && payload.sid) {
          // Import db and sessions to delete the session
          const { db } = await import('../config/drizzle.js');
          const { sessions } = await import('../db/schema.js');
          const { eq } = await import('drizzle-orm');
          await db.delete(sessions).where(eq(sessions.id, payload.sid));
          logger.info(`[Auth] Session ${payload.sid} invalidated on logout.`);
        }
      } catch (e) {
        // Token may be invalid/expired, just clear the cookie
        logger.warn('[Auth] Could not invalidate session on logout:', e.message);
      }
    }
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      domain: ".pixelstack.cloud",
      path: "/",
    });
    res.status(200).json({ success: true, message: "Successfully logged out." });
  } catch (error) {
    logger.error('[Auth] Error during logout:', error);
    res.clearCookie("refreshToken");
    res.status(200).json({ success: true, message: "Successfully logged out." });
  }
};

export const handleGetUserProfile = async (req, res, next) => {
  try {
    if (!req.user || !req.user.userId) {
      const error = new Error("User not authenticated or user ID not found in token payload.");
      error.statusCode = 401;
      throw error;
    }

    const user = await userService.findUserById(req.user.userId);
    if (!user) {
      const error = new Error("User not found.");
      error.statusCode = 404;
      throw error;
    }

    const userProfile = {
      _id: user.id,
      email: user.authMethods?.email?.email || user.external?.saleorEmail,
      phone: user.authMethods?.phone,
      roles: user.roles,
      status: user.status,
    };

    res.status(200).json({ success: true, user: userProfile });
  } catch (error) {
    logger.error("Error fetching user profile:", error);
    next(error);
  }
};

export const handleAuthenticationInitiation = async (req, res, next) => {
  try {
    const { identifier } = req.body;
    if (!identifier) {
      const error = new Error("Email or phone number is required.");
      error.statusCode = 400;
      throw error;
    }

    await userService.initiateAuthProcess(identifier, injectedServices);

    res.status(200).json({
      success: true,
      message: "Authentication process initiated. Please check your email or SMS.",
    });
  } catch (error) {
    next(error);
  }
};