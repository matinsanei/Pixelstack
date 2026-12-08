import dotenv from 'dotenv';
import crypto from 'crypto';
dotenv.config();

// =========================================================================
//  Zero-Config Self-Healing Security & Infrastructure Defaults
// =========================================================================
if (!process.env.JWT_ACCESS_SECRET) {
  process.env.JWT_ACCESS_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.JWT_REFRESH_SECRET) {
  process.env.JWT_REFRESH_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.JWT_EMAIL_VERIFICATION_SECRET) {
  process.env.JWT_EMAIL_VERIFICATION_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.JWT_MAGIC_LINK_SECRET) {
  process.env.JWT_MAGIC_LINK_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.INTERNAL_GRPC_SECRET) {
  process.env.INTERNAL_GRPC_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.SESSION_SECRET) {
  process.env.SESSION_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.ENCRYPTION_MASTER_SECRET) {
  process.env.ENCRYPTION_MASTER_SECRET = crypto.randomBytes(32).toString('hex');
}
if (!process.env.PREVIEW_SIGNING_SECRET) {
  process.env.PREVIEW_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');
}

// Sensible infrastructure defaults (Zero-Env bootstrap)
if (!process.env.POSTGRES_PASSWORD) {
  process.env.POSTGRES_PASSWORD = 'pixelstack_secure_password_2025';
}
if (!process.env.POSTGRES_USER) {
  process.env.POSTGRES_USER = 'pixelstack';
}
if (!process.env.POSTGRES_DB) {
  process.env.POSTGRES_DB = 'pixelstack_db';
}
if (!process.env.SALEOR_API_URL) {
  process.env.SALEOR_API_URL = 'http://127.0.0.1:8000/graphql/';
}
if (!process.env.SALEOR_GRPC_ADDR) {
  process.env.SALEOR_GRPC_ADDR = '127.0.0.1:50051';
}

// --- Server ---
export const PORT = parseInt(process.env.PORT || '3000', 10);

// --- Admin Credentials ---
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

// --- JWT Secrets ---
export const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
export const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
export const JWT_EMAIL_VERIFICATION_SECRET = process.env.JWT_EMAIL_VERIFICATION_SECRET;
export const JWT_MAGIC_LINK_SECRET = process.env.JWT_MAGIC_LINK_SECRET;

// --- Saleor ---
export const SALEOR_API_URL = process.env.SALEOR_API_URL;
// Sales channels are resolved dynamically from active database channel
export const CHANNEL = process.env.CHANNEL || '';
export const DEFAULT_LOCALE = process.env.LOCALE || 'fa';
export const SALEOR_MEDIA_URL = process.env.SALEOR_MEDIA_URL || 'http://localhost:8000/media/';

// --- Google OAuth ---
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';

// --- SMS ---
export const SMS_API_KEY = process.env.SMS_API_KEY || '';
export const SMS_SENDER_NUMBER = process.env.SMS_SENDER_NUMBER || '';
export const SMS_TEMPLATE_ID = parseInt(process.env.SMS_TEMPLATE_ID || '0', 10);
export const OTP_DEBUG_MODE = process.env.OTP_DEBUG_MODE === 'true';

// --- Email ---
export const EMAIL_HOST = process.env.EMAIL_HOST || '';
export const EMAIL_PORT = parseInt(process.env.EMAIL_PORT || '587', 10);
export const EMAIL_USER = process.env.EMAIL_USER || '';
export const EMAIL_PASS = process.env.EMAIL_PASS || '';
export const EMAIL_FROM = process.env.EMAIL_FROM || '';

// --- Redis ---
export const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// --- Signed preview ---
export const PREVIEW_SIGNING_SECRET = process.env.PREVIEW_SIGNING_SECRET || '';

// --- Environment ---
export const NODE_ENV = process.env.NODE_ENV || 'production';
export const IS_PRODUCTION = NODE_ENV === 'production';
