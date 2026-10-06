/**
 * ==========================================
 * Query Result Caching Service
 * Enterprise-Grade Redis-based Query Cache
 * ==========================================
 * 
 * این سرویس نتایج queries رو cache میکنه و به صورت هوشمند invalidate میکنه
 */

import { redisClient } from '../config/redis-sentinel.js';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';
import crypto from 'crypto';

interface CacheOptions {
  ttl?: number;                    // Time to live (seconds)
  tags?: string[];                 // Tags برای cache invalidation
  useCompression?: boolean;        // Compress large results
  staleWhileRevalidate?: number;   // SWR time (seconds)
}

interface CacheMetadata {
  createdAt: number;
  expiresAt: number;
  tags: string[];
  size: number;
  hits: number;
}

/**
 * Generate cache key from query and params — ALWAYS shop-partitioned
 * (Phase-1 multi-tenancy). The shop is folded into the hashed params so
 * every current and future caller is isolated without code changes.
 * Invalidation tags stay global (a tag purge clears all shops — wasteful
 * but correct; per-shop tags are a Phase-2 optimization).
 */
function generateCacheKey(namespace: string, params: any): string {
  let shop = 'default';
  try {
    shop = RequestContextStore.get()?.shopId || 'default';
  } catch {
    // No ALS (scripts, early boot) → default partition (legacy behavior).
  }
  const scoped = { ...(params || {}), __shop: shop };
  const paramStr = JSON.stringify(scoped, Object.keys(scoped).sort());
  const hash = crypto.createHash('md5').update(paramStr).digest('hex');
  return `qcache:${namespace}:${hash}`;
}

/**
 * Compress data if it's large
 */
function maybeCompress(data: string, useCompression: boolean): string {
  if (!useCompression || data.length < 1024) {
    return data;
  }
  
  // Simple base64 encoding (در production از zlib استفاده کنید)
  return Buffer.from(data).toString('base64');
}

/**
 * Decompress data if needed
 */
function maybeDecompress(data: string, wasCompressed: boolean): string {
  if (!wasCompressed) {
    return data;
  }
  
  return Buffer.from(data, 'base64').toString('utf-8');
}

/**
 * Query Result Cache Service
 */
export class QueryCache {
  /**
   * Get cached query result
   */
  async get<T>(namespace: string, params: any): Promise<T | null> {
    try {
      const key = generateCacheKey(namespace, params);
      const metaKey = `${key}:meta`;
      
      // Get data and metadata
      const [data, meta] = await Promise.all([
        redisClient.get(key),
        redisClient.get(metaKey),
      ]);
      
      if (!data) {
        logger.debug(`[QueryCache] MISS: ${namespace}`);
        return null;
      }
      
      // Update hit counter
      if (meta) {
        const metadata: CacheMetadata = JSON.parse(meta);
        metadata.hits++;
        await redisClient.set(key, JSON.stringify(metadata), 'EX', Math.ceil((metadata.expiresAt - Date.now()) / 1000));  
      }
      
      logger.debug(`[QueryCache] HIT: ${namespace}`);
      
      // Decompress if needed
      const decompressed = maybeDecompress(data, false);
      return JSON.parse(decompressed);
      
    } catch (error) {
      logger.error(`[QueryCache] Error getting cache for ${namespace}:`, error);
      return null;
    }
  }
  
  /**
   * Set query result in cache
   */
  async set<T>(
    namespace: string,
    params: any,
    value: T,
    options: CacheOptions = {}
  ): Promise<void> {
    try {
      const {
        ttl = 600,
        tags = [],
        useCompression = false,
      } = options;
      
      const key = generateCacheKey(namespace, params);
      const metaKey = `${key}:meta`;
      
      // Serialize and compress data
      const serialized = JSON.stringify(value);
      const compressed = maybeCompress(serialized, useCompression);
      
      // Create metadata
      const metadata: CacheMetadata = {
        createdAt: Date.now(),
        expiresAt: Date.now() + (ttl * 1000),
        tags,
        size: compressed.length,
        hits: 0,
      };
      
      // Store data and metadata
      await Promise.all([
        redisClient.set(key, compressed, "EX", ttl),
        redisClient.set(metaKey, JSON.stringify(metadata), "EX", ttl),
      ]);
      
      // Add to tag sets for bulk invalidation
      if (tags.length > 0) {
        const pipeline = redisClient.multi();
        for (const tag of tags) {
          pipeline.sadd(`qcache:tag:${tag}`, key);
          pipeline.expire(`qcache:tag:${tag}`, ttl);
        }
        await pipeline.exec();
      }
      
      logger.debug(`[QueryCache] SET: ${namespace} (${compressed.length} bytes, ${tags.length} tags)`);
      
    } catch (error) {
      logger.error(`[QueryCache] Error setting cache for ${namespace}:`, error);
    }
  }
  
  /**
   * Get or execute query with caching
   */
  async getOrExecute<T>(
    namespace: string,
    params: any,
    executeFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    // Try cache first
    const cached = await this.get<T>(namespace, params);
    if (cached !== null) {
      return cached;
    }
    
    // Execute query
    const result = await executeFn();
    
    // Cache result
    await this.set(namespace, params, result, options);
    
    return result;
  }
  
