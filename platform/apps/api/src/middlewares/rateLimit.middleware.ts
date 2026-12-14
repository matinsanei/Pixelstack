import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';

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

/** Password-reset limiter: its own quota, so reset traffic behind a shared IP
 * cannot use up the sign-in allowance. 5 req / 15 min. */
export const passwordResetLimiter: RateLimitRequestHandler = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: standardLimitMessage,
});

/** Code-request limiter: 5 req / hour — for SMS/email code sending */
export const codeRequestLimiter: RateLimitRequestHandler = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many code requests. Please try again in one hour.' },
});
