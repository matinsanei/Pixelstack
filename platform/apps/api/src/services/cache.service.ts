import { Redis as RedisClient } from 'ioredis';
import NodeCache from 'node-cache';
import {
  updateCacheHitRate,
  trackCacheOperation,
  trackError,
  updateRedisConnectionStatus,
} from './metrics.service.js';

// ===============================================
// Multi-Tier Caching Service
// ===============================================
// L1: In-Memory Cache (Node-Cache) - Ultra Fast
// L2: Distributed Cache (Redis Sentinel) - Shared Across Instances
// L3: Database (PostgreSQL) - Source of Truth
// ===============================================

// ===============================================
// L1: In-Memory Cache Configuration
// ===============================================
const memoryCache = new NodeCache({
  stdTTL: 60, // 1 minute default TTL
  checkperiod: 120, // Check for expired keys every 2 minutes
  useClones: false, // Better performance, but be careful with mutations
  maxKeys: 10000, // Max 10k keys in memory
});

// ===============================================
// L2: Redis Sentinel Configuration
// ===============================================
const sentinelConfig = {
  sentinels: [
    { host: process.env.REDIS_SENTINEL_1_HOST || 'redis-sentinel-1', port: 26379 },
    { host: process.env.REDIS_SENTINEL_2_HOST || 'redis-sentinel-2', port: 26379 },
    { host: process.env.REDIS_SENTINEL_3_HOST || 'redis-sentinel-3', port: 26379 },
  ],
  name: 'mymaster', // Master name from sentinel.conf
  password: process.env.REDIS_PASSWORD || 'redis_secret_password',
  
  // Connection options
  sentinelPassword: process.env.REDIS_PASSWORD || 'redis_secret_password',
  db: 0,
  
  // Retry strategy
  retryStrategy(times: number) {
    const delay = Math.min(times * 50, 2000);
    console.log(`[Redis] Retry attempt ${times}, waiting ${delay}ms`);
    return delay;
  },
  
  // Reconnect on error
  reconnectOnError(err: Error) {
    const targetError = 'READONLY';
    if (err.message.includes(targetError)) {
      // Reconnect when master changes
      console.log('[Redis] Reconnecting due to READONLY error (master changed)');
      return true;
    }
    return false;
  },
  
  // Sentinel options
  sentinelRetryStrategy(times: number) {
    const delay = Math.min(times * 10, 1000);
    return delay;
  },
  
  // Connection timeout
  connectTimeout: 10000,
  
  // Enable keep-alive
  keepAlive: 30000,
  
  // Enable offline queue
  enableOfflineQueue: true,
  
  // Max retry time
  maxRetriesPerRequest: 3,
};

// ===============================================
// Redis Sentinel Client
// ===============================================
export const redisClient = new RedisClient(sentinelConfig);

// Event handlers
redisClient.on('connect', () => {
  console.log('✅ [Redis] Connected to Redis Sentinel cluster');
  updateRedisConnectionStatus('master', true);
});

redisClient.on('ready', () => {
  console.log('✅ [Redis] Redis Sentinel client ready');
});

// --- FIX: Added type annotation for 'err' ---
redisClient.on('error', (err: Error) => {
  console.error('❌ [Redis] Redis Sentinel error:', err.message);
  updateRedisConnectionStatus('master', false);
  trackError('cache', 'error', err);
});

redisClient.on('close', () => {
  console.log('⚠️  [Redis] Redis Sentinel connection closed');
  updateRedisConnectionStatus('master', false);
});

redisClient.on('reconnecting', () => {
  console.log('🔄 [Redis] Reconnecting to Redis Sentinel...');
});

redisClient.on('+switch-master', (master: any) => {
  console.log('🔀 [Redis] Master switched:', master);
});

// ===============================================
// Read-Only Replica Client (for read-heavy operations)
// ===============================================
// --- FIX: Removed invalid options 'role' and 'preferredSlaves' from constructor ---
// ioredis with Sentinel typically handles read/write splitting automatically.
// If you need explicit control or specific replica selection, it might require
// a different approach or direct configuration of the Sentinel itself.
export const redisReplicaClient = new RedisClient(sentinelConfig);
// Note: This uses the same sentinelConfig. If Sentinel is properly configured,
// ioredis should be able to route read commands to replicas.

// ===============================================
// Cache Service Class
// ===============================================
export class CacheService {
  /**
   * Get from cache (L1 → L2 → DB)
   */
  async get<T>(key: string): Promise<T | null> {
    // L1: Check memory cache first
    const memCached = memoryCache.get<T>(key);
    if (memCached !== undefined) {
      console.log(`[Cache] L1 HIT: ${key}`);
      updateCacheHitRate(true);
      trackCacheOperation('get', 'hit');
      return memCached;
    }

    // L2: Check Redis
    try {
      const redisCached = await redisReplicaClient.get(key);
      if (redisCached) {
        console.log(`[Cache] L2 HIT: ${key}`);
        updateCacheHitRate(true);
        trackCacheOperation('get', 'hit');
        const parsed = JSON.parse(redisCached) as T;
        memoryCache.set(key, parsed);
        return parsed;
      }
    } catch (error) {
      console.error(`[Cache] L2 ERROR: ${key}`, error);
      trackError('cache', 'error', error as Error);
    }

    console.log(`[Cache] MISS: ${key}`);
    updateCacheHitRate(false);
    trackCacheOperation('get', 'miss');
    return null;
  }

