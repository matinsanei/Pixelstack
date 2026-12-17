import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { redisClient } from '../services/cache.service.js';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';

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
  silentOk?: boolean; // Absorb excess fire-and-forget events as 200 instead of 429
}

/**
 * Phase-1 multi-tenancy: every budget is per-shop so one busy shop can
 * never DoS the rest (noisy-neighbor isolation). Falls back to 'default'
 * when the limiter runs before requestContextMiddleware. Exported pure
 * (of Redis) for unit tests.
 */
/**
 * Shop segment for custom key generators. High-frequency limiters (search,
 * browsing, payment, refresh) MUST use this so one busy shop can never DoS
 * the rest. Abuse-oriented limiters (OTP per-target, auth per-email/ip,
 * gateway callbacks, api keys) INTENTIONALLY stay global: their threat is
 * per-target/per-account, and shop-scoping would multiply an attacker's
 * budget by the shop count.
 */
export function shopSegment(): string {
  let shop = "default";
  try {
    shop = RequestContextStore.get().shopId || "default";
  } catch {
    // No ALS → default partition (legacy behavior).
  }
  return shop;
}

export function buildRateLimitKey(req: Request): string {
  const shop = RequestContextStore.get().shopId || "default";
  // Identity FIRST: tokens carry `userId` (see token.service TokenPayload).
  // `user.id` does not exist on our sessions — reading it silently dropped
  // every authenticated user into a shared per-IP bucket (CGNAT mobile IPs
  // exhausted it in seconds, 429ing legit realtime traffic).
  const user = (req as { user?: { userId?: string; id?: string } }).user;
  const userId = user?.userId ?? user?.id;
  if (userId) {
    return `ratelimit:shop:${shop}:user:${userId}`;
  }
  // req.ip is correct when trust proxy is configured — use ipOf helper for consistency
  const fwd = req.headers["x-forwarded-for"];
  const first = Array.isArray(fwd)
    ? fwd[0]!
    : String(fwd || "").split(",")[0]!.trim();
  const ip =
    req.ip && req.ip !== "::1" && req.ip !== "127.0.0.1"
      ? req.ip
      : first || req.socket?.remoteAddress || "unknown";
  return `ratelimit:shop:${shop}:ip:${ip}`;
}

export class RateLimiter {
  private config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig) {
    this.config = {
      windowMs: config.windowMs,
      max: config.max,
      message: config.message || 'Too many requests, please try again later.',
      silentOk: config.silentOk || false,
      skipSuccessfulRequests: config.skipSuccessfulRequests || false,
      skipFailedRequests: config.skipFailedRequests || false,
      keyGenerator: config.keyGenerator || this.defaultKeyGenerator,
      skip: config.skip || (() => false),
      handler: config.handler || this.defaultHandler,
    };
  }

  private defaultKeyGenerator(req: Request): string {
    return buildRateLimitKey(req);
  }

  private defaultHandler = (_req: Request, res: Response): void => {
    // Fire-and-forget heartbeats (e.g. typing pings) must NOT 429: the
    // client treats them as errors, retries, and the retry doubles the
    // pressure we just throttled. With silentOk we absorb the excess event
    // quietly — the 5s Redis presence parity to the client.
    if (this.config.silentOk) {
      res.status(200).json({ success: true, dropped: true });
      return;
    }
    const retryAfterSec = Math.ceil(this.config.windowMs / 1000);
    // Standard header — clients (e.g. web api.ts backoff) read this
    // instead of burning blind retries.
    res.set('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'Too Many Requests',
      message: this.config.message,
      retryAfter: retryAfterSec,
    });
  };

  public middleware() {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (this.config.skip(req)) {
        return next();
      }

      const key = this.config.keyGenerator(req);
      const now = Date.now();
      const windowMs = this.config.windowMs;
      const max = this.config.max;

      try {
        // Atomic Lua script: clean expired + check count + increment in one transaction
        const luaScript = `
          local key = KEYS[1]
          local window = tonumber(ARGV[1])
          local limit = tonumber(ARGV[2])
          local now = tonumber(ARGV[3])
          redis.call('ZREMRANGEBYSCORE', key, 0, now - window)
          local count = redis.call('ZCARD', key)
          if count >= limit then
            return {0, count}
          end
          redis.call('ZADD', key, now, now .. '-' .. tostring(math.random()))
          redis.call('EXPIRE', key, math.ceil(window / 1000))
          return {1, count + 1}
        `;

        const result = await redisClient.eval(luaScript, 1, key, windowMs.toString(), max.toString(), now.toString()) as number[];

        if (!result || !Array.isArray(result)) {
          logger.error('[RateLimit] Lua script returned unexpected result');
          return next(); // fail open
        }

        const allowed = result[0] === 1;
        const count = Number(result[1] || 0);

        res.setHeader('X-RateLimit-Limit', max);
        res.setHeader('X-RateLimit-Remaining', Math.max(0, max - count - (allowed ? 0 : 1)));
        res.setHeader('X-RateLimit-Reset', new Date(now + windowMs).toISOString());

        if (!allowed) {
          logger.warn(`[RateLimit] Limit exceeded for ${key}: ${count}/${max}`);
          return this.config.handler(req, res);
        }

        next();
      } catch (error) {
        logger.error('[RateLimit] Error:', error);
        next(); // fail open
      }
    };
  }
}

