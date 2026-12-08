/**
 * Multi-tier Caching Service
* Purpose: L1 (memory), L2 (Redis), L3 (database) caching
 */

import cluster from "cluster";
import { LRUCache } from "lru-cache";
import { redisClient } from "../services/cache.service.js";
import { logger } from "../utils/logger.js";

// ✅ L1 Cache: In-Memory LRU Cache
const L1_CACHE = new LRUCache<string, any>({
  max: 500, // Cap 500 items
  ttl: 1000 * 60 * 5, // 5-minute TTL
  updateAgeOnGet: true, // Update age when accessed
  updateAgeOnHas: false,
});

// ✅ Cache Statistics
interface CacheStats {
  l1Hits: number;
  l1Misses: number;
  l2Hits: number;
  l2Misses: number;
  l3Hits: number;
  totalRequests: number;
}

const cacheStats: CacheStats = {
  l1Hits: 0,
  l1Misses: 0,
  l2Hits: 0,
  l2Misses: 0,
  l3Hits: 0,
  totalRequests: 0,
};

/**
 * Multi-tier Cache Get
* Tries L1, then L2, then L3 (database)
 */
export async function multiTierGet<T>(
  key: string,
  databaseFetcher: () => Promise<T>,
  options: {
    l1TTL?: number; // L1 TTL in seconds
    l2TTL?: number; // L2 TTL in seconds
    skipL1?: boolean; // Skip L1 cache
    skipL2?: boolean; // Skip L2 cache
  } = {},
): Promise<T> {
  cacheStats.totalRequests++;

  const {
    l1TTL = 300, // 5 minutes
    l2TTL = 600, // 10 minutes
    skipL1 = false,
    skipL2 = false,
  } = options;

  try {
    // ✅ L1: Memory Cache
    if (!skipL1) {
      const l1Data = L1_CACHE.get(key);
      if (l1Data !== undefined) {
        cacheStats.l1Hits++;
        logger.debug(`✅ L1 Cache HIT: ${key}`);
        return l1Data;
      }
      cacheStats.l1Misses++;
    }

    // ✅ L2: Redis Cache
    if (!skipL2) {
      const l2Data = await redisClient.get(key);
      if (l2Data) {
        cacheStats.l2Hits++;
        logger.debug(`✅ L2 Cache HIT: ${key}`);

        const parsed = JSON.parse(l2Data);

        // Store in L1 for faster access next time
        if (!skipL1) {
          L1_CACHE.set(key, parsed, { ttl: l1TTL * 1000 });
        }

        return parsed;
      }
      cacheStats.l2Misses++;
    }

    // ✅ L3: Database (Cache Miss)
    logger.debug(`❌ Cache MISS: ${key}, fetching from database`);
    const dbData = await databaseFetcher();
    cacheStats.l3Hits++;

    // Store in L2 (Redis)
    if (!skipL2) {
      await redisClient.setex(key, l2TTL, JSON.stringify(dbData));
    }

    // Store in L1 (Memory)
    if (!skipL1) {
      L1_CACHE.set(key, dbData, { ttl: l1TTL * 1000 });
    }

    return dbData;
  } catch (error) {
    logger.error(`❌ Multi-tier cache error for key ${key}:`, error);

    // Fallback to database
    return await databaseFetcher();
  }
}

/**
 * Multi-tier Cache Set
 * Store in both L1 and L2
 */
export async function multiTierSet<T>(
  key: string,
  value: T,
  options: {
    l1TTL?: number;
    l2TTL?: number;
    skipL1?: boolean;
    skipL2?: boolean;
  } = {},
): Promise<void> {
  const { l1TTL = 300, l2TTL = 600, skipL1 = false, skipL2 = false } = options;

  try {
    // Set in L2 (Redis)
    if (!skipL2) {
      await redisClient.setex(key, l2TTL, JSON.stringify(value));
    }

    // Set in L1 (Memory)
    if (!skipL1) {
      L1_CACHE.set(key, value, { ttl: l1TTL * 1000 });
    }

    logger.debug(`✅ Multi-tier SET: ${key}`);
  } catch (error) {
    logger.error(`❌ Multi-tier set error for key ${key}:`, error);
    throw error;
  }
}

/**
 * Multi-tier Cache Delete
 * Remove from both layers
 */
export async function multiTierDelete(key: string): Promise<void> {
  try {
    // Delete from L1
    L1_CACHE.delete(key);

    // Delete from L2
    await redisClient.del(key);

    logger.debug(`✅ Multi-tier DELETE: ${key}`);
  } catch (error) {
    logger.error(`❌ Multi-tier delete error for key ${key}:`, error);
    throw error;
  }
}

