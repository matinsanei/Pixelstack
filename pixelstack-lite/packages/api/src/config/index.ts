import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

// --- Server ---
export const PORT = parseInt(process.env.PORT || '3000', 10);

// --- Strapi (primary commerce backend) ---
export const STRAPI_API_URL = process.env.STRAPI_API_URL || 'http://localhost:1337';
export const STRAPI_API_TOKEN = process.env.STRAPI_API_TOKEN || '';
export const STRAPI_MEDIA_URL = process.env.STRAPI_MEDIA_URL || STRAPI_API_URL;

// --- Admin Credentials ---
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@pixelstack.cloud';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'adminps1234';

// --- JWT Secrets ---
export const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || '';
export const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '';
export const JWT_EMAIL_VERIFICATION_SECRET = process.env.JWT_EMAIL_VERIFICATION_SECRET || '';
export const JWT_MAGIC_LINK_SECRET = process.env.JWT_MAGIC_LINK_SECRET || '';

// --- Saleor (deprecated — kept for backward compatibility, not used) ---
export const SALEOR_API_URL = process.env.SALEOR_API_URL || '';
export const SALEOR_ADMIN_AUTH_TOKEN = process.env.SALEOR_ADMIN_AUTH_TOKEN || '';
export const SALEOR_MEDIA_URL = process.env.SALEOR_MEDIA_URL || '';
export const CHANNEL = process.env.CHANNEL || 'default-channel';

// --- Google OAuth (Optional) ---
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '';

// --- SMS (Optional) ---
export const SMS_API_KEY = process.env.SMS_API_KEY || '';
export const SMS_SENDER_NUMBER = process.env.SMS_SENDER_NUMBER || '';

// --- Email ---
export const EMAIL_HOST = process.env.EMAIL_HOST || 'localhost';
export const EMAIL_PORT = parseInt(process.env.EMAIL_PORT || '1025', 10);
export const EMAIL_USER = process.env.EMAIL_USER || '';
export const EMAIL_PASS = process.env.EMAIL_PASS || '';
export const EMAIL_FROM = process.env.EMAIL_FROM || 'noreply@localhost';

// --- Redis ---
export const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// --- Environment ---
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';
