/**
 * IndexedDB Manager - Offline storage and caching
 * Month 3 Week 1-2: Runtime Optimization
 */

export interface DBConfig {
  name: string;
  version: number;
  stores: StoreConfig[];
}

export interface StoreConfig {
  name: string;
  keyPath: string | string[];
  autoIncrement?: boolean;
  indexes?: IndexConfig[];
}

export interface IndexConfig {
  name: string;
  keyPath: string | string[];
  unique?: boolean;
  multiEntry?: boolean;
}

export interface QueryOptions {
  index?: string;
  direction?: 'next' | 'prev' | 'nextunique' | 'prevunique';
  limit?: number;
  offset?: number;
}

export interface CacheOptions {
  ttl?: number; // Time to live in milliseconds
  priority?: 'high' | 'normal' | 'low';
  tags?: string[];
}

export interface CachedData<T = any> {
  key: string;
  value: T;
  timestamp: number;
  expiresAt?: number;
  priority: 'high' | 'normal' | 'low';
  tags: string[];
  size: number;
}

export interface StorageQuota {
  usage: number;
  quota: number;
  percentage: number;
}

export interface GeneratedIndexedDB {
  managerCode: string;
  configCode: string;
  reactHook?: string;
}

export class IndexedDBManager {
  private db: IDBDatabase | null = null;
  private config: DBConfig;
  private ready: Promise<void>;
  private cacheStore = '__cache__';

  constructor(config: DBConfig) {
    this.config = config;
    this.ready = this.initialize();
  }

  /**
   * Initialize database
   */
  private async initialize(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.config.name, this.config.version);

