import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';
import { googleOAuthConfig } from '../config/shop-settings.js';
import { RequestContextStore } from '../core/request-context.js';
import { googleOAuthBreaker } from './circuit-breaker.service.js';

const API_BASE_URL =
  process.env.PUBLIC_API_URL ||
  process.env.API_BASE_URL ||
  'http://localhost:3000';

// Fleet: one Google OAuth client per shop (client id/secret differ per
// seller). Cached by shop; single-shop deployments get exactly one.
const oauthClients = new Map();

function oauthForShop() {
  const shopId = RequestContextStore.get().shopId || 'default';
  const cfg = googleOAuthConfig(shopId);
  const redirectUri = `${API_BASE_URL}/api/auth/google/callback`;
  const key = `${shopId}|${cfg.clientId}|${redirectUri}`;
  let client = oauthClients.get(key);
  if (!client) {
    client = new OAuth2Client(cfg.clientId, cfg.clientSecret, redirectUri);
    oauthClients.set(key, client);
  }
  return { client, clientId: cfg.clientId };
}

// Legacy module-level client removed — all paths go through oauthForShop()
// (per-shop credentials; single-shop behavior unchanged).

// ========== tokeninfo cache ==========
const tokenInfoCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// ========== core functions ==========

/**
 * Hub OAuth detection (shared by redirect + callback).
 *
 * The hub sets NO cookies from JS anymore. Instead the hub entry point hits
 * /api/auth/google?hub=1 and the intent travels two independent channels:
 *   1. `state` = `hub.<random>` — round-trips through Google untouched, so
 *      hub intent survives even if ALL cookies are lost (the cookie-only
 *      marker silently downgraded hub logins to the shop flow, landing
 *      users on the storefront with ?error=google-failed-session).
 *   2. host-only `hub_oauth=1` cookie, set server-side below (no Domain
 *      attribute — it is only ever read back on this exact API host).
 * Either channel is sufficient; both are checked at the callback.
 */
export const HUB_STATE_PREFIX = "hub.";

/** Base domain for the return-host allow-list (console + OAuth hops). */
function baseDomain() {
  return String(process.env.DOMAIN_NAME || "artemify.cloud")
    .trim()
    .toLowerCase()
    .replace(/^\.+/, "")
    .split(":")[0] || "artemify.cloud";
}

/**
 * Strict allow-list for OAuth return hosts (apex, www, shop subdomains).
 * Anything else → '' (caller falls back to the fixed frontend URL).
 * Only bare hostnames are accepted — no protocol, port, path or
 * userinfo — so this can never become an open redirect.
 */
export function sanitizeReturnHost(value) {
  const host = String(value || "").trim().toLowerCase().split(":")[0];
  if (!host || host.length > 253) return "";
  const base = baseDomain().replace(/\./g, "\\.");
  const re = new RegExp(`^([a-z0-9-]+\\.)*${base}$`, "i");
  return re.test(host) ? host : "";
}

export function isHubOAuthRequest(req) {
  if (req?.cookies?.hub_oauth === "1") return true;
  const state = req?.query?.state;
  return typeof state === "string" && state.startsWith(HUB_STATE_PREFIX);
}

export const getGoogleAuthUrl = (res, isHub = false, returnHost = "", appNonce = "") => {
  const scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
  ];

  const state = (isHub ? HUB_STATE_PREFIX : "") + crypto.randomBytes(32).toString('hex');
  res.cookie('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
  });
  const cleanReturn = sanitizeReturnHost(returnHost);
  if (cleanReturn) {
    // Host-only (no Domain): set on the API host's own response, read back
    // on the callback to the same host. 10-minute life, single purpose.
    res.cookie('oauth_return', cleanReturn, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    });
  }
  if (appNonce) {
    // App hand-off: the flow started from the Android app's browser, so the
    // callback must NOT land on a web page (browser and app do not share
    // cookies). The CLIENT nonce the app generated before leaving is stored
    // here and must come back with the ticket exchange — a deep link minted
    // elsewhere cannot be replayed into this device's app (login-CSRF).
    res.cookie('oauth_app', appNonce, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    });
  }
  if (isHub) {
    // Host-only (no Domain): set on the API host's own response, read back
    // on the callback to the same host. No parent-domain quirks.
    res.cookie('hub_oauth', '1', {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
    });
  }

  return oauthForShop().client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent',
    state,
  });
};

export const getGoogleUserInfo = async (code) => {
  const { client } = oauthForShop();
  const { tokens } = await client.getToken(code);
  if (!tokens.id_token) {
    throw new Error('Google OAuth: No id_token in token response');
  }
  return verifyGoogleIdTokenWithFallback(tokens.id_token);
};

// ========== main validation function with fallback ==========

const verifyGoogleIdTokenWithFallback = async (idToken) => {
  const { client, clientId } = oauthForShop();
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    validateGooglePayload(payload);
    return payload;
  } catch (error) {
    if (isCertFetchError(error)) {
      console.warn('⚠️ verifyIdToken failed (cert fetch). Falling back to tokeninfo.');
      return verifyWithTokenInfo(idToken);
    }
    throw error;
  }
};

// ========== certificate fetch error detection ==========

const isCertFetchError = (error) => {
  const msg = error?.message || '';
  return (
    msg.includes('Failed to retrieve verification certificates') ||
    msg.includes('certificates') ||
    (error?.status === 403 && msg.includes('certs'))
  );
};

// ========== tokeninfo fallback with cache ==========

const verifyWithTokenInfo = async (idToken) => {
  // 1. Check the cache
  const cached = tokenInfoCache.get(idToken);
  if (cached && Date.now() < cached.expiry) {
    return cached.payload;
  }

  // 2. Call Google (with a hard 10s timeout and circuit breaker)
  const response = await googleOAuthBreaker.execute(async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
        { signal: ctrl.signal }
      );
      if (!res.ok) {
        throw new Error(`Google tokeninfo failed: HTTP ${res.status}`);
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  });

  const payload = await response.json();
  if (payload.error) {
    throw new Error(`Google tokeninfo error: ${payload.error}`);
  }

  validateGooglePayload(payload);

  // 3. Store in the cache
  tokenInfoCache.set(idToken, {
    payload,
    expiry: Date.now() + CACHE_TTL_MS,
  });

  return payload;
};

// ========== unified payload validation ==========

const validateGooglePayload = (payload) => {
  const expectedAud = oauthForShop().clientId;
  // aud
  const audMatches = Array.isArray(payload.aud)
    ? payload.aud.includes(expectedAud)
    : payload.aud === expectedAud;
  if (!audMatches) {
    throw new Error('Google auth: audience mismatch');
  }

  // iss
  const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
  if (!validIssuers.includes(payload.iss)) {
    throw new Error(`Google auth: invalid issuer (${payload.iss})`);
  }

  // exp
  if (payload.exp && Date.now() >= Number(payload.exp) * 1000) {
    throw new Error('Google auth: token expired');
  }

  // email_verified (optional)
  // NOTE: the JWT (verifyIdToken) path returns a real boolean, but Google's
  // legacy tokeninfo endpoint returns it as a STRING ("true"/"false").
  // String() normalizes both so the fallback no longer rejects valid users.
  if (
    payload.email_verified !== undefined &&
    String(payload.email_verified) !== 'true'
  ) {
    throw new Error('Google auth: email not verified');
  }
};
