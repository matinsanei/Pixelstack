/**
 * Cache Middleware
 * Purpose: Middleware برای استفاده از caching در controllers
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import { multiTierGet, multiTierSet } from '../services/multi-tier-cache.service.js';
import { swrGet } from '../services/swr-cache.service.js';
import { trackResponseTime, trackCacheError } from '../services/cache-monitoring.service.js';
import { getSmartTTL } from '../services/cache-invalidation.service.js';
import { RequestContextStore } from '../core/request-context.js';
import { logger } from '../utils/logger.js';

/**
 * Cache Options Interface
 */
export interface CacheOptions {
  ttl?: number;                    // Cache TTL (seconds)
  staleTime?: number;              // Stale time for SWR (seconds)
  keyPrefix?: string;              // Prefix برای cache key
  varyBy?: string[];               // Parameters برای generate کردن unique key
  condition?: (req: Request) => boolean;  // شرط برای enable/disable cache
  swr?: boolean;                   // استفاده از SWR pattern
}

/**
 * Generate cache key از request — ALWAYS shop-partitioned (Phase-1
 * multi-tenancy). Two shops requesting the same path MUST NOT share a cache
 * entry: `<prefix>:s:<shop>:<path>[:vary…]`. Entries cached under the old
 * unscoped shape are simply never read again (TTL expiry cleans them up;
 * expect a one-time miss storm on deploy, not incorrect data).
 *
 * Pure (of Express/ALS) and exported for unit tests.
 */
export function buildRouteCacheKey(
  path: string,
  query: Record<string, unknown>,
  headers: Record<string, unknown>,
  prefix: string = '',
  varyBy: string[] = [],
  shopId: string = 'default',
): string {
  const shop = String(shopId || 'default');
  const baseKey = `${prefix}:s:${shop}:${path}`;

  // اگر varyBy تعریف شده، از query params/headers استفاده کن
  if (varyBy.length > 0) {
    const params = varyBy
      .map(param => {
        // چک کردن query params
        if (query[param] !== undefined) {
          return `${param}=${query[param]}`;
        }
        // چک کردن headers
        const headerKey = Object.keys(headers).find(
          h => h.toLowerCase() === param.toLowerCase(),
        );
        if (headerKey && headers[headerKey] !== undefined) {
          return `${param}=${headers[headerKey]}`;
        }
        return null;
      })
      .filter(Boolean)
      .join(':');

    return params ? `${baseKey}:${params}` : baseKey;
  }

  // Default: استفاده از تمام query params
  const queryString = Object.keys(query)
    .sort()
    .map(key => `${key}=${query[key]}`)
    .join(':');

  return queryString ? `${baseKey}:${queryString}` : baseKey;
}

function generateCacheKey(
  req: Request,
  prefix: string = '',
  varyBy: string[] = []
): string {
  return buildRouteCacheKey(
    req.path,
    req.query as Record<string, unknown>,
    req.headers as Record<string, unknown>,
    prefix,
    varyBy,
    RequestContextStore.get().shopId || 'default',
  );
}

/**
 * Cache Middleware
 * استفاده در routes: app.get('/api/users', cacheMiddleware(), handler)
 */
