// apps/api/src/api/auth-controller/handlers/google-oauth.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import * as tokenService from "../../../services/token.service.js";
import { injectedServices, jwtSecrets } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { logger } from "../../../utils/logger.js";
import {
  getGoogleAuthUrl,
  getGoogleUserInfo,
} from "../../../services/oauth.service.js";

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4029';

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
      return res.redirect(`${FRONTEND_URL}/auth?error=google-failed-no-code`);
    }

    logger.info(`Google callback: Code received: ${code.substring(0, 10)}...`);
    const googleUserInfo = await getGoogleUserInfo(code);
    logger.info("Google callback: User info from Google received.");

    const user = await userService.findOrCreateUserByGoogle(googleUserInfo, injectedServices);
    logger.info(`Google callback: User found/created: ${user.id}`);

    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, null, "google");

    logger.info("Google callback: Refresh Token cookie set.");
    const frontendRedirectUrl = `${FRONTEND_URL}/auth/callback?token=${accessToken}`;
    logger.info(`Google callback: Redirecting to frontend URL: ${frontendRedirectUrl}`);
    res.redirect(frontendRedirectUrl);
  } catch (error) {
    logger.error("Error during Google callback:", error);
    res.redirect(`${FRONTEND_URL}/auth?error=google-failed`);
  }
};