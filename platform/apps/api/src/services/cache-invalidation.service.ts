/**
 * Cache Invalidation Strategy Service
 * Purpose: smart invalidation and TTL management
 */

import { multiTierInvalidate } from './multi-tier-cache.service.js';
import { swrInvalidate, swrInvalidatePattern } from './swr-cache.service.js';
import { redisClient, redisPubSubClient } from '../config/redis-sentinel.js';
import { logger } from '../utils/logger.js';

/**
 * Invalidation Strategies
 */
export enum InvalidationStrategy {
  IMMEDIATE = 'immediate',           // Immediate removal
  LAZY = 'lazy',                     // Removal on next access
  TIME_BASED = 'time-based',         // Removal after TTL
  EVENT_BASED = 'event-based',       // Event-based removal
  DEPENDENCY_BASED = 'dependency-based', // Dependency-based removal
}

/**
 * Cache dependency graph
 * Example: updating a product must also invalidate the category cache
 */
const cacheDependencies: Record<string, string[]> = {
  'product': ['category', 'products:list', 'products:featured'],
  'category': ['categories:all', 'products:list'],
  'user': ['users:stats', 'users:active'],
  'order': ['orders:stats', 'user', 'products:stock'],
};

/**
 * Immediate invalidation
 * Immediate cache removal
 */
export async function invalidateImmediate(key: string): Promise<void> {
  logger.info(`🗑️  Immediate invalidation: ${key}`);
  
  try {
    // Invalidate in the multi-tier cache
    await multiTierInvalidate(key);
    
    // Invalidate in the SWR cache
    await swrInvalidate(key);
    
    // Publish the invalidation event for other instances
    await publishInvalidationEvent(key);
    
    logger.debug(`✅ Invalidated: ${key}`);
  } catch (error) {
    logger.error(`❌ Invalidation failed for ${key}:`, error);
    throw error;
  }
}

/**
 * Pattern-based invalidation
 * Remove all matching keys
 */
export async function invalidatePattern(pattern: string): Promise<number> {
  logger.info(`🗑️  Pattern invalidation: ${pattern}`);
  
  try {
    const deleted1 = await multiTierInvalidate(pattern);
    const deleted2 = await swrInvalidatePattern(pattern);
    
    // Publish pattern invalidation
    await publishInvalidationEvent(`pattern:${pattern}`);
    
    const total = deleted1 + deleted2;
    logger.debug(`✅ Invalidated ${total} keys matching: ${pattern}`);
    return total;
  } catch (error) {
    logger.error(`❌ Pattern invalidation failed for ${pattern}:`, error);
    throw error;
  }
}

/**
 * Dependency-based invalidation
 * When an entity updates, its dependencies are invalidated too
 */
export async function invalidateWithDependencies(
  entityType: string,
  entityId?: string
): Promise<void> {
  logger.info(`🗑️  Dependency invalidation: ${entityType}${entityId ? ':' + entityId : ''}`);
  
  try {
    const key = entityId ? `${entityType}:${entityId}` : entityType;
    
    // Invalidate the entity itself
    await invalidateImmediate(key);
    
    // Invalidate dependencies
    const deps = cacheDependencies[entityType] || [];
    for (const dep of deps) {
      if (entityId && dep.includes(':')) {
        // If the dependency needs the id
        await invalidatePattern(`${dep}:*${entityId}*`);
      } else {
        await invalidatePattern(`${dep}*`);
      }
    }
    
    logger.debug(`✅ Invalidated ${entityType} and ${deps.length} dependencies`);
  } catch (error) {
    logger.error(`❌ Dependency invalidation failed:`, error);
    throw error;
  }
}

/**
 * Tag-based invalidation
 * Invalidate every cache entry with a given tag
 */
export async function invalidateByTag(tag: string): Promise<number> {
  logger.info(`🗑️  Tag-based invalidation: ${tag}`);
  
  try {
    // Get all keys with this tag
    const tagKey = `cache:tag:${tag}`;
    const keys = await redisClient.smembers(tagKey);
    
    let invalidated = 0;
    for (const key of keys) {
      await invalidateImmediate(key);
      invalidated++;
    }
    
    // Remove tag set
    await redisClient.del(tagKey);
    
    logger.debug(`✅ Invalidated ${invalidated} caches with tag: ${tag}`);
    return invalidated;
  } catch (error) {
    logger.error(`❌ Tag invalidation failed for ${tag}:`, error);
    throw error;
  }
}

/**
 * Add tag to cache key
 * Used by tag-based invalidation
 */
