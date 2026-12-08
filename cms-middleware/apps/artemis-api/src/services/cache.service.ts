/**
 * @fileoverview Redis Cache Service - Native Ubuntu Localhost
 * @module services/cache
 * 
 * High-performance caching layer for compiled AST structures and generated code.
 * Optimized for local Redis instance with connection stability monitoring.
 */

import Redis from 'ioredis';
import { logger } from '../config/logger.js';
import { CacheError } from '../errors/AppError.js';

class CacheService {
  private client: Redis;
  private isConnected: boolean = false;
  private connectionAttempts: number = 0;
  // private readonly _maxConnectionAttempts = 5;

  constructor() {
    const redisConfig = {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || undefined,
      db: parseInt(process.env.REDIS_DB || '0', 10),
      maxRetriesPerRequest: 1,
      retryStrategy: (times: number) => {
        // In dev mode, fail fast for Redis
        if (process.env.DEV_MODE === 'true' || times > 2) {
          return null; // Stop retrying
        }
        const delay = Math.min(times * 50, 200);
        return delay;
      },
      enableReadyCheck: true,
      lazyConnect: true,
      connectTimeout: 2000, // 2 second timeout
      connectionName: 'artemis-api',
      enableOfflineQueue: false, // Don't queue in dev mode
    };

    // Only log in non-dev mode
    if (process.env.DEV_MODE !== 'true') {
      logger.info(
        { 
          host: redisConfig.host, 
          port: redisConfig.port, 
          db: redisConfig.db,
          hasPassword: !!redisConfig.password 
        }, 
        'Initializing Redis client (localhost)'
      );
    }
    
    this.client = new Redis(redisConfig);
    this.setupEventListeners();
  }

  /**
   * Setup Redis event listeners with minimal logging in dev
   */
  private setupEventListeners(): void {
    const isDev = process.env.DEV_MODE === 'true';
    
    this.client.on('connect', () => {
      this.connectionAttempts++;
    });

    this.client.on('ready', () => {
      this.isConnected = true;
      this.connectionAttempts = 0;
      logger.info('✅ Redis connected');
    });

    this.client.on('error', (error) => {
      // Only log first error in dev mode
      if (!isDev || this.connectionAttempts <= 1) {
        logger.error(
          { 
            error: isDev ? { code: (error as any).code } : error,
            host: this.client.options.host,
            port: this.client.options.port
          }, 
          '❌ Redis unavailable'
        );
      }
      this.isConnected = false;
    });

    this.client.on('close', () => {
      this.isConnected = false;
    });

    this.client.on('reconnecting', () => {
      // Silent in dev mode
    });

    this.client.on('end', () => {
      this.isConnected = false;
    });
  }

  /**
   * Connect to Redis with health check
   */
  async connect(): Promise<void> {
    try {
      await this.client.connect();
      
      // Perform health check
      const ping = await this.client.ping();
      if (ping !== 'PONG') {
        throw new Error('Redis health check failed');
      }
    } catch (error) {
      // Silent in dev mode - will fallback to mock
      if (process.env.DEV_MODE !== 'true') {
        logger.error({ error }, 'Failed to connect to Redis');
      }
      throw new CacheError('Failed to connect to Redis', { originalError: error });
    }
  }

  /**
   * Close Redis connection gracefully
   */
  async disconnect(): Promise<void> {
    try {
      await this.client.quit();
      logger.info('Redis connection closed gracefully');
    } catch (error) {
      logger.error({ error }, 'Error closing Redis connection');
    }
  }

  /**
   * Get value from cache
   */
  async get<T = string>(key: string): Promise<T | null> {
    if (!this.isConnected) {
      logger.warn({ key }, 'Redis not connected, skipping cache get');
      return null;
    }

    try {
      const value = await this.client.get(key);
      
      if (value === null) {
        return null;
      }

      try {
        return JSON.parse(value) as T;
      } catch {
        return value as T;
      }
    } catch (error) {
      logger.error({ error, key }, 'Cache get failed');
      return null; // Fail gracefully
    }
  }

