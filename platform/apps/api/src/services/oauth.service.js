import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } from '../config/index.js';
import { googleOAuthBreaker } from './circuit-breaker.service.js';

const API_BASE_URL =
  process.env.PUBLIC_API_URL ||
  process.env.API_BASE_URL ||
  'http://localhost:3000';
const GOOGLE_REDIRECT_URI = `${API_BASE_URL}/api/auth/google/callback`;

const oAuth2Client = new OAuth2Client(
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI
);

// ========== کش برای tokeninfo ==========
const tokenInfoCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // ۵ دقیقه

// ========== توابع اصلی ==========

export const getGoogleAuthUrl = (res) => {
  const scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
  ];

  const state = crypto.randomBytes(32).toString('hex');
  res.cookie('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
  });

  return oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent',
    state,
  });
};

export const getGoogleUserInfo = async (code) => {
  const { tokens } = await oAuth2Client.getToken(code);
  if (!tokens.id_token) {
    throw new Error('Google OAuth: No id_token in token response');
  }
  return verifyGoogleIdTokenWithFallback(tokens.id_token);
};

// ========== تابع اصلی اعتبارسنجی با Fallback ==========

const verifyGoogleIdTokenWithFallback = async (idToken) => {
  try {
    const ticket = await oAuth2Client.verifyIdToken({
      idToken,
      audience: GOOGLE_CLIENT_ID,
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

// ========== تشخیص خطای دریافت گواهی ==========

const isCertFetchError = (error) => {
  const msg = error?.message || '';
  return (
    msg.includes('Failed to retrieve verification certificates') ||
    msg.includes('certificates') ||
    (error?.status === 403 && msg.includes('certs'))
  );
};

// ========== Fallback با tokeninfo + کش ==========

const verifyWithTokenInfo = async (idToken) => {
  // ۱. بررسی کش
  const cached = tokenInfoCache.get(idToken);
  if (cached && Date.now() < cached.expiry) {
    return cached.payload;
  }

  // ۲. درخواست به گوگل (با تایماوت سخت ۱۰ثانیهای و circuit breaker)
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

  // ۳. ذخیره در کش
  tokenInfoCache.set(idToken, {
    payload,
    expiry: Date.now() + CACHE_TTL_MS,
  });

  return payload;
};

// ========== اعتبارسنجی یکپارچه payload ==========

const validateGooglePayload = (payload) => {
  // aud
  const audMatches = Array.isArray(payload.aud)
    ? payload.aud.includes(GOOGLE_CLIENT_ID)
    : payload.aud === GOOGLE_CLIENT_ID;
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

  // email_verified (اختیاری)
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