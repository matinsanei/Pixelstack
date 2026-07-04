import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { redisClient } from '../services/cache.service.js';

// ===============================================
// Advanced Rate Limiter with Redis Sentinel
// ===============================================
// Features:
// - Distributed rate limiting across multiple API instances
// - Different limits for different user tiers
// - Sliding window algorithm
// - Automatic cleanup of expired keys
// - Bypass for internal/admin requests
// ===============================================

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  max: number; // Max requests per window
  message?: string; // Error message
  skipSuccessfulRequests?: boolean; // Don't count successful requests
  skipFailedRequests?: boolean; // Don't count failed requests
  keyGenerator?: (req: Request) => string; // Custom key generator
  skip?: (req: Request) => boolean; // Skip rate limiting for certain requests
  handler?: (req: Request, res: Response) => void; // Custom handler when limit exceeded
}

export class RateLimiter {
  private config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig) {
    this.config = {
      windowMs: config.windowMs,
      max: config.max,
      message: config.message || 'Too many requests, please try again later.',
      skipSuccessfulRequests: config.skipSuccessfulRequests || false,
      skipFailedRequests: config.skipFailedRequests || false,
      keyGenerator: config.keyGenerator || this.defaultKeyGenerator,
      skip: config.skip || (() => false),
      handler: config.handler || this.defaultHandler,
    };
  }

  private defaultKeyGenerator(req: Request): string {
    // Use user ID if authenticated, otherwise IP
    const userId = (req as any).user?.id;
    if (userId) {
      return `ratelimit:user:${userId}`;
    }
    
    // Get real IP (considering proxy headers)
    const ip = req.ip || 
               req.headers['x-forwarded-for'] || 
               req.headers['x-real-ip'] || 
               req.connection.remoteAddress;
    
    return `ratelimit:ip:${ip}`;
  }

  private defaultHandler = (_req: Request, res: Response): void => {
    res.status(429).json({
      error: 'Too Many Requests',
      message: this.config.message,
      retryAfter: Math.ceil(this.config.windowMs / 1000),
    });
  };

  public middleware() {
    return async (req: Request, res: Response, next: NextFunction) => {
      // Skip if configured
      if (this.config.skip(req)) {
        return next();
      }

      const key = this.config.keyGenerator(req);
      const now = Date.now();
      const windowStart = now - this.config.windowMs;

      try {
        // Step 1: clean expired entries and read current count (no increment yet)
        const multi = redisClient.multi();
        multi.zremrangebyscore(key, 0, windowStart);
        multi.zcard(key);
        const readResults = await multi.exec();

        if (!readResults) {
          console.error('[RateLimit] Redis multi returned null');
          return next(); // fail open
        }

        const zcardResult = readResults[1];
        if (!zcardResult || zcardResult[0] !== null) {
          console.error('[RateLimit] ZCARD failed:', zcardResult?.[0]);
          return next(); // fail open
        }

        const count = Number(zcardResult[1] ?? 0);

        // Set rate limit headers
        res.setHeader('X-RateLimit-Limit', this.config.max);
        res.setHeader('X-RateLimit-Remaining', Math.max(0, this.config.max - count - 1));
        res.setHeader('X-RateLimit-Reset', new Date(now + this.config.windowMs).toISOString());

        // Check if limit exceeded — do NOT increment counter for blocked requests
        if (count >= this.config.max) {
          console.log(`[RateLimit] Limit exceeded for ${key}: ${count}/${this.config.max}`);
          return this.config.handler(req, res);
        }

        // Step 2: only increment if request is allowed
        const addMulti = redisClient.multi();
        addMulti.zadd(key, now, `${now}-${Math.random()}`);
        addMulti.expire(key, Math.ceil(this.config.windowMs / 1000));
        await addMulti.exec();

        next();
      } catch (error) {
        console.error('[RateLimit] Error:', error);
        // Fail open (allow request on error)
        next();
      }
    };
  }
}

// ===============================================
// Pre-configured Rate Limiters
// ===============================================

// General API rate limiter (500 req/15min)
export const generalRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,
  message: 'Too many requests from this IP, please try again after 15 minutes.',
  skip: (req) => {
    // Skip for admin users and public browsing routes (they have their own limit)
    if ((req as any).user?.role === 'admin') return true;
    const browsingPaths = ['/products', '/filters', '/layout', '/search', '/blog', '/seo', '/reviews', '/recommendations', '/suggestions', '/product-metadata'];
    return browsingPaths.some(p => req.path.startsWith(p));
  },
});

