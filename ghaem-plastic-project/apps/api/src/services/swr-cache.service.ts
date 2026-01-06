/**
 * Stale-While-Revalidate (SWR) Cache Service
 * Purpose: بهبود user experience با نمایش stale data و update در background
 */

import { multiTierGet, multiTierSet } from './multi-tier-cache.service.js';
import { redisClient } from '../config/redis-sentinel.js';
import { logger } from '../utils/logger.js';

/**
 * SWR Cache Options
 */
interface SWROptions {
  ttl: number;                    // Time-to-live for fresh data
  staleTime: number;              // Time data is considered stale but usable
  revalidateOnFocus?: boolean;    // Revalidate when window gains focus
  revalidateOnReconnect?: boolean;// Revalidate when reconnecting
  dedupingInterval?: number;      // Deduping interval in ms
}

/**
 * SWR Cache Entry
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  isStale: boolean;
}

/**
 * In-flight requests map (برای جلوگیری از duplicate requests)
 */
const inflightRequests = new Map<string, Promise<any>>();

/**
 * Get data با SWR pattern
 * 
 * @param key - Cache key
 * @param fetcher - Function برای fetch کردن fresh data
 * @param options - SWR options
 */
export async function swrGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: SWROptions
): Promise<T> {
  const { ttl, staleTime, dedupingInterval = 2000 } = options;
  const cacheKey = `swr:${key}`;
  const metaKey = `swr:meta:${key}`;

  try {
    // ✅ Check if there's an in-flight request
    const inflight = inflightRequests.get(cacheKey);
    if (inflight) {
      logger.debug(`⏳ Using in-flight request for: ${key}`);
      return await inflight;
    }

    // ✅ Try to get from cache
    const cached = await redisClient.get(cacheKey);
    const meta = await redisClient.get(metaKey);

    if (cached && meta) {
      const cacheEntry: CacheEntry<T> = JSON.parse(cached);
      const metadata = JSON.parse(meta);
      const age = Date.now() - metadata.timestamp;

      // ✅ Fresh data - return immediately
      if (age < ttl) {
        logger.debug(`✅ SWR Cache HIT (fresh): ${key}`);
        return cacheEntry.data;
      }

      // ✅ Stale but acceptable - return and revalidate in background
      if (age < staleTime) {
        logger.debug(`⚠️  SWR Cache HIT (stale): ${key} - revalidating in background`);
        
        // Return stale data immediately
        setImmediate(async () => {
          try {
            const freshData = await fetcher();
            await swrSet(key, freshData, options);
            logger.debug(`✅ Background revalidation completed for: ${key}`);
          } catch (error) {
            logger.error(`❌ Background revalidation failed for ${key}:`, error);
          }
        });

        return cacheEntry.data;
      }

      // ✅ Too stale - fetch fresh data but return stale as fallback if fetch fails
      logger.debug(`⏳ SWR Cache STALE: ${key} - fetching fresh data`);
      
      try {
        const freshData = await fetchWithDeduping(cacheKey, fetcher, dedupingInterval);
        await swrSet(key, freshData, options);
        return freshData;
      } catch (error) {
        logger.warn(`⚠️  Fetch failed, returning stale data for: ${key}`);
        return cacheEntry.data; // Fallback to stale data
      }
    }

    // ✅ Cache miss - fetch fresh data
    logger.debug(`❌ SWR Cache MISS: ${key} - fetching fresh data`);
    const freshData = await fetchWithDeduping(cacheKey, fetcher, dedupingInterval);
    await swrSet(key, freshData, options);
    return freshData;

  } catch (error) {
    logger.error(`❌ SWR get error for ${key}:`, error);
    
    // Last resort: try to fetch directly
    return await fetcher();
  }
}

/**
 * Set data با SWR pattern
 */
async function swrSet<T>(
  key: string,
  data: T,
  options: SWROptions
): Promise<void> {
  const { staleTime } = options;
  const cacheKey = `swr:${key}`;
  const metaKey = `swr:meta:${key}`;

  const cacheEntry: CacheEntry<T> = {
    data,
    timestamp: Date.now(),
    isStale: false,
  };

  const metadata = {
    timestamp: Date.now(),
  };

  // Store data و metadata با staleTime TTL
  await Promise.all([
    redisClient.setex(cacheKey, Math.ceil(staleTime / 1000), JSON.stringify(cacheEntry)),
    redisClient.setex(metaKey, Math.ceil(staleTime / 1000), JSON.stringify(metadata)),
  ]);
}

