/**
 * @fileoverview Rate Limiting Middleware
 * @module middleware/rateLimit
 * 
 * Protect API from abuse with configurable rate limits.
 */

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { RateLimitError } from '../errors/AppError.js';
import { logger } from '../config/logger.js';

/**
 * Global rate limiter
 */
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, _res, _next, options) => {
    logger.warn(
      {
        ip: _req.ip,
        path: _req.path,
        limit: options.max,
      },
      'Rate limit exceeded'
    );
    throw new RateLimitError(options.message as string);
  },
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health';
  },
});

/**
 * Code generation rate limiter (stricter)
 */
export const codegenRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // Limit to 10 code generation requests per minute
  message: 'Too many code generation requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Use API key if available, otherwise IP (with IPv6 support)
    const apiKeyId = (req as any).apiKey?.id;
    if (apiKeyId) return `apikey:${apiKeyId}`;
    return ipKeyGenerator(req as any);
  },
  handler: (_req, _res, _next, options) => {
    logger.warn(
      {
        apiKeyId: (_req as any).apiKey?.id,
        ip: _req.ip,
        limit: options.max,
      },
      'Code generation rate limit exceeded'
    );
    throw new RateLimitError(options.message as string);
  },
});

/**
 * Authentication rate limiter
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit to 5 failed attempts per windowMs
  skipSuccessfulRequests: true,
  message: 'Too many authentication attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
});
