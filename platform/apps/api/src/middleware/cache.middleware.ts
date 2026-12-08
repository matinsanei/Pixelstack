/**
 * Cache Middleware
 * Purpose: middleware for using cache in controllers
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
  keyPrefix?: string;              // Cache key prefix
  varyBy?: string[];               // Parameters for generating the unique key
  condition?: (req: Request) => boolean;  // Condition to enable/disable the cache
  swr?: boolean;                   // SWR pattern usage
}

/**
 * Generate the cache key from the request — ALWAYS shop-partitioned (Phase-1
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

  // If varyBy is set, use the given query params/headers
  if (varyBy.length > 0) {
    const params = varyBy
      .map(param => {
        // Check query params
        if (query[param] !== undefined) {
          return `${param}=${query[param]}`;
        }
        // Check headers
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

  // Default: use all query params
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
 * Usage in routes: app.get('/api/users', cacheMiddleware(), handler)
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
    // GET requests only
    if (req.method !== 'GET') {
      return next();
    }
    
    // Check the condition
    if (condition && !condition(req)) {
      return next();
    }
    
    const startTime = Date.now();
    const cacheKey = generateCacheKey(req, keyPrefix, varyBy);
    // HTTP headers must be Latin-1 ASCII — query strings with Persian/Arabic
    // characters (e.g. /api/search/suggestions?q=glass) would otherwise throw
    // ERR_INVALID_CHAR and crash the request at response time.
    const headerCacheKey = encodeURIComponent(cacheKey);
    
    try {
      // Try the cache first
      let cachedData;
      
      if (swr) {
        // SWR pattern usage
        cachedData = await swrGet(
          cacheKey,
          async () => {
            // This callback only runs on a cache miss
            // We must call next() and capture the response
            return null;
          },
          {
            ttl: ttl || getSmartTTL(cacheKey),
            staleTime: staleTime
          }
        );
      } else {
        // Use the multi-tier cache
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
      
            // Cache miss - continue to the handler
      // Cache miss - continue to handler
      logger.debug(`❌ Cache miss: ${cacheKey}`);

      const originalJson = res.json.bind(res);

      res.json = function(data: any) {
        // Never cache error responses — otherwise a 500 body would be served with status 200
        if (res.statusCode >= 400) {
          return originalJson(data);
        }

        const cacheTTL = ttl || getSmartTTL(cacheKey, data);
        const responseTime = Date.now() - startTime;

        // Set headers before sending
        res.set('X-Cache', 'MISS')
          .set('X-Cache-Key', headerCacheKey)
          .set('X-Response-Time', `${responseTime}ms`);

        // Store in the cache (in the background, no await)
        multiTierSet(cacheKey, data, { l1TTL: cacheTTL, l2TTL: cacheTTL })
          .then(() => {
            trackResponseTime(responseTime);
            logger.debug(`💾 Cached: ${cacheKey} (TTL: ${cacheTTL}s, ${responseTime}ms)`);
          })
          .catch(err => {
            trackCacheError();
            logger.error(`❌ Cache set failed for ${cacheKey}:`, err);
          });

        // Now send the main response (no more header setting)
        return originalJson(data);
      };

      next();
      
    } catch (error) {
      trackCacheError();
      logger.error(`❌ Cache middleware error for ${cacheKey}:`, error);
      
      // On error, continue without the cache
      next();
    }
  };
}

/**
 * Cache Bypass Middleware
 * To bypass the cache via query param: ?nocache=1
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
 * Add cache headers to the response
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
 * To invalidate the cache after POST/PUT/DELETE
 */
export function invalidateCacheMiddleware(patterns: string[] | ((req: Request) => string[])) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Run the main handler
    const originalJson = res.json.bind(res);
    
    res.json = function(data: any) {
      // Invalidate the cache after a successful response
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
 * Rate limiting with cache
 * Using Redis for rate limiting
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
      
      // Set expiry on the first request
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
      // On error, allow the request
      next();
    }
  };
}
