// apps/api/src/api/auth-controller/handlers/profile.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";

export const handleCompleteProfile = async (req, res, next) => {
  try {
    const { userId, phone } = req.user;
    const { username } = req.body;
    const deviceId = req.headers["x-device-id"] || null;

    // New phone number (no account yet): the row is created NOW, at completion,
    // from the phone-bound token issued during OTP verification.
    const user = userId
      ? await userService.completeUserProfile(userId, (username || "").trim(), injectedServices)
      : await userService.createUserByPhoneAndComplete(phone, (username || "").trim());

    const sessionInfo = getSessionInfo(req);
    const loginMethod = user.authMethods?.phone ? "otp" : "email-magiclink";
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, deviceId, loginMethod);

    res.status(200).json({ success: true, accessToken });
  } catch (error) {
    next(error);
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
      phone: user.authMethods?.phone?.number ?? user.phone ?? null,
      authMethods: user.authMethods,
      firstName: user.firstName,
      roles: user.roles,
      status: user.status,
    };

    res.status(200).json({ success: true, user: userProfile });
  } catch (error) {
    logger.error("Error fetching user profile:", error);
    next(error);
  }
};