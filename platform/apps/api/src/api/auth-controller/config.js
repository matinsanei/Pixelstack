// apps/api/src/api/auth-controller/config.js
import jwt from "jsonwebtoken";
import * as emailService from "../../services/email.service.js";
import * as smsService from "../../services/sms.service.js";
import * as codeManager from "../../services/codeManager.js";
import * as config from "../../config/index.js";
import * as saleorService from "../../services/saleor.client.js";
import {
  JWT_ACCESS_SECRET,
  JWT_EMAIL_VERIFICATION_SECRET,
  JWT_MAGIC_LINK_SECRET,
  JWT_REFRESH_SECRET,
} from "../../config/index.js";

export const jwtSecrets = {
  access: JWT_ACCESS_SECRET,
  refresh: JWT_REFRESH_SECRET,
};

export {
  JWT_EMAIL_VERIFICATION_SECRET,
  JWT_MAGIC_LINK_SECRET,
  JWT_REFRESH_SECRET,
};

export const injectedServices = {
  config,
  saleor: saleorService,
  email: emailService,
  sms: smsService,
  codes: codeManager,
};

// Only emit a Domain attribute when DOMAIN_NAME is set. An empty value would
// produce an invalid `Domain=.` cookie that browsers silently drop.
const cookieDomain = process.env.DOMAIN_NAME ? `.${process.env.DOMAIN_NAME}` : undefined;

// Cookie TTL must match refresh token expiry (30d default, was 7d)
const refreshMaxAgeMs = (() => {
  const raw = process.env.JWT_REFRESH_EXPIRES_IN || "30d";
  const m = raw.match(/^(\d+)([dhms])$/);
  if (!m) return 30 * 24 * 60 * 60 * 1000;
  const n = parseInt(m[1], 10);
  const unit = m[2];
  const mult = { d: 24*60*60*1000, h: 60*60*1000, m: 60*1000, s: 1000 }[unit] || 24*60*60*1000;
  return n * mult;
})();

export const cookieOptions = {
  httpOnly: true,
  secure: config.IS_PRODUCTION,
  sameSite: "lax",
  ...(cookieDomain ? { domain: cookieDomain } : {}),
  path: "/",
  maxAge: refreshMaxAgeMs,
};