  /**
   * Set in cache (L1 + L2)
   */
  async set<T>(key: string, value: T, ttl: number = 600): Promise<void> {
    try {
      const memTTL = Math.min(ttl, 60);
      memoryCache.set(key, value, memTTL);
      await redisClient.setex(key, ttl, JSON.stringify(value));
      trackCacheOperation('set', 'success');
      console.log(`[Cache] SET: ${key} (TTL: ${ttl}s)`);
    } catch (error) {
      trackError('cache', 'error', error as Error);
      console.error(`[Cache] SET ERROR: ${key}`, error);
    }
  }

  async del(key: string): Promise<void> {
    try {
      memoryCache.del(key);
      await redisClient.del(key);
      trackCacheOperation('del', 'success');
      console.log(`[Cache] DEL: ${key}`);
    } catch (error) {
      trackError('cache', 'error', error as Error);
      console.error(`[Cache] DEL ERROR: ${key}`, error);
    }
  }

  /**
   * Invalidate cache by pattern
   */
  async invalidatePattern(pattern: string): Promise<void> {
    try {
      // L1: Clear all (no pattern support)
      memoryCache.flushAll();

      // L2: Delete by pattern
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
        console.log(`[Cache] INVALIDATED: ${pattern} (${keys.length} keys)`);
      }
    } catch (error) {
      console.error(`[Cache] INVALIDATE ERROR: ${pattern}`, error);
    }
  }

  /**
   * Cache with stampede prevention
   */
  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttl: number = 600,
    options: { lockTTL?: number; lockRetries?: number } = {}
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const lockKey = `lock:${key}`;
    const lockTTL = options.lockTTL || 10; // 10 seconds lock
    const lockRetries = options.lockRetries || 3;

    // Try to acquire lock
    for (let i = 0; i < lockRetries; i++) {
      const acquired = await redisClient.set(lockKey, '1', 'EX', lockTTL, 'NX');
      
      if (acquired === 'OK') {
        try {
          // We have the lock, fetch data
          console.log(`[Cache] LOCK ACQUIRED: ${key}`);
          const data = await fetchFn();
          await this.set(key, data, ttl);
          return data;
        } finally {
          // Release lock
          await redisClient.del(lockKey);
          console.log(`[Cache] LOCK RELEASED: ${key}`);
        }
      }

      // Lock not acquired, wait and retry
      console.log(`[Cache] LOCK WAIT: ${key} (attempt ${i + 1})`);
      await new Promise(resolve => setTimeout(resolve, 100 * (i + 1)));
      
      // Check if data is now in cache
      const nowCached = await this.get<T>(key);
      if (nowCached !== null) {
        return nowCached;
      }
    }

    // Fallback: fetch without lock (should be rare)
    console.log(`[Cache] LOCK TIMEOUT: ${key}, fetching without lock`);
    return fetchFn();
  }

  /**
   * Warm cache with data
   */
  async warmCache<T>(key: string, fetchFn: () => Promise<T>, ttl: number = 600): Promise<void> {
    try {
      console.log(`[Cache] WARMING: ${key}`);
      const data = await fetchFn();
      await this.set(key, data, ttl);
      console.log(`[Cache] WARMED: ${key}`);
    } catch (error) {
      console.error(`[Cache] WARM ERROR: ${key}`, error);
    }
  }

  /**
   * Get cache stats
   */
  getStats() {
    return {
      memory: {
        keys: memoryCache.keys().length,
        stats: memoryCache.getStats(),
      },
      redis: {
        status: redisClient.status,
      },
    };
  }

  /**
   * Flush all caches
   */
  async flushAll(): Promise<void> {
    memoryCache.flushAll();
    await redisClient.flushdb();
    console.log('[Cache] FLUSHED ALL');
  }
}

// ===============================================
// Export singleton instance
// ===============================================
export const cacheService = new CacheService();

// ===============================================
// Graceful shutdown
// ===============================================
process.on('SIGTERM', async () => {
  console.log('⚠️  [Redis] SIGTERM received, closing connections...');
  await redisClient.quit();
  await redisReplicaClient.quit();
  console.log('✅ [Redis] Connections closed');
});

process.on('SIGINT', async () => {
  console.log('⚠️  [Redis] SIGINT received, closing connections...');
  await redisClient.quit();
  await redisReplicaClient.quit();
  console.log('✅ [Redis] Connections closed');
  process.exit(0);
});