export function cacheMiddleware(options: CacheOptions = {}): RequestHandler {
    const {
    ttl,
    staleTime = 60,
    keyPrefix = 'api',
    varyBy = [],
    condition,
    swr = false,
  } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    // فقط برای GET requests
    if (req.method !== 'GET') {
      return next();
    }
    
    // چک کردن condition
    if (condition && !condition(req)) {
      return next();
    }
    
    const startTime = Date.now();
    const cacheKey = generateCacheKey(req, keyPrefix, varyBy);
    // HTTP headers must be Latin-1 ASCII — query strings with Persian/Arabic
    // characters (e.g. /api/search/suggestions?q=لیوان) would otherwise throw
    // ERR_INVALID_CHAR and crash the request at response time.
    const headerCacheKey = encodeURIComponent(cacheKey);
    
    try {
      // سعی در دریافت از cache
      let cachedData;
      
      if (swr) {
        // استفاده از SWR pattern
        cachedData = await swrGet(
          cacheKey,
          async () => {
            // این callback فقط در صورت cache miss اجرا میشه
            // ما باید next() رو صدا بزنیم و response رو capture کنیم
            return null;
          },
          {
            ttl: ttl || getSmartTTL(cacheKey),
            staleTime: staleTime
          }
        );
      } else {
        // استفاده از multi-tier cache
        cachedData = await multiTierGet(
          cacheKey,
          async () => null, // No-op fetcher - we'll handle cache miss separately
          { skipL2: false }
        );
      }
      
      if (cachedData) {
        // Cache hit!
        const responseTime = Date.now() - startTime;
        trackResponseTime(responseTime);
        
        logger.debug(`✅ Cache hit: ${cacheKey} (${responseTime}ms)`);
        
        return res
          .set('X-Cache', 'HIT')
          .set('X-Cache-Key', headerCacheKey)
          .set('X-Response-Time', `${responseTime}ms`)
          .json(cachedData);
      }
      
            // Cache miss - ادامه به handler
      // Cache miss - continue to handler
      logger.debug(`❌ Cache miss: ${cacheKey}`);

      const originalJson = res.json.bind(res);

      res.json = function(data: any) {
        // هرگز پاسخ‌های خطا را کش نکن — وگرنه بدنه‌ی 500 با status 200 سرو می‌شود
        if (res.statusCode >= 400) {
          return originalJson(data);
        }

        const cacheTTL = ttl || getSmartTTL(cacheKey, data);
        const responseTime = Date.now() - startTime;

        // ⚡ headerها رو قبل از ارسال تنظیم کن
        res.set('X-Cache', 'MISS')
          .set('X-Cache-Key', headerCacheKey)
          .set('X-Response-Time', `${responseTime}ms`);

        // ⚡ ذخیره در کش (در پس‌زمینه، بدون await)
        multiTierSet(cacheKey, data, { l1TTL: cacheTTL, l2TTL: cacheTTL })
          .then(() => {
            trackResponseTime(responseTime);
            logger.debug(`💾 Cached: ${cacheKey} (TTL: ${cacheTTL}s, ${responseTime}ms)`);
          })
          .catch(err => {
            trackCacheError();
            logger.error(`❌ Cache set failed for ${cacheKey}:`, err);
          });

        // ⚡ حالا پاسخ اصلی رو بفرست (دیگه header set نمیکنیم)
        return originalJson(data);
      };

      next();
      
    } catch (error) {
      trackCacheError();
      logger.error(`❌ Cache middleware error for ${cacheKey}:`, error);
      
      // در صورت خطا، ادامه بدون cache
      next();
    }
  };
}

/**
 * Cache Bypass Middleware
 * برای bypass کردن cache با query param: ?nocache=1
 */
export function cacheBypassMiddleware(req: Request, res: Response, next: NextFunction) {
  if (req.query.nocache === '1' || req.headers['x-no-cache'] === 'true') {
    res.set('X-Cache', 'BYPASS');
    logger.debug(`🚫 Cache bypass: ${req.path}`);
  }
  next();
}

/**
 * Cache Headers Middleware
 * اضافه کردن cache headers به response
 */
export function cacheHeadersMiddleware(maxAge: number = 300) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET') {
      res.set('Cache-Control', `public, max-age=${maxAge}`);
      res.set('Vary', 'Accept-Encoding');
    }
    next();
  };
}

/**
 * Invalidate Cache Middleware
 * برای invalidate کردن cache بعد از POST/PUT/DELETE
 */
export function invalidateCacheMiddleware(patterns: string[] | ((req: Request) => string[])) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // اجرای handler اصلی
    const originalJson = res.json.bind(res);
    
    res.json = function(data: any) {
      // Invalidate cache بعد از successful response
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const patternsToInvalidate = typeof patterns === 'function' 
          ? patterns(req) 
          : patterns;
        
        Promise.all(
          patternsToInvalidate.map(async pattern => {
            const { invalidatePattern } = await import('../services/cache-invalidation.service.js');
            return invalidatePattern(pattern);
          })
        ).catch(err => {
          logger.error('❌ Cache invalidation failed:', err);
        });
      }
      
      return originalJson(data);
    };
    
    next();
  };
}

/**
 * Rate Limit با Cache
 * استفاده از Redis برای rate limiting
 */
export function rateLimitMiddleware(options: {
  maxRequests: number;
  windowMs: number;
  keyGenerator?: (req: Request) => string;
}) {
  const { maxRequests, windowMs, keyGenerator } = options;
  
  return async (req: any, res: any, next: any) => {
    try {
      const key = keyGenerator 
        ? keyGenerator(req) 
        : `ratelimit:${req.ip}`;
      
      const { redisClient } = await import('../config/redis-sentinel.js');
      
      // Increment counter
      const current = await redisClient.incr(key);
      
      // Set expiry در اولین request
      if (current === 1) {
        await redisClient.pexpire(key, windowMs);
      }
      
      // Check limit
      if (current > maxRequests) {
        return res.status(429).json({
          error: 'Too many requests',
          retryAfter: Math.ceil(windowMs / 1000),
        });
      }
      
      // Set rate limit headers
      res.set('X-RateLimit-Limit', maxRequests.toString());
      res.set('X-RateLimit-Remaining', Math.max(0, maxRequests - current).toString());
      
      next();
      
    } catch (error) {
      logger.error('❌ Rate limit middleware error:', error);
      // در صورت خطا، allow کن
      next();
    }
  };
}
