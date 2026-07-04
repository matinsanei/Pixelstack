import rateLimit, { RateLimitRequestHandler } from 'express-rate-limit';

const standardLimitMessage = {
  success: false,
  message: 'Too many requests from this IP. Please try again later.',
};

/** Strict limiter: 5 req / 15 min — for login, OTP verification */
export const strictLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: standardLimitMessage,
  standardHeaders: true,
  legacyHeaders: false,
});

/** Code-request limiter: 3 req / hour — for SMS/email code sending */
export const codeRequestLimiter: RateLimitRequestHandler = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: { success: false, message: 'Too many code requests. Please try again in one hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});
