import { Redis as RedisClient } from 'ioredis';
import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';
import { RequestContextStore } from '../core/request-context.js';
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
// L2: Redis Configuration (Sentinel or Direct)
// ===============================================
const RAW_SENTINEL_HOSTS = process.env.REDIS_SENTINEL_HOSTS;
const USE_SENTINEL = RAW_SENTINEL_HOSTS && RAW_SENTINEL_HOSTS.trim().length > 0;

const redisPassword = process.env.REDIS_PASSWORD || undefined;
const redisHost = process.env.REDIS_HOST || 'localhost';
const redisPort = parseInt(process.env.REDIS_PORT || '6379');

const sentinelConfig = USE_SENTINEL
  ? {
      sentinels: [
        { host: process.env.REDIS_SENTINEL_1_HOST || 'redis-sentinel-1', port: 26379 },
        { host: process.env.REDIS_SENTINEL_2_HOST || 'redis-sentinel-2', port: 26379 },
        { host: process.env.REDIS_SENTINEL_3_HOST || 'redis-sentinel-3', port: 26379 },
      ],
      name: 'mymaster',
      password: redisPassword,
      sentinelPassword: redisPassword,
      db: 0,
      retryStrategy(times: number) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      reconnectOnError(err: Error) {
        return err.message.includes('READONLY');
      },
      sentinelRetryStrategy(times: number) {
        return Math.min(times * 10, 1000);
      },
      connectTimeout: 10000,
      keepAlive: 30000,
      enableOfflineQueue: true,
      maxRetriesPerRequest: 3,
    }
  : {
      host: redisHost,
      port: redisPort,
      password: redisPassword,
      db: 0,
      retryStrategy(times: number) {
        if (times > 5) return null;
        return Math.min(times * 50, 1000);
      },
      connectTimeout: 5000,
      enableOfflineQueue: true,
      maxRetriesPerRequest: 3,
    };

// ===============================================
// Redis Sentinel Client
// ===============================================
export const redisClient = new RedisClient(sentinelConfig);

// ===============================================
// Auth Redis Client (separate capacity)
// ===============================================
// Cooldowns, OTP codes and token revocations must not compete with general
// cache entries for memory: under cache pressure a rejected auth write used to
// turn into a sign-in failure. When REDIS_AUTH_URL is set, auth keys live on a
// dedicated server. Without it the main client is reused, so behaviour is
// unchanged on single-Redis deployments.
const authRedisUrl = process.env.REDIS_AUTH_URL;

export const authRedisClient: RedisClient = authRedisUrl
  ? new RedisClient(authRedisUrl, {
      connectTimeout: 5000,
      enableOfflineQueue: true,
      maxRetriesPerRequest: 3,
      // Bound every command (not just connection setup): a stalled auth Redis
      // with an open socket must reject pending commands so OTP/revocation
      // paths can fall back instead of waiting forever. Main Redis stays on
      // its own config and remains usable when only auth Redis stalls.
      commandTimeout: 2000,
    })
  : redisClient;

if (authRedisUrl) {
  authRedisClient.on('connect', () => {
    console.log('✅ [Redis] Connected to the dedicated auth Redis');
  });
  authRedisClient.on('error', (err: Error) => {
    console.error('❌ [Redis] Auth Redis error:', err.message);
  });

  // commandTimeout rejects pending promises but leaves a stalled socket open.
  // Probe the connection and drop it when a ping does not answer, so ioredis
  // reconnects and pending commands fail fast instead of queueing forever.
  const AUTH_REDIS_PROBE_MS = 5000;
  const AUTH_REDIS_PING_TIMEOUT_MS = 2000;
  const authRedisWatchdog = setInterval(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ping = authRedisClient.ping();
    ping.catch(() => {});
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('auth redis ping timeout')),
        AUTH_REDIS_PING_TIMEOUT_MS,
      );
    });
    Promise.race([ping, timeout])
      .then(() => { if (timer) clearTimeout(timer); })
      .catch((err: Error) => {
        console.error('❌ [Redis] Auth Redis unresponsive, resetting socket:', err.message);
        try {
          authRedisClient.disconnect(true);
        } catch {}
      });
  }, AUTH_REDIS_PROBE_MS);
  authRedisWatchdog.unref?.();
}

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
const EXPLICIT_NAMESPACE_RE = /^(px|art|payment|global):/;

/**
 * Namespace a cache key/pattern by the active tenant (`shopId`) so L1/L2 cache
 * entries never leak across tenants or products.
 */
export function scopeCacheKey(key: string): string {
  if (EXPLICIT_NAMESPACE_RE.test(key)) return key;
  const shopId = RequestContextStore.get().shopId || 'default';
  return `px:${shopId}:${key}`;
}

