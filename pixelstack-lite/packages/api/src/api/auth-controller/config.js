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

export const cookieOptions = {
  httpOnly: true,
  secure: false, // Must be false for HTTP (change to true only with HTTPS)
  sameSite: "lax", // 'lax' allows cross-subdomain cookies (strict blocks them)
  domain: ".pixelstack.cloud", // Leading dot makes cookie visible to all subdomains
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};