/**
 * Invalidate cache by pattern
 * e.g. user:* clears every user cache entry
 */
export async function multiTierInvalidate(pattern: string): Promise<number> {
  try {
    let deletedCount = 0;

    // Clear from L1 (check all keys)
    for (const key of L1_CACHE.keys()) {
      if (key.match(new RegExp(pattern.replace("*", ".*")))) {
        L1_CACHE.delete(key);
        deletedCount++;
      }
    }

    // Clear from L2 (Redis) using SCAN
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redisClient.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        const deleted = await redisClient.del(...keys);
        deletedCount += deleted;
      }
    } while (cursor !== "0");

    logger.debug(
      `✅ Invalidated ${deletedCount} keys matching pattern: ${pattern}`,
    );
    return deletedCount;
  } catch (error) {
    logger.error(
      `❌ Multi-tier invalidate error for pattern ${pattern}:`,
      error,
    );
    throw error;
  }
}

/**
 * Clear all caches
 */
export async function multiTierClear(): Promise<void> {
  try {
    // Clear L1
    L1_CACHE.clear();

    // Clear L2 — only cache keys, NOT sessions/rate-limits
    const patterns = ["layout:*", "product*", "qcache:*", "cache:*"];
    for (const pattern of patterns) {
      let cursor = "0";
      do {
        const [nextCursor, keys] = await redisClient.scan(
          cursor,
          "MATCH",
          pattern,
          "COUNT",
          100,
        );
        cursor = nextCursor;
        if (keys.length > 0) await redisClient.del(...keys);
      } while (cursor !== "0");
    }

    logger.debug("✅ All caches cleared");
  } catch (error) {
    logger.error("❌ Error clearing caches:", error);
    throw error;
  }
}

/**
 * Get cache statistics
 */
export function getCacheStats() {
  const totalHits = cacheStats.l1Hits + cacheStats.l2Hits + cacheStats.l3Hits;
  const l1HitRate =
    cacheStats.totalRequests > 0
      ? (cacheStats.l1Hits / cacheStats.totalRequests) * 100
      : 0;
  const l2HitRate =
    cacheStats.totalRequests > 0
      ? (cacheStats.l2Hits / cacheStats.totalRequests) * 100
      : 0;
  const overallHitRate =
    cacheStats.totalRequests > 0
      ? ((cacheStats.l1Hits + cacheStats.l2Hits) / cacheStats.totalRequests) *
        100
      : 0;

  return {
    ...cacheStats,
    l1Size: L1_CACHE.size,
    l1MaxSize: L1_CACHE.max,
    l1HitRate: l1HitRate.toFixed(2) + "%",
    l2HitRate: l2HitRate.toFixed(2) + "%",
    overallHitRate: overallHitRate.toFixed(2) + "%",
    totalHits,
  };
}

/**
 * Reset cache statistics
 */
export function resetCacheStats() {
  cacheStats.l1Hits = 0;
  cacheStats.l1Misses = 0;
  cacheStats.l2Hits = 0;
  cacheStats.l2Misses = 0;
  cacheStats.l3Hits = 0;
  cacheStats.totalRequests = 0;
}

// ✅ Export stats periodically (for monitoring)
// Per-worker: the local L1 lives per cluster worker, so tag each block with a
// workerId, and log per-window deltas — cumulative counters across a mostly
// idle container print twice-identical blocks that read like a reporting bug.

let _prev = { ...cacheStats };
setInterval(() => {
  const stats = getCacheStats();
  const delta = {
    totalRequests: cacheStats.totalRequests - _prev.totalRequests,
    l1Hits: cacheStats.l1Hits - _prev.l1Hits,
    l2Hits: cacheStats.l2Hits - _prev.l2Hits,
    l2Misses: cacheStats.l2Misses - _prev.l2Misses,
    l3Hits: cacheStats.l3Hits - _prev.l3Hits,
  };
  _prev = { ...cacheStats };
  const deltaL1 = delta.l1Hits + delta.l2Hits;
  const deltaOverall =
    delta.totalRequests > 0
      ? ((deltaL1 / delta.totalRequests) * 100).toFixed(2) + "%"
      : "n/a";
  logger.debug("📊 Cache Stats:", {
    workerId: cluster.isWorker ? cluster.worker?.id : "master",
    pid: process.pid,
    window: "60s",
    delta,
    deltaOverallHitRate: deltaOverall,
    cumulative: stats,
  });
}, 60000); // Every minute
