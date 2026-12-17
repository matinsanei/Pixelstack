import type { RequestHandler } from 'express';
import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';
import {
  passwordResetIpLimiter,
  passwordResetEmailLimiter,
} from '../middleware/rate-limiter.middleware.js';

const standardLimitMessage = {
  success: false,
  message: 'Too many requests from this IP. Please try again later.',
};

// Suppress the trust proxy ValidationError — IP resolution is handled by our
// custom RateLimiter class (rate-limiter.middleware.ts). These express-rate-limit
// instances are only kept for the /auth/login and /phone/send-code routes that
// still reference them directly in auth.routes.js.
const baseOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false },
};

/** Strict limiter: 10 req / 15 min — for login, OTP verification */
export const strictLimiter: RateLimitRequestHandler = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: standardLimitMessage,
});

/** Password-reset IP limiter: shared Redis-backed store across cluster workers (5 req / 15 min). */
export const passwordResetLimiter: RequestHandler = passwordResetIpLimiter.middleware();

/** Password-reset per-email limiter: separate Redis-backed budget from sign-in lockout (5 req / 15 min). */
export const passwordResetByEmailLimiter: RequestHandler = passwordResetEmailLimiter.middleware();

/** Code-request limiter: 5 req / hour — for SMS/email code sending */
export const codeRequestLimiter: RateLimitRequestHandler = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many code requests. Please try again in one hour.' },
});