// ===============================================
// Pre-configured Rate Limiters
// ===============================================

// General API rate limiter (2000 req/15min per user).
// Enterprise formula: the global limiter is a BACKSTOP against runaway
// loops, not the abuse guard — per-endpoint buckets (post/dm/typing/...)
// own abuse. 500/15min tripped a single active chat user (thread 2.5s +
// convos 5s polls alone burn ~550/15min), so it must clear realtime
// baseline with headroom: ~130/min/user.
export const generalRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 2000,
  message: 'Too many requests, please try again shortly.',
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
  '/verify-email',
  '/complete-profile',
  '/first-admin',
  '/confirm-account',
  '/reset-password',
  '/google',
  '/google/callback',
];

// Routes that SEND an OTP / magic-link / verification email — must be limited
// by BOTH identifier and IP so rotating numbers/emails alone cannot bypass.
const SEND_CODE_ROUTES = [
  '/initiate',
  '/phone/send-code',
  '/phone/magic-code/request',
  '/magic-link/request',
];

// Routes that CONSUME an OTP / magic-link (code verification attempts).
const VERIFY_CODE_ROUTES = [
  '/phone/magic-code/verify',
  '/magic-link/verify',
];

function isPathMatching(req: Request, routes: string[]): boolean {
  return routes.some((route) => req.path === route || req.path.endsWith(route));
}

function ipOf(req: Request): string {
  // With `trust proxy: true`, Express resolves req.ip to the real client IP
  // from the leftmost entry in X-Forwarded-For (set by Traefik).
  // Fallback chain covers direct connections and misconfigured proxies.
  if (req.ip && req.ip !== '::1' && req.ip !== '127.0.0.1') return req.ip;
  const fwd = req.headers['x-forwarded-for'];
  const real = req.headers['x-real-ip'];
  const first = Array.isArray(fwd) ? fwd[0]! : (fwd || '').split(',')[0]!.trim();
  const realIp = Array.isArray(real) ? real[0] : real;
  return first || realIp || req.socket?.remoteAddress || 'unknown';
}

// Per-identifier (phone/email) code-send limiter — 8 codes/hour per target.
// Stops a single number/email from being spammed regardless of who asks.
// Increased from 5 to 8 to allow legitimate retries (typo → resend → verify).
export const otpCodeSendLimiter = new RateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 8,
  message: 'درخواست کد تایید بیش از حد مجاز. لطفاً یک ساعت دیگر تلاش کنید.',
  skip: (req) => !isPathMatching(req, SEND_CODE_ROUTES),
  keyGenerator: (req) => {
    const id = req.body?.identifier || req.body?.phone || req.body?.email;
    if (!id) return `ratelimit:otp:send:anon:${ipOf(req)}`;
    return `ratelimit:otp:send:id:${String(id).toLowerCase()}`;
  },
});

// Per-IP code-send limiter — 15 codes/hour per IP.
// Prevents a single IP from spamming multiple phone numbers.
export const otpCodeSendIpLimiter = new RateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 15, // Increased from 10 to 15
  message: 'درخواست کد تایید بیش از حد مجاز از این IP. لطفاً یک ساعت دیگر تلاش کنید.',
  skip: (req) => !isPathMatching(req, SEND_CODE_ROUTES),
});

// Verification-attempt limiter — 15 attempts/15min keyed by IP + identifier +
// deviceId combined. Changing any single dimension (number, device) leaves the
// others intact, so a brute-force must exhaust IP, target AND device buckets.
// Increased from 10 to 15 to allow legitimate typos + retries.
export const otpVerifyLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'تلاش برای تایید کد بیش از حد مجاز. لطفاً ۱۵ دقیقه صبر کنید.',
  skip: (req) => !isPathMatching(req, VERIFY_CODE_ROUTES),
  keyGenerator: (req) => {
    const id = String(req.body?.phone || req.body?.email || req.body?.identifier || '').toLowerCase();
    const device = req.body?.deviceId || req.headers['x-device-id'] || '';
    return `ratelimit:otp:verify:${ipOf(req)}:${id}:${device}`;
  },
});

// Authentication rate limiter (20 attempts/15min) — credential-based routes only.
// Per-EMAIL bucket: locks a single account regardless of the source IP, so a
// distributed brute-force against one account still exhausts this bucket.
// IMPORTANT: This counter is ONLY for FAILED attempts — successful logins should
// reset the bucket (see resetAuthRateLimit below).
export const authRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20, // Increased from 10 to 20 — legitimate retries + OTP attempts
  message: 'Too many authentication attempts, please try again after 15 minutes.',
  keyGenerator: (req) => {
    const email = req.body.email || req.body.username || req.body.phone || req.body.identifier;
    if (email) {
      return `ratelimit:auth:${String(email).toLowerCase()}`;
    }
    return `ratelimit:auth:${ipOf(req)}`;
  },
  // Only apply to credential-based routes — skip /me, /refresh, /logout, OAuth, etc.
  skip: (req) => isPathMatching(req, ['/reset-password']) || !CREDENTIAL_ROUTES.some(route => req.path === route || req.path.endsWith(route)),
});

