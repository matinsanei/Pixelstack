import redisClient from '../../config/redis.js';
import { logger } from '../../utils/logger.js';

const DEFAULT_TTL = 300; // 5 minutes

/**
 * Cache service using Redis for caching database results
 */
export class CacheService {
  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await redisClient.get(key);
      if (!value) return null;
      return JSON.parse(value) as T;
    } catch (error) {
      logger.warn(`[Cache] GET failed for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set value in cache with TTL
   */
  async set(key: string, value: unknown, ttl: number = DEFAULT_TTL): Promise<void> {
    try {
      await redisClient.set(key, JSON.stringify(value), { EX: ttl });
    } catch (error) {
      logger.warn(`[Cache] SET failed for key ${key}:`, error);
    }
  }

  /**
   * Delete value from cache
   */
  async del(key: string): Promise<void> {
    try {
      await redisClient.del(key);
    } catch (error) {
      logger.warn(`[Cache] DEL failed for key ${key}:`, error);
    }
  }

  /**
   * Delete multiple keys matching a pattern using SCAN (non-blocking)
   */
  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keys: string[] = [];
      for await (const key of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
        keys.push(key);
      }
      if (keys.length > 0) {
        await redisClient.del(keys);
      }
    } catch (error) {
      logger.warn(`[Cache] INVALIDATE_PATTERN failed for ${pattern}:`, error);
    }
  }

  /**
   * Get or set cache with a factory function
   */
  async getOrSet<T>(key: string, factory: () => Promise<T>, ttl: number = DEFAULT_TTL): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const value = await factory();
    await this.set(key, value, ttl);
    return value;
  }
}

export const cacheService = new CacheService();