// Strict rate limiter for sensitive endpoints (10 req/15min)
export const strictRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many attempts, please try again after 15 minutes.',
});

// Credential routes that should be rate limited (login/register/verify attempts)
const CREDENTIAL_ROUTES = [
  '/login',
  '/phone/login',
  '/phone/magic-code/verify',
  '/magic-link/verify',
  '/register',
  '/phone/register',
];

// Authentication rate limiter (5 attempts/15min) — credential-based routes only
export const authRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many authentication attempts, please try again after 15 minutes.',
  keyGenerator: (req) => {
    const email = req.body.email || req.body.username;
    if (email) {
      return `ratelimit:auth:${email}`;
    }
    return `ratelimit:auth:${req.ip}`;
  },
  // Only apply to credential-based routes — skip /me, /refresh, /logout, OAuth, etc.
  skip: (req) => !CREDENTIAL_ROUTES.some(route => req.path === route || req.path.endsWith(route)),
});

// Token refresh rate limiter (60 req/15min) — allows normal multi-tab usage
export const refreshRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many token refresh attempts, please try again later.',
  keyGenerator: (req) => `ratelimit:refresh:${req.ip}`,
});

// Premium user rate limiter (500 req/15min)
export const premiumRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: 'Rate limit exceeded.',
  skip: (req) => {
    const user = (req as any).user;
    return user?.tier === 'premium' || user?.tier === 'enterprise';
  },
});

// Search rate limiter (100 req/minute)
export const searchRateLimit = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 100,
  message: 'Too many search requests, please slow down.',
  keyGenerator: (req) => {
    const userId = (req as any).user?.id;
    return `ratelimit:search:${userId || req.ip}`;
  },
});

// Browsing rate limiter — public catalog routes (products, filters, layout)
// These are hit on every page load + filter change, so needs generous limits.
export const browsingRateLimit = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 200,
  message: 'Too many requests, please slow down.',
  keyGenerator: (req) => {
    const userId = (req as any).user?.id;
    return `ratelimit:browsing:${userId || req.ip}`;
  },
});

// API key rate limiter (1000 req/hour)
export const apiKeyRateLimit = new RateLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 1000,
  message: 'API key rate limit exceeded.',
  keyGenerator: (req) => {
    const apiKey = req.headers['x-api-key'] as string;
    return `ratelimit:apikey:${apiKey}`;
  },
  skip: (req) => {
    return !req.headers['x-api-key'];
  },
});

// ===============================================
// Utility Functions
// ===============================================

/**
 * Reset rate limit for a specific key
 */
export async function resetRateLimit(key: string): Promise<void> {
  try {
    await redisClient.del(key);
    console.log(`[RateLimit] Reset: ${key}`);
  } catch (error) {
    console.error(`[RateLimit] Reset error:`, error);
  }
}

/**
 * Get current rate limit status
 */
export async function getRateLimitStatus(key: string, windowMs: number): Promise<{
  current: number;
  remaining: number;
  resetAt: Date;
}> {
  try {
    const now = Date.now();
    const windowStart = now - windowMs;
    
    // Count requests in current window
    const count = await redisClient.zcount(key, windowStart, now);
    
    return {
      current: count,
      remaining: 0, // Would need max value
      resetAt: new Date(now + windowMs),
    };
  } catch (error) {
    console.error(`[RateLimit] Status error:`, error);
    return {
      current: 0,
      remaining: 0,
      resetAt: new Date(),
    };
  }
}

/**
 * Block IP temporarily
 */
export async function blockIP(ip: string, durationMs: number = 60 * 60 * 1000): Promise<void> {
  try {
    const key = `blocked:ip:${ip}`;
    await redisClient.setex(key, Math.ceil(durationMs / 1000), '1');
    console.log(`[RateLimit] Blocked IP: ${ip} for ${durationMs}ms`);
  } catch (error) {
    console.error(`[RateLimit] Block error:`, error);
  }
}

/**
 * Check if IP is blocked
 */
export async function isIPBlocked(ip: string): Promise<boolean> {
  try {
    const key = `blocked:ip:${ip}`;
    const blocked = await redisClient.exists(key);
    return blocked === 1;
  } catch (error) {
    console.error(`[RateLimit] Check blocked error:`, error);
    return false;
  }
}

/**
 * Middleware to block requests from blocked IPs
 */

export function blockMiddleware(): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.connection.remoteAddress;

    if (ip && await isIPBlocked(ip)) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Your IP has been temporarily blocked due to suspicious activity.',
      });

      return; // <-- الان تمام مسیرها return دارن
    }

    return next(); // <-- return اضافه شد تا TS ایراد نگیره
  };
}
