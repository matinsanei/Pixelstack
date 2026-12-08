// apps/api/src/api/auth-controller/handlers/google-oauth.handlers.js
import * as userService from "../../../services/auth-orchestrator.service.js";
import { paymentUrls } from '../../../config/shop-settings.js';
import * as tokenService from "../../../services/token.service.js";
import { createAuthTicket } from "../../../services/auth-ticket.service.js";
import { injectedServices, jwtSecrets } from "../config.js";
import { createSessionAndSetCookie, getSessionInfo } from "../helpers.js";
import { runAsShop } from "../../../core/tenant-scope.js";
import { logger } from "../../../utils/logger.js";
import {
  getGoogleAuthUrl,
  getGoogleUserInfo,
  isHubOAuthRequest,
  sanitizeReturnHost,
} from "../../../services/oauth.service.js";

const LEGACY_FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:4029';
// Fleet: per-shop storefront base for redirects.
const frontendUrl = () => paymentUrls().frontendUrl || LEGACY_FRONTEND_URL;
// Deep link the Android app listens for (external-browser hand-off). The callback
// parks a one-time ticket in Redis and redirects here instead of a web page.
const MOBILE_AUTH_URL = process.env.MOBILE_AUTH_URL || "artemify://auth";
// The app sends a random per-attempt nonce; only a 32-64 hex value is kept.
const sanitizeAppNonce = (value) => {
  const raw = String(value || "").trim().toLowerCase();
  return /^[a-f0-9]{32,64}$/.test(raw) ? raw : "";
};
const HUB_URL = process.env.HUB_PUBLIC_URL ||
  (process.env.HUB_DOMAIN ? `https://${process.env.HUB_DOMAIN}` : 'https://hub.artemify.cloud');

export const handleGoogleAuthRedirect = (req, res) => {
  // Hub entry: the hub links here with ?hub=1 (see hub GoogleButton).
  // Intent is encoded into `state` + a server-set cookie (oauth.service).
  const isHub = req.query?.hub === "1";
  // Return-host hop: ?returnHost=<host> (web GoogleButton) round-trips in a
  // short-lived host-only cookie so the callback lands back on the origin
  // host (apex vs www vs shop domain). Strictly allow-listed below.
  const returnHost = sanitizeReturnHost(req.query?.returnHost);
  // `?app=1&client=<nonce>`: started from the Android app's browser → hand
  // back via deep link, bound to the app-generated nonce.
  const appNonce = req.query?.app === "1" ? sanitizeAppNonce(req.query?.client) : "";
  const url = getGoogleAuthUrl(res, isHub, returnHost, appNonce);
  logger.info(`Redirecting to Google Auth URL (hub=${isHub}).`);
  res.redirect(url);
};

export const handleGoogleCallback = async (req, res, next) => {
  logger.info("Received Google callback.");
  // App hand-off (set at redirect time): land on the deep link, never on a
  // web page — the browser's cookies are not the app's cookies.
  const appNonce = sanitizeAppNonce(req.cookies?.oauth_app);
  const isApp = Boolean(appNonce);
  if (isApp) res.clearCookie("oauth_app", { path: "/" });
  const failUrl = (reason) =>
    isApp ? `${MOBILE_AUTH_URL}?error=${reason}` : `${frontendUrl()}/auth?error=${reason}`;
  try {
    const state = req.query.state;
    const savedState = req.cookies?.oauth_state;
    if (!state || !savedState || state !== savedState) {
      return res.redirect(failUrl("google-failed-invalid-state"));
    }
    res.clearCookie('oauth_state');

    const code = req.query.code;
    if (!code) {
      logger.error("Google callback: Authorization code is missing.");
      return res.redirect(failUrl("google-failed-no-code"));
    }

    logger.info(`Google callback: Code received: ${code.substring(0, 10)}...`);
    const googleUserInfo = await getGoogleUserInfo(code);
    logger.info("Google callback: User info from Google received.");

    // Hub OAuth: detected via the hub_oauth cookie OR the `hub.` state
    // prefix (either suffices — see oauth.service). Honor it by resolving
    // the account in the HUB tenant (shop_id='hub' — disjoint from every
    // shop) and landing on the hub dashboard. Without this, hub Google
    // sign-ins would mint default-shop tokens the hub dashboard rejects.
    // NOTE: findOrCreateUserByGoogle is shop-scoped via ALS — the shop comes
    // from the runAsShop wrapper, never from caller input.
    // NOTE: `state` itself is still validated verbatim above (prefix is part
    // of the stored secret), so the prefix adds no forgery surface.
    if (isHubOAuthRequest(req)) {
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

    if (isApp) {
      // Mint the session for the app, but set NO cookies on this browser:
      // the tokens travel once through the ticket → /auth/mobile/exchange.
      const noCookieRes = { cookie: () => {} };
      const { accessToken, refreshToken } = await createSessionAndSetCookie(
        noCookieRes,
        user,
        sessionInfo,
        null,
        "google-app",
      );
      const ticket = await createAuthTicket({
        accessToken,
        refreshToken,
        userId: user.id,
        method: "google-app",
        nonce: appNonce,
      });
      logger.info("Google callback: App ticket issued.");
      return res.redirect(`${MOBILE_AUTH_URL}?ticket=${ticket}`);
    }

    const { accessToken } = await createSessionAndSetCookie(res, user, sessionInfo, null, "google");

    // Land back on the host the sign-in started from (apex vs www vs shop
    // domain). The cookie value was allow-listed at redirect time; re-check
    // here and fall back to the fixed frontend URL on any doubt.
    const returnHost = sanitizeReturnHost(req.cookies?.oauth_return);
    res.clearCookie("oauth_return", { path: "/" });
    const landingBase = returnHost ? `https://${returnHost}` : frontendUrl();

    logger.info("Google callback: Refresh Token cookie set.");
    res.redirect(`${landingBase}/auth/callback`);
  } catch (error) {
    logger.error("Error during Google callback:", error);
    res.redirect(failUrl("google-failed"));
  }
};