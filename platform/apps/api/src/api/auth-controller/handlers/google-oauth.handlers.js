// apps/api/src/api/auth-controller/handlers/google-oauth.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import { paymentUrls } from '../../../config/shop-settings.js';
import * as tokenService from "../../../services/token.service.js";
import { injectedServices, jwtSecrets } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { runAsShop } from "../../../core/tenant-scope.js";
import { logger } from "../../../utils/logger.js";
import {
  getGoogleAuthUrl,
  getGoogleUserInfo,
} from "../../../services/oauth.service.js";

const LEGACY_FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4029';
// Fleet: per-shop storefront base for redirects.
const frontendUrl = () => paymentUrls().frontendUrl || LEGACY_FRONTEND_URL;
const HUB_URL = process.env.HUB_PUBLIC_URL || 'https://artemify.cloud';

export const handleGoogleAuthRedirect = (req, res) => {
  const url = getGoogleAuthUrl(res);
  logger.info(`Redirecting to Google Auth URL: ${url}`);
  res.redirect(url);
};

export const handleGoogleCallback = async (req, res, next) => {
  logger.info("Received Google callback.");
  try {
    const state = req.query.state;
    const savedState = req.cookies?.oauth_state;
    if (!state || !savedState || state !== savedState) {
      return res.redirect(`${frontendUrl()}/auth?error=google-failed-invalid-state`);
    }
    res.clearCookie('oauth_state');

    const code = req.query.code;
    if (!code) {
      logger.error("Google callback: Authorization code is missing.");
      return res.redirect(`${frontendUrl()}/auth?error=google-failed-no-code`);
    }

    logger.info(`Google callback: Code received: ${code.substring(0, 10)}...`);
    const googleUserInfo = await getGoogleUserInfo(code);
    logger.info("Google callback: User info from Google received.");

    // Hub OAuth: the hub sets a short-lived hub_oauth=1 cookie (domain
    // .artemify.cloud) before redirecting here. Honor it by resolving the
    // account in the HUB tenant (shop_id='hub' — disjoint from every shop)
    // and landing on the hub dashboard. Without this, hub Google sign-ins
    // would mint default-shop tokens the hub dashboard rejects.
    // NOTE: findOrCreateUserByGoogle is shop-scoped via ALS — the shop comes
    // from the runAsShop wrapper, never from caller input.
    if (req.cookies?.hub_oauth === "1") {
      res.clearCookie("hub_oauth", { path: "/" });
      try {
        const hubUser = await runAsShop("hub", () =>
          userService.findOrCreateUserByGoogle(googleUserInfo, injectedServices),
        );
        logger.info(`Google callback: Hub user found/created: ${hubUser.id}`);
        const hubSessionInfo = getSessionInfo(req);
        await runAsShop("hub", () =>
          createSessionAndSetCookie(res, hubUser, hubSessionInfo, null, "google-hub"),
        );
        logger.info("Google callback: Hub session cookies set.");
        return res.redirect(`${HUB_URL}/dashboard`);
      } catch (hubError) {
        logger.error("Error during Google hub callback:", hubError);
        return res.redirect(`${HUB_URL}/login?error=google-failed`);
      }
    }

    const user = await userService.findOrCreateUserByGoogle(googleUserInfo, injectedServices);
    logger.info(`Google callback: User found/created: ${user.id}`);

    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, null, "google");

    logger.info("Google callback: Refresh Token cookie set.");
    res.redirect(`${frontendUrl()}/auth/callback`);
  } catch (error) {
    logger.error("Error during Google callback:", error);
    res.redirect(`${frontendUrl()}/auth?error=google-failed`);
  }
};