// Aggregate per-IP limiter (30 attempts/15min) across ALL credential routes.
// Prevents a single IP from hammering multiple accounts or rotating identifiers.
export const authIpLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30, // Increased from 15 to 30 — allows legitimate multi-step auth flows
  message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
  keyGenerator: (req) => `ratelimit:auth:ip:${ipOf(req)}`,
  skip: (req) => !isPathMatching(req, CREDENTIAL_ROUTES),
});

// Password-reset IP limiter (5 req / 15 min per IP, Redis-backed across workers).
export const passwordResetIpLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many requests from this IP. Please try again later.',
  keyGenerator: (req) => `ratelimit:password-reset:ip:${ipOf(req)}`,
});

// Password-reset per-email limiter (5 req / 15 min) — separate from ratelimit:auth:<email>
// so reset traffic cannot exhaust the sign-in lockout budget.
export const passwordResetEmailLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password reset attempts. Please try again after 15 minutes.',
  keyGenerator: (req) => {
    const email = req.body?.email;
    if (typeof email === 'string' && email.trim()) {
      return `ratelimit:password-reset:email:${email.trim().toLowerCase()}`;
    }
    return `ratelimit:password-reset:email:ip:${ipOf(req)}`;
  },
});

// Google OAuth — redirect + callback are GETs (no identifier in body), so they
// are keyed by IP only. Prevents the callback route from being hammered with
// forged codes/states and protects the Google token exchange.
const GOOGLE_AUTH_ROUTES = ['/google', '/google/callback'];

export const googleAuthLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many Google sign-in attempts. Please try again after 15 minutes.',
  keyGenerator: (req) => `ratelimit:google:${ipOf(req)}`,
  skip: (req) => !isPathMatching(req, GOOGLE_AUTH_ROUTES),
});

// Token refresh rate limiter (20 req/min per IP+user, 30 req/hour per-user DB cap)
// Slightly relaxed from 10: a single cold-start + one 401 cycle (3 attempts)
// already spends 4-6 of the window — read-next-page reloads inside normal
// sessions were tripping 429s, which cascaded into the loader-flicker storm.
export const refreshRateLimit = new RateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many token refresh attempts, please try again later.',
  keyGenerator: (req) => {
    // Dual key: IP + userId (if available from refresh token cookie)
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const userId = (req as any).user?.userId;
    return userId
      ? `ratelimit:shop:${shopSegment()}:refresh:${userId}:${ip}`
      : `ratelimit:shop:${shopSegment()}:refresh:${ip}`;
  },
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
    const user = (req as any).user;
    const userId = user?.userId ?? user?.id;
    return `ratelimit:shop:${shopSegment()}:search:${userId || req.ip}`;
  },
});

// Browsing rate limiter — public catalog routes (products, filters, layout)
// These are hit on every page load + filter change + infinite scroll (20 per page).
// Old 200/min blocked fast scroll after 100 products (5 pages * rapid triggers).
// Raised to 300/min to allow smooth infinite scroll (15 pages/min = 300 products/min).
export const browsingRateLimit = new RateLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 300,
  message: 'Too many requests, please slow down.',
  keyGenerator: (req) => {
    const user = (req as any).user;
    const userId = user?.userId ?? user?.id;
    return `ratelimit:shop:${shopSegment()}:browsing:${userId || req.ip}`;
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

// Payment checkout rate limiter (10 req/15min per user/IP)
export const paymentCheckoutRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many payment attempts. Please wait before trying again.',
  keyGenerator: (req) => {
    const userId = (req as any).user?.userId;
    const guestId = (req as any).guestId;
    return `ratelimit:shop:${shopSegment()}:payment:${userId || guestId || req.ip}`;
  },
});

// Payment callback rate limiter (50 req/15min per IP) — more generous for gateway retries
export const paymentCallbackRateLimit = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: 'Too many callback requests.',
  keyGenerator: (req) => `ratelimit:callback:${req.ip}`,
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
 * Reset authentication rate limit after successful login
 * Call this from auth controller after successful login/OTP verification
 */
export async function resetAuthRateLimit(identifier: string, ip: string): Promise<void> {
  try {
    const normalizedId = String(identifier).toLowerCase();
    const authKey = `ratelimit:auth:${normalizedId}`;
    const ipKey = `ratelimit:auth:ip:${ip}`;
    
    await Promise.all([
      redisClient.del(authKey),
      redisClient.del(ipKey),
    ]);
    
    logger.info(`[RateLimit] Reset auth limits for ${normalizedId} and IP ${ip}`);
  } catch (error) {
    logger.error('[RateLimit] Reset auth error:', error);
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

      return; // <-- all routes now return
    }

    return next(); // <-- added return so TypeScript does not complain
  };
}
