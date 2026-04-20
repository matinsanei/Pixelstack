/**
 * Stale-While-Revalidate (SWR) Cache Service
 * Purpose: Improve user experience by displaying stale data and updating in background
 */

import { 
  multiTierGet, 
  multiTierSet, 
  multiTierDelete, 
  multiTierInvalidate 
} from './multi-tier-cache.service.js';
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
 * In-flight requests map (to prevent duplicate requests)
 */
const inflightRequests = new Map<string, Promise<any>>();

/**
 * Get data with SWR pattern
 * 
 * @param key - Cache key
 * @param fetcher - Function to fetch fresh data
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

    // ✅ Try to get from cache using multi-tier
    const cached = await multiTierGet<CacheEntry<T>>(
      cacheKey,
      async () => { throw new Error('Cache miss'); },
      { skipL2: false }
    ).catch(() => null);
    
    const metadata = await multiTierGet<{ timestamp: number }>(
      metaKey,
      async () => { throw new Error('Cache miss'); },
      { skipL2: false }
    ).catch(() => null);

    if (cached && metadata) {
      const age = Date.now() - metadata.timestamp;

      // ✅ Fresh data - return immediately
      if (age < ttl) {
        logger.debug(`✅ SWR Cache HIT (fresh): ${key}`);
        return cached.data;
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

        return cached.data;
      }

      // ✅ Too stale - fetch fresh data but return stale as fallback if fetch fails
      logger.debug(`⏳ SWR Cache STALE: ${key} - fetching fresh data`);
      
      try {
        const freshData = await fetchWithDeduping(cacheKey, fetcher, dedupingInterval);
        await swrSet(key, freshData, options);
        return freshData;
      } catch (error) {
        logger.warn(`⚠️  Fetch failed, returning stale data for: ${key}`);
        return cached.data; // Fallback to stale data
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
 * Set data with SWR pattern using multi-tier cache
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

  // Store data and metadata using multi-tier cache with staleTime TTL
  await Promise.all([
    multiTierSet(cacheKey, cacheEntry, { l2TTL: Math.ceil(staleTime / 1000) }),
    multiTierSet(metaKey, metadata, { l2TTL: Math.ceil(staleTime / 1000) }),
  ]);
}

/**
 * Fetch with deduplication
 * Prevents multiple concurrent requests for the same key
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
    multiTierDelete(cacheKey),
    multiTierDelete(metaKey),
  ]);

  // Also remove from in-flight
  inflightRequests.delete(cacheKey);

  logger.debug(`✅ SWR cache invalidated: ${key}`);
}

/**
 * Invalidate multiple keys by pattern
 */
export async function swrInvalidatePattern(pattern: string): Promise<number> {
  const deletedCount = await multiTierInvalidate(`swr:${pattern}`);
  logger.info(`✅ SWR invalidated ${deletedCount} keys matching: ${pattern}`);
  return deletedCount;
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
  const { optimisticData } = options;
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
      await multiTierSet(cacheKey, cacheEntry, { l2TTL: 300 });
      await multiTierSet(metaKey, { timestamp: Date.now() }, { l2TTL: 300 });
    }

    // If data is a function, apply it to current data
    if (typeof data === 'function') {
      const current = await multiTierGet<CacheEntry<T>>(
        cacheKey,
        async () => { throw new Error('Cache miss'); },
        { skipL2: false }
      ).catch(() => null);
      
      if (current) {
        const newData = (data as (current: T) => T)(current.data);
        
        const cacheEntry: CacheEntry<T> = {
          data: newData,
          timestamp: Date.now(),
          isStale: false,
        };
        await multiTierSet(cacheKey, cacheEntry, { l2TTL: 300 });
        await multiTierSet(metaKey, { timestamp: Date.now() }, { l2TTL: 300 });
      }
    } else {
      // Direct update
      const cacheEntry: CacheEntry<T> = {
        data,
        timestamp: Date.now(),
        isStale: false,
      };
      await multiTierSet(cacheKey, cacheEntry, { l2TTL: 300 });
      await multiTierSet(metaKey, { timestamp: Date.now() }, { l2TTL: 300 });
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