export class CacheService {
  /**
   * Get from cache (L1 → L2 → DB)
   */
  async get<T>(rawKey: string): Promise<T | null> {
    const key = scopeCacheKey(rawKey);
    // L1: Check memory cache first
    const memCached = memoryCache.get<T>(key);
    if (memCached !== undefined) {
      logger.debug(`[Cache] L1 HIT: ${key}`);
      updateCacheHitRate(true);
      trackCacheOperation('get', 'hit');
      return memCached;
    }

    // L2: Check Redis
    try {
      const redisCached = await redisReplicaClient.get(key);
      if (redisCached) {
        logger.debug(`[Cache] L2 HIT: ${key}`);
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

    logger.debug(`[Cache] MISS: ${key}`);
    updateCacheHitRate(false);
    trackCacheOperation('get', 'miss');
    return null;
  }

  /**
   * Set in cache (L1 + L2)
   */
  async set<T>(rawKey: string, value: T, ttl: number = 600): Promise<void> {
    const key = scopeCacheKey(rawKey);
    try {
      const memTTL = Math.min(ttl, 60);
      memoryCache.set(key, value, memTTL);
      await redisClient.setex(key, ttl, JSON.stringify(value));
      trackCacheOperation('set', 'success');
      logger.debug(`[Cache] SET: ${key} (TTL: ${ttl}s)`);
    } catch (error) {
      trackError('cache', 'error', error as Error);
      console.error(`[Cache] SET ERROR: ${key}`, error);
    }
  }

  async del(rawKey: string): Promise<void> {
    const key = scopeCacheKey(rawKey);
    try {
      memoryCache.del(key);
      await redisClient.del(key);
      trackCacheOperation('del', 'success');
      logger.debug(`[Cache] DEL: ${key}`);
    } catch (error) {
      trackError('cache', 'error', error as Error);
      console.error(`[Cache] DEL ERROR: ${key}`, error);
    }
  }

  /**
   * Invalidate cache by pattern (non-blocking SCAN)
   */
  async invalidatePattern(rawPattern: string): Promise<void> {
    const pattern = scopeCacheKey(rawPattern);
    try {
      // L1: Delete only matching keys (not flushAll — prevents cache stampede)
      // Escape regex special chars except * (wildcard), then convert * to .*
      const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
      const regex = new RegExp('^' + escaped + '$');
      const allL1Keys = memoryCache.keys();
      let l1Deleted = 0;
      for (const key of allL1Keys) {
        if (regex.test(key)) {
          memoryCache.del(key);
          l1Deleted++;
        }
      }

      // L2: Delete by pattern using SCAN (non-blocking, safe at scale)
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

      if (totalDeleted > 0) logger.info(`[Cache] INVALIDATED: ${pattern} (${totalDeleted} keys)`);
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
    const lockToken = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    // Try to acquire lock
    for (let i = 0; i < lockRetries; i++) {
      const acquired = await redisClient.set(lockKey, lockToken, 'EX', lockTTL, 'NX');
      
      if (acquired === 'OK') {
        try {
          // We have the lock, fetch data
          logger.debug(`[Cache] LOCK ACQUIRED: ${key}`);
          const data = await fetchFn();
          await this.set(key, data, ttl);
          return data;
        } finally {
          // Release lock only if we still own it (atomic via Lua)
          const releaseLua = `
            if redis.call("get", KEYS[1]) == ARGV[1] then
              return redis.call("del", KEYS[1])
            else
              return 0
            end
          `;
          await redisClient.eval(releaseLua, 1, lockKey, lockToken);
          logger.debug(`[Cache] LOCK RELEASED: ${key}`);
        }
      }

      // Lock not acquired, wait and retry
      logger.debug(`[Cache] LOCK WAIT: ${key} (attempt ${i + 1})`);
      await new Promise(resolve => setTimeout(resolve, 100 * (i + 1)));
      
      // Check if data is now in cache
      const nowCached = await this.get<T>(key);
      if (nowCached !== null) {
        return nowCached;
      }
    }

    // Fallback: fetch without lock (should be rare)
    logger.warn(`[Cache] LOCK TIMEOUT: ${key}, fetching without lock`);
    return fetchFn();
  }

  /**
   * Warm cache with data
   */
  async warmCache<T>(key: string, fetchFn: () => Promise<T>, ttl: number = 600): Promise<void> {
    try {
      logger.debug(`[Cache] WARMING: ${key}`);
      const data = await fetchFn();
      await this.set(key, data, ttl);
      logger.debug(`[Cache] WARMED: ${key}`);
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