  /**
   * Set value in cache
   */
 async set(key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
  if (!this.isConnected) {
    logger.warn({ key }, 'Redis not connected, skipping cache set');
    return;
  }

  try {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    if (ttlSeconds > 0) {
      await this.client.setex(key, ttlSeconds, serialized);
    } else {
      await this.client.set(key, serialized);
    }
  } catch (error) {
    logger.error({ error, key }, 'Cache set failed');
  }
}

  /**
   * Delete key from cache
   */
  async delete(key: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      await this.client.del(key);
    } catch (error) {
      logger.error({ error, key }, 'Cache delete failed');
    }
  }

  /**
   * Delete keys by pattern
   */
  async deletePattern(pattern: string): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(...keys);
        logger.info({ pattern, count: keys.length }, 'Deleted keys by pattern');
      }
    } catch (error) {
      logger.error({ error, pattern }, 'Cache pattern delete failed');
    }
  }
  /**
 * Invalidate cache key(s) by pattern or exact key
 * @param keyPattern - exact key or pattern with '*' (e.g., 'plugin:registry:*')
 */
async invalidate(keyPattern: string): Promise<void> {
  if (keyPattern.includes('*')) {
    await this.deletePattern(keyPattern);
  } else {
    await this.delete(keyPattern);
  }
}

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    if (!this.isConnected) {
      return false;
    }

    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error({ error, key }, 'Cache exists check failed');
      return false;
    }
  }

  /**
   * Get cache hit/miss statistics
   */
  async getStats(): Promise<{ hits: number; misses: number } | null> {
    if (!this.isConnected) {
      return null;
    }

    try {
      const info = await this.client.info('stats');
      const hitsMatch = info.match(/keyspace_hits:(\d+)/);
      const missesMatch = info.match(/keyspace_misses:(\d+)/);
      const hits = parseInt((hitsMatch && hitsMatch[1]) ? hitsMatch[1] : '0', 10);
      const misses = parseInt((missesMatch && missesMatch[1]) ? missesMatch[1] : '0', 10);
      
      return { hits, misses };
    } catch (error) {
      logger.error({ error }, 'Failed to get cache stats');
      return null;
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; latency?: number }> {
    if (!this.isConnected) {
      return { status: 'unhealthy' };
    }

    const start = Date.now();
    
    try {
      await this.client.ping();
      const latency = Date.now() - start;
      
      return { status: 'healthy', latency };
    } catch (error) {
      return { status: 'unhealthy' };
    }
  }

  /**
   * Generate cache key for code generation
   */
  generateCodeCacheKey(canvasStateId: string, options: any): string {
    const optionsHash = this.hashObject(options);
    return `codegen:${canvasStateId}:${optionsHash}`;
  }

  /**
   * Generate cache key for component
   */
  generateComponentCacheKey(componentId: string): string {
    return `component:${componentId}`;
  }

  /**
   * Simple hash function for objects
   */
  private hashObject(obj: any): string {
    const str = JSON.stringify(obj);
    let hash = 0;
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    
    return Math.abs(hash).toString(36);
  }
}

/**
 * Create cache service with automatic fallback
 */
export async function createCacheService(): Promise<CacheService | any> {
  const service = new CacheService();
  const isDev = process.env.DEV_MODE === 'true';
  
  try {
    await service.connect();
    logger.info('✅ Redis cache ready');
    return service;
  } catch (error) {
    if (isDev) {
      logger.warn('📦 Using IN-MEMORY cache (dev mode)');
    } else {
      logger.error({ error }, '❌ Redis failed - using memory cache');
    }
    
    // Dynamic import to avoid circular dependencies
    const { mockCacheService } = await import('./mock-cache.service.js');
    await mockCacheService.connect();
    return mockCacheService;
  }
}

// Initialize singleton
let cacheInstance: CacheService | any | null = null;

/**
 * Get cache service instance (lazy initialization)
 */
export async function getCacheService(): Promise<CacheService | any> {
  if (!cacheInstance) {
    cacheInstance = await createCacheService();
  }
  return cacheInstance;
}

// Legacy sync export - will be initialized on first import
// Import files should await getCacheService() instead
export let cacheService: any = null;

// Auto-initialize on module load
(async () => {
  cacheService = await getCacheService();
})();

