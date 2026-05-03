/**
 * @fileoverview Mock Cache Service - In-Memory Fallback
 * @module services/mock-cache
 * 
 * In-memory Map-based cache fallback when Redis is unavailable.
 * Provides same interface as CacheService for seamless operation.
 */

import { logger } from '../config/logger.js';

class MockCacheService {
  private cache: Map<string, { value: any; expiresAt: number }>;
  // private _isConnected: boolean = true; // Always "connected" in mock mode

  constructor() {
    this.cache = new Map();
    // Silent - will be logged by parent service
    
    // Cleanup expired entries every 60 seconds
    setInterval(() => this.cleanup(), 60000);
  }

  /**
   * Connect (no-op for mock)
   */
  async connect(): Promise<void> {
    // Silent - already logged by cache service
  }

  /**
   * Disconnect (no-op for mock)
   */
  async disconnect(): Promise<void> {
    this.cache.clear();
  }

  /**
   * Get value from cache, automatically parse JSON if possible
   * Behaves like Redis CacheService (returns parsed object)
   */
  async get<T = any>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    // Check expiration
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    let value = entry.value;
    // Try to parse if it's a string (to mimic Redis behavior)
    if (typeof value === 'string') {
      try {
        value = JSON.parse(value);
      } catch {
        // Not JSON, keep as string
      }
    }
    return value as T;
  }

  /**
   * Set value in cache (automatically stringify objects)
   */
  async set(key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    const expiresAt = Date.now() + (ttlSeconds * 1000);
    
    this.cache.set(key, { value: serialized, expiresAt });
  }

  /**
   * Delete key from cache
   */
  async delete(key: string): Promise<void> {
    this.cache.delete(key);
  }

  /**
   * Delete keys by pattern (simple implementation)
   */
  async deletePattern(pattern: string): Promise<void> {
    const regex = new RegExp(pattern.replace('*', '.*'));
    let deletedCount = 0;
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
        deletedCount++;
      }
    }
    
    if (deletedCount > 0) {
      logger.debug({ pattern, count: deletedCount }, 'Deleted keys by pattern (mock)');
    }
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    // Check expiration
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return false;
    }
    
    return true;
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{ hits: number; misses: number } | null> {
    // Mock stats - not tracked in memory cache
    return {
      hits: 0,
      misses: 0
    };
  }

  /**
   * Health check (always healthy for mock)
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; latency?: number }> {
    return {
      status: 'healthy',
      latency: 0
    };
  }

  /**
   * Generate code cache key
   */
  generateCodeCacheKey(elements: any[], framework: string, typescript: boolean): string {
    const hash = JSON.stringify({ elements, framework, typescript });
    return `codegen:${Buffer.from(hash).toString('base64').substring(0, 32)}`;
  }

  /**
   * Invalidate cache by pattern or exact key
   */
  async invalidate(keyPattern: string): Promise<void> {
    if (keyPattern.includes('*')) {
      const regex = new RegExp('^' + keyPattern.replace(/\*/g, '.*') + '$');
      for (const key of this.cache.keys()) {
        if (regex.test(key)) {
          this.cache.delete(key);
        }
      }
    } else {
      this.cache.delete(keyPattern);
    }
  }

  /**
   * Cleanup expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      logger.debug({ cleanedCount, remainingKeys: this.cache.size }, 'Mock cache cleanup completed');
    }
  }

  /**
   * Get cache size
   */
  getCacheSize(): number {
    return this.cache.size;
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    this.cache.clear();
    logger.info('Mock cache cleared');
  }
}

export const mockCacheService = new MockCacheService();