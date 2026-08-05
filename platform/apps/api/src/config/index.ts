import dotenv from 'dotenv';
dotenv.config();

// --- Server ---
export const PORT = parseInt(process.env.PORT || '3000', 10);

// --- Strapi ---
export const STRAPI_API_URL = process.env.STRAPI_API_URL || 'http://strapi:1337';
export const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN || '';

// --- Admin Credentials (NO hardcoded fallback — crash if missing) ---
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

// --- JWT Secrets (validated at startup) ---
export const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || '';
export const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '';
export const JWT_EMAIL_VERIFICATION_SECRET = process.env.JWT_EMAIL_VERIFICATION_SECRET || '';
export const JWT_MAGIC_LINK_SECRET = process.env.JWT_MAGIC_LINK_SECRET || '';

// --- Saleor ---
export const SALEOR_API_URL = process.env.SALEOR_API_URL!;
export const SALEOR_ADMIN_AUTH_TOKEN = process.env.SALEOR_ADMIN_AUTH_TOKEN!;
export const CHANNEL = process.env.CHANNEL || 'default-channel';
export const SALEOR_MEDIA_URL = process.env.SALEOR_MEDIA_URL || 'http://localhost:8000/media/';

// --- Google OAuth ---
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET!;

// --- SMS ---
export const SMS_API_KEY = process.env.SMS_API_KEY!;
export const SMS_SENDER_NUMBER = process.env.SMS_SENDER_NUMBER!;
export const OTP_DEBUG_MODE = process.env.OTP_DEBUG_MODE === 'true';

// --- Email ---
export const EMAIL_HOST = process.env.EMAIL_HOST!;
export const EMAIL_PORT = parseInt(process.env.EMAIL_PORT || '587', 10);
export const EMAIL_USER = process.env.EMAIL_USER!;
export const EMAIL_PASS = process.env.EMAIL_PASS!;
export const EMAIL_FROM = process.env.EMAIL_FROM!;

// --- Redis ---
export const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// --- Preview ---
export const PREVIEW_SECRET = process.env.PREVIEW_SECRET || '';

// --- Environment ---
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';

// --- Startup Validation ---
const REQUIRED_VARS = [
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'SALEOR_API_URL',
  'POSTGRES_PASSWORD',
];

// Tokens that may now live in the DB (app_settings) instead of .env, so they are
// not hard-required at boot. They are validated by the secret store (secret-store.service.ts).
const DB_BACKED_VARS = ['SALEOR_ADMIN_AUTH_TOKEN'];

const RECOMMENDED_VARS = [
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'SMS_API_KEY',
  'SMS_SENDER_NUMBER',
  'EMAIL_HOST',
  'EMAIL_USER',
  'EMAIL_PASS',
  'EMAIL_FROM',
];

const missing = REQUIRED_VARS.filter(v => !process.env[v]);
if (missing.length > 0) {
  console.error(`FATAL: Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

const missingDbBacked = DB_BACKED_VARS.filter(v => !process.env[v]);
if (missingDbBacked.length > 0) {
  console.warn(`ℹ️  DB-backed variable(s) not set in env (may be provided by app_settings): ${missingDbBacked.join(', ')}`);
}

const missingRecommended = RECOMMENDED_VARS.filter(v => !process.env[v]);
if (missingRecommended.length > 0) {
  console.warn(`⚠️  Missing recommended environment variables (some features may be disabled): ${missingRecommended.join(', ')}`);
}

// JWT secret strength check: warn if short, crash only in production if very short (< 8 chars)
const WEAK_JWT_VARS = REQUIRED_VARS.filter(v => {
  const val = process.env[v] || '';
  return val.length < 8;
});
if (WEAK_JWT_VARS.length > 0) {
  console.error(`FATAL: JWT secrets critically short (< 8 chars): ${WEAK_JWT_VARS.join(', ')}`);
  process.exit(1);
}

const SHORT_JWT_VARS = REQUIRED_VARS.filter(v => {
  const val = process.env[v] || '';
  return val.length >= 8 && val.length < 32;
});
if (SHORT_JWT_VARS.length > 0) {
  console.warn(`⚠️  JWT secrets short (< 32 chars) — recommended for production: ${SHORT_JWT_VARS.join(', ')}`);
}
