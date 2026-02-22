// src/middlewares/rateLimit.middleware.js
import rateLimit from 'express-rate-limit';

// Standard error message returned when an IP exceeds rate limits
const standardLimitMessage = {
    success: false,
    message: 'Too many requests from this IP. Please try again later.'
};

/**
 * Strict limiter for sensitive endpoints (e.g., login, code verification).
 * Allows 5 requests per 15 minutes per IP.
 */
export const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 requests
    message: standardLimitMessage,
    standardHeaders: true, // Add standard RateLimit headers to responses
    legacyHeaders: false,
});

/**
 * Limiter for endpoints that send verification codes (SMS/email) to prevent abuse.
 * Allows 3 requests per hour per IP.
 */
export const codeRequestLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3,
    message: {
        success: false,
        message: 'Too many code requests. Please try again in one hour.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});