      request.onerror = () => {
        reject(new Error(`Failed to open database: ${request.error?.message}`));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        this.createStores(db);
      };
    });
  }

  /**
   * Create object stores
   */
  private createStores(db: IDBDatabase): void {
    // Create cache store
    if (!Array.from(db.objectStoreNames).includes(this.cacheStore)) {
      const cacheStore = db.createObjectStore(this.cacheStore, { keyPath: 'key' });
      cacheStore.createIndex('timestamp', 'timestamp', { unique: false });
      cacheStore.createIndex('expiresAt', 'expiresAt', { unique: false });
      cacheStore.createIndex('priority', 'priority', { unique: false });
      cacheStore.createIndex('tags', 'tags', { unique: false, multiEntry: true });
    }

    // Create user-defined stores
    for (const storeConfig of this.config.stores) {
      if (!Array.from(db.objectStoreNames).includes(storeConfig.name)) {
        const store = db.createObjectStore(storeConfig.name, {
          keyPath: storeConfig.keyPath,
          autoIncrement: storeConfig.autoIncrement,
        });

        // Create indexes
        if (storeConfig.indexes) {
          for (const indexConfig of storeConfig.indexes) {
            store.createIndex(indexConfig.name, indexConfig.keyPath, {
              unique: indexConfig.unique,
              multiEntry: indexConfig.multiEntry,
            });
          }
        }
      }
    }
  }

  /**
   * Add item to store
   */
  async add<T>(storeName: string, item: T): Promise<IDBValidKey> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.add(item);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Put (add or update) item in store
   */
  async put<T>(storeName: string, item: T): Promise<IDBValidKey> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(item);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get item from store
   */
  async get<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(key);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get all items from store
   */
  async getAll<T>(
    storeName: string,
    options?: QueryOptions
  ): Promise<T[]> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      
      const source = options?.index
        ? store.index(options.index)
        : store;

      const request = source.openCursor(null, options?.direction);
      const results: T[] = [];
      let count = 0;

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        
        if (cursor) {
          // Skip offset
          if (options?.offset && count < options.offset) {
            count++;
            cursor.continue();
            return;
          }

          // Check limit
          if (options?.limit && results.length >= options.limit) {
            resolve(results);
            return;
          }

          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Query items by index
   */
  async query<T>(
    storeName: string,
    indexName: string,
    query: IDBValidKey | IDBKeyRange,
    options?: QueryOptions
  ): Promise<T[]> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const index = store.index(indexName);
      const request = index.openCursor(query, options?.direction);
      const results: T[] = [];

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
        
        if (cursor) {
          if (options?.limit && results.length >= options.limit) {
            resolve(results);
            return;
          }

          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete item from store
   */
  async delete(storeName: string, key: IDBValidKey): Promise<void> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear all items from store
   */
  async clear(storeName: string): Promise<void> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Count items in store
   */
  async count(storeName: string): Promise<number> {
    await this.ready;
    if (!this.db) throw new Error('Database not initialized');

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.count();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Cache data with TTL
   */
  async cache<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    await this.ready;

    const now = Date.now();
    const ttl = options?.ttl || 3600000; // Default 1 hour
    const expiresAt = now + ttl;

    const cachedData: CachedData<T> = {
      key,
      value,
      timestamp: now,
      expiresAt,
      priority: options?.priority || 'normal',
      tags: options?.tags || [],
      size: this.estimateSize(value),
    };

    await this.put(this.cacheStore, cachedData);
  }

  /**
   * Get cached data
   */
  async getCached<T>(key: string): Promise<T | null> {
    await this.ready;

    const cached = await this.get<CachedData<T>>(this.cacheStore, key);
    
    if (!cached) {
      return null;
    }

    // Check expiration
    if (cached.expiresAt && Date.now() > cached.expiresAt) {
      await this.delete(this.cacheStore, key);
      return null;
    }

    return cached.value;
  }

  /**
   * Clear expired cache entries
   */
  async clearExpiredCache(): Promise<number> {
    await this.ready;

    const now = Date.now();
    const allCached = await this.query<CachedData>(
      this.cacheStore,
      'expiresAt',
      IDBKeyRange.upperBound(now)
    );

    for (const cached of allCached) {
      await this.delete(this.cacheStore, cached.key);
    }

    return allCached.length;
  }

  /**
   * Clear cache by tags
   */
  async clearCacheByTags(tags: string[]): Promise<number> {
    await this.ready;

    let count = 0;
    for (const tag of tags) {
      const cached = await this.query<CachedData>(
        this.cacheStore,
        'tags',
        tag
      );

      for (const item of cached) {
        await this.delete(this.cacheStore, item.key);
        count++;
      }
    }

    return count;
  }

  /**
   * Get storage quota information
   */
  async getQuota(): Promise<StorageQuota> {
    if (!navigator.storage || !navigator.storage.estimate) {
      throw new Error('Storage API not supported');
    }

    const estimate = await navigator.storage.estimate();
    const usage = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const percentage = quota > 0 ? (usage / quota) * 100 : 0;

    return {
      usage,
      quota,
      percentage,
    };
  }

  /**
   * Estimate size of data in bytes
   */
  private estimateSize(data: any): number {
    const json = JSON.stringify(data);
    return new Blob([json]).size;
  }

  /**
   * Close database connection
   */
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  /**
   * Delete database
   */
  static async deleteDatabase(name: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Database deletion blocked'));
    });
  }

  /**
   * Generate IndexedDB manager code
   */
  static generateManager(config: DBConfig): GeneratedIndexedDB {
    const configCode = `
export const dbConfig = ${JSON.stringify(config, null, 2)};
`.trim();

    const managerCode = `
import { IndexedDBManager } from './IndexedDBManager';
import { dbConfig } from './db-config';

// Initialize database
export const db = new IndexedDBManager(dbConfig);

// Cache helpers
export async function cacheData<T>(key: string, value: T, ttl?: number) {
  await db.cache(key, value, { ttl });
}

export async function getCachedData<T>(key: string): Promise<T | null> {
  return db.getCached<T>(key);
}

export async function clearExpiredCache() {
  const count = await db.clearExpiredCache();
  console.log(\`Cleared \${count} expired cache entries\`);
}

// Storage helpers
export async function saveItem<T>(store: string, item: T) {
  return db.put(store, item);
}

export async function getItem<T>(store: string, key: IDBValidKey) {
  return db.get<T>(store, key);
}

export async function getAllItems<T>(store: string) {
  return db.getAll<T>(store);
}

export async function deleteItem(store: string, key: IDBValidKey) {
  return db.delete(store, key);
}

// Quota monitoring
export async function checkStorageQuota() {
  const quota = await db.getQuota();
  console.log(\`Storage: \${(quota.usage / 1024 / 1024).toFixed(2)} MB / \${(quota.quota / 1024 / 1024).toFixed(2)} MB (\${quota.percentage.toFixed(1)}%)\`);
  
  if (quota.percentage > 80) {
    console.warn('Storage usage is high! Consider clearing old data.');
  }
  
  return quota;
}

// Auto cleanup on page load
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    clearExpiredCache().catch(console.error);
  });
}
`.trim();

    const reactHook = `
import { useEffect, useState, useCallback } from 'react';
import { db } from './db';

export function useIndexedDB<T>(storeName: string) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const add = useCallback(async (item: T) => {
    setLoading(true);
    setError(null);
    try {
      const key = await db.add(storeName, item);
      return key;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [storeName]);

  const put = useCallback(async (item: T) => {
    setLoading(true);
    setError(null);
    try {
      const key = await db.put(storeName, item);
      return key;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [storeName]);

  const get = useCallback(async (key: IDBValidKey) => {
    setLoading(true);
    setError(null);
    try {
      const item = await db.get<T>(storeName, key);
      return item;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [storeName]);

  const getAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await db.getAll<T>(storeName);
      return items;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [storeName]);

  const remove = useCallback(async (key: IDBValidKey) => {
    setLoading(true);
    setError(null);
    try {
      await db.delete(storeName, key);
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [storeName]);

  const clear = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await db.clear(storeName);
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [storeName]);

  return {
    add,
    put,
    get,
    getAll,
    remove,
    clear,
    loading,
    error,
  };
}

export function useCache<T>(key: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const cache = useCallback(async (value: T, ttl?: number) => {
    setLoading(true);
    setError(null);
    try {
      await db.cache(key, value, { ttl });
      setData(value);
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [key]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cached = await db.getCached<T>(key);
      setData(cached);
      return cached;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [key]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    data,
    cache,
    reload: load,
    loading,
    error,
  };
}

export function useStorageQuota() {
  const [quota, setQuota] = useState<{
    usage: number;
    quota: number;
    percentage: number;
  } | null>(null);

  useEffect(() => {
    db.getQuota().then(setQuota);
  }, []);

  const refresh = useCallback(async () => {
    const newQuota = await db.getQuota();
    setQuota(newQuota);
    return newQuota;
  }, []);

  return { quota, refresh };
}
`.trim();

    return {
      managerCode,
      configCode,
      reactHook,
    };
  }
}