export async function addCacheTag(key: string, tag: string): Promise<void> {
  const tagKey = `cache:tag:${tag}`;
  await redisClient.sadd(tagKey, key);
  await redisClient.expire(tagKey, 86400); // 24 hours
}

/**
 * TTL Management
 */
export interface TTLConfig {
  default: number;
  byType: Record<string, number>;
  dynamic?: (key: string, data: any) => number;
}

const ttlConfig: TTLConfig = {
  default: 300, // 5 minutes
  byType: {
    'user': 600,           // 10 minutes
    'product': 900,        // 15 minutes
    'category': 1800,      // 30 minutes
    'config': 3600,        // 1 hour
    'session': 86400,      // 24 hours
    'analytics': 300,      // 5 minutes
  },
};

/**
 * Get a smart TTL for a key
 */
/**
 * Get a smart TTL for a key
 */
export function getSmartTTL(key: string, data?: any): number {
  // Extract the type from the key (e.g. user:123 -> user)
  const parts = key.split(':');
  const type = parts.length > 0 ? parts[0] : undefined;
  
  // Check the type-specific TTL with validation
  if (type && typeof type === 'string' && ttlConfig.byType[type]) {
    return ttlConfig.byType[type];
  }
  
  // Dynamic TTL based on data
  if (data && ttlConfig.dynamic) {
    return ttlConfig.dynamic(key, data);
  }
  
  // Default TTL
  return ttlConfig.default;
}

/**
 * Update TTL config
 */
export function updateTTLConfig(type: string, ttl: number): void {
  ttlConfig.byType[type] = ttl;
  logger.info(`✅ Updated TTL for ${type}: ${ttl}s`);
}

/**
 * Publish invalidation event
 * For syncing with other API instances
 */
async function publishInvalidationEvent(key: string): Promise<void> {
  try {
    await redisPubSubClient.publish('cache:invalidate', JSON.stringify({
      key,
      timestamp: Date.now(),
      source: process.pid,
    }));
  } catch (error) {
    logger.error('❌ Failed to publish invalidation event:', error);
  }
}

/**
 * Subscribe to invalidation events
 * For receiving invalidation events from other instances
 */
export function subscribeToInvalidationEvents(): void {
  redisPubSubClient.subscribe('cache:invalidate', (err) => {
    if (err) {
      logger.error('❌ Failed to subscribe to invalidation events:', err);
      return;
    }
    logger.debug('✅ Subscribed to cache invalidation events');
  });

  redisPubSubClient.on('message', async (channel, message) => {
    if (channel === 'cache:invalidate') {
      try {
        const event = JSON.parse(message);
        
        // Ignore events from this process itself
        if (event.source === process.pid) {
          return;
        }
        
        logger.debug(`📨 Received invalidation event: ${event.key}`);
        
        // Invalidate local caches only
        if (event.key.startsWith('pattern:')) {
          const pattern = event.key.replace('pattern:', '');
          await multiTierInvalidate(pattern);
        } else {
          await multiTierInvalidate(event.key);
        }
      } catch (error) {
        logger.error('❌ Error processing invalidation event:', error);
      }
    }
  });
}

/**
 * Batch invalidation
 * Invalidate multiple keys in batch
 */
export async function invalidateBatch(keys: string[]): Promise<void> {
  logger.info(`🗑️  Batch invalidation: ${keys.length} keys`);
  
  try {
    await Promise.all(keys.map(key => invalidateImmediate(key)));
    logger.info(`✅ Batch invalidated ${keys.length} keys`);
  } catch (error) {
    logger.error('❌ Batch invalidation failed:', error);
    throw error;
  }
}

/**
 * Scheduled invalidation
 * Invalidate keys at a scheduled time
 */
export async function scheduleInvalidation(
  key: string,
  delay: number
): Promise<void> {
  logger.info(`⏰ Scheduled invalidation for ${key} in ${delay}ms`);
  
  setTimeout(async () => {
    await invalidateImmediate(key);
    logger.info(`✅ Scheduled invalidation executed for: ${key}`);
  }, delay);
}

/**
 * Conditional invalidation
 * Invalidate only if the condition holds
 */
export async function invalidateIf(
  key: string,
  condition: (data: any) => boolean
): Promise<boolean> {
  try {
    const data = await redisClient.get(key);
    if (!data) {
      return false;
    }
    
    const parsed = JSON.parse(data);
    if (condition(parsed)) {
      await invalidateImmediate(key);
      logger.info(`✅ Conditional invalidation executed for: ${key}`);
      return true;
    }
    
    return false;
  } catch (error) {
    logger.error(`❌ Conditional invalidation failed for ${key}:`, error);
    return false;
  }
}