/**
 * Fetch با deduplication
 * جلوگیری از multiple concurrent requests برای یک key
 */
async function fetchWithDeduping<T>(
  key: string,
  fetcher: () => Promise<T>,
  dedupingInterval: number
): Promise<T> {
  // Check if there's already a request in flight
  const existing = inflightRequests.get(key);
  if (existing) {
    return await existing;
  }

  // Create new request
  const promise = fetcher();
  inflightRequests.set(key, promise);

  // Cleanup after deduping interval
  setTimeout(() => {
    inflightRequests.delete(key);
  }, dedupingInterval);

  try {
    const result = await promise;
    return result;
  } catch (error) {
    // Remove from in-flight on error
    inflightRequests.delete(key);
    throw error;
  }
}

/**
 * Invalidate SWR cache
 */
export async function swrInvalidate(key: string): Promise<void> {
  const cacheKey = `swr:${key}`;
  const metaKey = `swr:meta:${key}`;

  await Promise.all([
    redisClient.del(cacheKey),
    redisClient.del(metaKey),
  ]);

  // Also remove from in-flight
  inflightRequests.delete(cacheKey);

  logger.debug(`✅ SWR cache invalidated: ${key}`);
}

/**
 * Invalidate multiple keys by pattern
 */
export async function swrInvalidatePattern(pattern: string): Promise<number> {
  const keys = await redisClient.keys(`swr:${pattern}`);
  const metaKeys = await redisClient.keys(`swr:meta:${pattern}`);
  
  const allKeys = [...keys, ...metaKeys];
  
  if (allKeys.length > 0) {
    await redisClient.del(...allKeys);
  }

  logger.info(`✅ SWR invalidated ${allKeys.length} keys matching: ${pattern}`);
  return allKeys.length;
}

/**
 * Prefetch data (warm cache)
 */
export async function swrPrefetch<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: SWROptions
): Promise<void> {
  try {
    logger.debug(`🔥 SWR Prefetching: ${key}`);
    const data = await fetcher();
    await swrSet(key, data, options);
    logger.debug(`✅ SWR Prefetch completed: ${key}`);
  } catch (error) {
    logger.error(`❌ SWR Prefetch failed for ${key}:`, error);
  }
}

/**
 * Mutate cache (optimistic update)
 */
export async function swrMutate<T>(
  key: string,
  data: T | ((current: T) => T),
  options: {
    revalidate?: boolean;
    optimisticData?: T;
  } = {}
): Promise<void> {
  const { revalidate = true, optimisticData } = options;
  const cacheKey = `swr:${key}`;
  const metaKey = `swr:meta:${key}`;

  try {
    // If optimistic data provided, update cache immediately
    if (optimisticData) {
      const cacheEntry: CacheEntry<T> = {
        data: optimisticData,
        timestamp: Date.now(),
        isStale: false,
      };
      await redisClient.setex(cacheKey, 300, JSON.stringify(cacheEntry));
    }

    // If data is a function, apply it to current data
    if (typeof data === 'function') {
      const current = await redisClient.get(cacheKey);
      if (current) {
        const currentEntry: CacheEntry<T> = JSON.parse(current);
        const newData = (data as (current: T) => T)(currentEntry.data);
        
        const cacheEntry: CacheEntry<T> = {
          data: newData,
          timestamp: Date.now(),
          isStale: false,
        };
        await redisClient.setex(cacheKey, 300, JSON.stringify(cacheEntry));
      }
    } else {
      // Direct update
      const cacheEntry: CacheEntry<T> = {
        data,
        timestamp: Date.now(),
        isStale: false,
      };
      await redisClient.setex(cacheKey, 300, JSON.stringify(cacheEntry));
    }

    logger.debug(`✅ SWR cache mutated: ${key}`);
  } catch (error) {
    logger.error(`❌ SWR mutate error for ${key}:`, error);
    throw error;
  }
}

export default {
  swrGet,
  swrInvalidate,
  swrInvalidatePattern,
  swrPrefetch,
  swrMutate,
};
