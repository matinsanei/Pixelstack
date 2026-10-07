// apps/api/src/api/auth-controller/handlers/magic-link.handlers.js
import jwt from "jsonwebtoken";
import { paymentUrls } from '../../../config/shop-settings.js';
import { randomUUID } from "crypto";
import * as userService from "../../../services/auth-orchestrator.service.js";
import { injectedServices, JWT_MAGIC_LINK_SECRET, JWT_EMAIL_VERIFICATION_SECRET } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { RequestContextStore } from "../../../core/request-context.js";
import { logger } from "../../../utils/logger.js";

const LEGACY_FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4029';
// Fleet: per-shop storefront base for redirects.
const frontendUrl = () => paymentUrls().frontendUrl || LEGACY_FRONTEND_URL;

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
    await injectedServices.codes.storeNonce(jti); // 👈 await اضافه شد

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
      decoded = jwt.verify(token, JWT_MAGIC_LINK_SECRET);
    } catch {
      try {
        decoded = jwt.verify(token, JWT_EMAIL_VERIFICATION_SECRET);
      } catch {
        throw new Error("Invalid or expired magic link.");
      }
    }

    if (decoded.type === "login" && !(await injectedServices.codes.consumeNonce(decoded.jti))) { // 👈 await اضافه شد
      throw new Error("Invalid or already used magic link.");
    }

    if (decoded.type === "signup") {
      const user = await userService.activateUserAccount(decoded.userId);

      const completeProfileToken = jwt.sign(
        { userId: user.id, action: "complete-profile", shop: RequestContextStore.get().shopId || "default" },
        JWT_EMAIL_VERIFICATION_SECRET,
        { expiresIn: "1h" }
      );

      return res.redirect(`${frontendUrl()}/complete-profile?token=${completeProfileToken}`);
    } else {
      const user = await userService.findUserById(decoded.userId);
      if (!user || user.status !== "active") {
        throw new Error("User not found or account not active.");
      }

      const sessionInfo = getSessionInfo(req);
      await createSessionAndSetCookie(res, user, sessionInfo, null, "magic-link");

      return res.redirect(`${frontendUrl()}/auth/callback`);
    }
  } catch (error) {
    const err = new Error("Invalid or expired magic link.");
    err.statusCode = 400;
    next(err);
  }
};