  /**
   * Invalidate cache by namespace
   */
  async invalidate(namespace: string, params?: any): Promise<void> {
    try {
      if (params) {
        // Invalidate specific query
        const key = generateCacheKey(namespace, params);
        const metaKey = `${key}:meta`;
        await Promise.all([
          redisClient.del(key),
          redisClient.del(metaKey),
        ]);
        logger.debug(`[QueryCache] INVALIDATED: ${namespace} (specific)`);
      } else {
        // Invalidate all queries in namespace using SCAN
        const pattern = `qcache:${namespace}:*`;
        let cursor = '0';
        let totalDeleted = 0;
        do {
          const [nextCursor, keys] = await redisClient.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
          cursor = nextCursor;
          if (keys.length > 0) {
            await redisClient.del(...keys);
            totalDeleted += keys.length;
          }
        } while (cursor !== '0');
        
        if (totalDeleted > 0) {
          logger.debug(`[QueryCache] INVALIDATED: ${namespace} (${totalDeleted} keys)`);
        }
      }
    } catch (error) {
      logger.error(`[QueryCache] Error invalidating cache for ${namespace}:`, error);
    }
  }
  
  /**
   * Invalidate cache by tag
   */
  async invalidateByTag(tag: string): Promise<void> {
    try {
      const tagKey = `qcache:tag:${tag}`;
      const keys = await redisClient.smembers(tagKey);
      
      if (keys.length > 0) {
        // Delete all keys with this tag
        await redisClient.del(...keys);
        
        // Delete metadata keys
        const metaKeys = keys.map((k: string) => `${k}:meta`);
        await redisClient.del(...metaKeys);
        
        // Delete tag set
        await redisClient.del(tagKey);
        
        logger.debug(`[QueryCache] INVALIDATED TAG: ${tag} (${keys.length} keys)`);
      }
    } catch (error) {
      logger.error(`[QueryCache] Error invalidating tag ${tag}:`, error);
    }
  }
  
  /**
   * Invalidate multiple tags at once
   */
  async invalidateTags(tags: string[]): Promise<void> {
    await Promise.all(tags.map(tag => this.invalidateByTag(tag)));
  }
  
  /**
   * Clear all query cache
   */
  async clearAll(): Promise<void> {
    try {
      const pattern = 'qcache:*';
      let cursor = '0';
      let totalDeleted = 0;
      do {
        const [nextCursor, keys] = await redisClient.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await redisClient.del(...keys);
          totalDeleted += keys.length;
        }
      } while (cursor !== '0');
      
      logger.debug(`[QueryCache] CLEARED ALL (${totalDeleted} keys)`);
    } catch (error) {
      logger.error('[QueryCache] Error clearing all cache:', error);
    }
  }
  
  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    totalKeys: number;
    totalSize: number;
    namespaces: Record<string, number>;
    tags: Record<string, number>;
  }> {
    try {
      const pattern = 'qcache:*';
      const allKeys: string[] = [];
      let cursor = '0';
      do {
        const [nextCursor, keys] = await redisClient.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        allKeys.push(...keys);
      } while (cursor !== '0');
      
      const stats = {
        totalKeys: 0,
        totalSize: 0,
        namespaces: {} as Record<string, number>,
        tags: {} as Record<string, number>,
      };
      
      for (const key of allKeys) {
        if (key.includes(':meta')) continue;
        if (key.startsWith('qcache:tag:')) continue;
        
        stats.totalKeys++;
        
        // Get size
        const data = await redisClient.get(key);
        if (data) {
          stats.totalSize += data.length;
        }
        
        // Count by namespace
        const namespace = key.split(':')[1];
        if (namespace) {
          stats.namespaces[namespace] = (stats.namespaces[namespace] || 0) + 1;
        }
      }
      
      // Count tags
      const tagKeys = allKeys.filter((k: string) => k.startsWith('qcache:tag:'));
      for (const tagKey of tagKeys) {
        const tag = tagKey.replace('qcache:tag:', '');
        const count = await redisClient.scard(tagKey);
        stats.tags[tag] = count;
      }
      
      return stats;
      
    } catch (error) {
      logger.error('[QueryCache] Error getting stats:', error);
      return {
        totalKeys: 0,
        totalSize: 0,
        namespaces: {},
        tags: {},
      };
    }
  }
}

// Singleton instance
export const queryCache = new QueryCache();

/**
 * Helper function برای استفاده آسان
 */
export async function withQueryCache<T>(
  namespace: string,
  params: any,
  executeFn: () => Promise<T>,
  options: CacheOptions = {}
): Promise<T> {
  return queryCache.getOrExecute(namespace, params, executeFn, options);
}

/**
 * Decorator برای caching methods
 */
export function CachedQuery(namespace: string, options: CacheOptions = {}) {
  return function (
    _target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const params = { args };
      
      return queryCache.getOrExecute(
        `${namespace}:${propertyKey}`,
        params,
        () => originalMethod.apply(this, args),
        options
      );
    };

    return descriptor;
  };
}
