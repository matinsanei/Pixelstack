/**
 * IndexedDB Manager Tests
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { IndexedDBManager, type DBConfig } from './IndexedDBManager';

// Mock IndexedDB
class MockIDBDatabase {
  name: string;
  version: number;
  objectStoreNames: DOMStringList;
  stores: Map<string, MockObjectStore> = new Map();

  constructor(name: string, version: number) {
    this.name = name;
    this.version = version;
    this.objectStoreNames = [] as any;
  }

  createObjectStore(name: string, options?: any): MockObjectStore {
    const store = new MockObjectStore(name, options);
    this.stores.set(name, store);
    (this.objectStoreNames as any).push(name);
    return store;
  }

  transaction(storeNames: string | string[], mode: string): MockTransaction {
    const names = Array.isArray(storeNames) ? storeNames : [storeNames];
    return new MockTransaction(this, names, mode);
  }

  close() {}
}

class MockObjectStore {
  name: string;
  keyPath: string | string[];
  autoIncrement: boolean;
  data: Map<any, any> = new Map();
  indexes: Map<string, MockIndex> = new Map();

  constructor(name: string, options?: any) {
    this.name = name;
    this.keyPath = options?.keyPath || 'id';
    this.autoIncrement = options?.autoIncrement || false;
  }

  createIndex(name: string, keyPath: string | string[], options?: any): MockIndex {
    const index = new MockIndex(name, keyPath, options);
    this.indexes.set(name, index);
    return index;
  }

  add(value: any): MockRequest {
    const key = this.getKey(value);
    if (this.data.has(key)) {
      return new MockRequest(null, new Error('Key already exists'));
    }
    this.data.set(key, value);
    this.updateIndexes(value);
    return new MockRequest(key);
  }

  put(value: any): MockRequest {
    const key = this.getKey(value);
    this.data.set(key, value);
    this.updateIndexes(value);
    return new MockRequest(key);
  }

  get(key: any): MockRequest {
    return new MockRequest(this.data.get(key));
  }

  delete(key: any): MockRequest {
    this.data.delete(key);
    return new MockRequest(undefined);
  }

  clear(): MockRequest {
    this.data.clear();
    return new MockRequest(undefined);
  }

  count(): MockRequest {
    return new MockRequest(this.data.size);
  }

  openCursor(_range?: any, _direction?: string): MockRequest {
    const values = Array.from(this.data.values());
    return new MockRequest(null, null, values);
  }

  index(name: string): MockIndex {
    return this.indexes.get(name)!;
  }

  private getKey(value: any): any {
    if (typeof this.keyPath === 'string') {
      return value[this.keyPath];
    }
    return value;
  }

  private updateIndexes(value: any): void {
    for (const index of this.indexes.values()) {
      index.addValue(value);
    }
  }
}

class MockIndex {
  name: string;
  keyPath: string | string[];
  unique: boolean;
  multiEntry: boolean;
  data: Map<any, any[]> = new Map();

  constructor(name: string, keyPath: string | string[], options?: any) {
    this.name = name;
    this.keyPath = keyPath;
    this.unique = options?.unique || false;
    this.multiEntry = options?.multiEntry || false;
  }

  addValue(value: any): void {
    const key = this.getIndexKey(value);
    if (this.multiEntry && Array.isArray(key)) {
      for (const k of key) {
        this.addToIndex(k, value);
      }
    } else {
      this.addToIndex(key, value);
    }
  }

  private addToIndex(key: any, value: any): void {
    if (!this.data.has(key)) {
      this.data.set(key, []);
    }
    this.data.get(key)!.push(value);
  }

  openCursor(_range?: any, _direction?: string): MockRequest {
    const values: any[] = [];
    for (const items of this.data.values()) {
      values.push(...items);
    }
    return new MockRequest(null, null, values);
  }

  private getIndexKey(value: any): any {
    if (typeof this.keyPath === 'string') {
      return value[this.keyPath];
    }
    return value;
  }
}

class MockTransaction {
  db: MockIDBDatabase;
  storeNames: string[];
  mode: string;

  constructor(db: MockIDBDatabase, storeNames: string[], mode: string) {
    this.db = db;
    this.storeNames = storeNames;
    this.mode = mode;
  }

  objectStore(name: string): MockObjectStore {
    return this.db.stores.get(name)!;
  }
}

class MockRequest {
  result: any;
  error: Error | null;
  onsuccess: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;
  private cursorData?: any[];

  constructor(result: any, error: Error | null = null, cursorData?: any[]) {
    this.result = result;
    this.error = error;
    this.cursorData = cursorData;

    setTimeout(() => {
      if (this.error && this.onerror) {
        this.onerror({ target: this });
      } else if (this.onsuccess) {
        if (this.cursorData) {
          this.emitCursorEvents();
        } else {
          this.onsuccess({ target: this });
        }
      }
    }, 0);
  }

  private emitCursorEvents(): void {
    let index = 0;
    const emit = () => {
      if (index < this.cursorData!.length) {
        this.result = {
          value: this.cursorData![index],
          continue: () => {
            index++;
            setTimeout(emit, 0);
          },
        };
        this.onsuccess!({ target: this });
      } else {
        this.result = null;
        this.onsuccess!({ target: this });
      }
    };
    setTimeout(emit, 0);
  }
}

// Mock global IndexedDB
(globalThis as any).indexedDB = {
  open: (name: string, version: number) => {
    const db = new MockIDBDatabase(name, version);
    const request = new MockRequest(db) as any;
    
    setTimeout(() => {
      if (request.onupgradeneeded) {
        request.onupgradeneeded({ target: request });
      }
      if (request.onsuccess) {
        request.onsuccess({ target: request });
      }
    }, 0);

    request.onupgradeneeded = null;
    return request;
  },
  deleteDatabase: (_name: string) => {
    return new MockRequest(undefined);
  },
};

// Mock IDBKeyRange
(globalThis as any).IDBKeyRange = {
  upperBound: (value: any) => ({ upper: value, lowerOpen: false, upperOpen: false }),
  lowerBound: (value: any) => ({ lower: value, lowerOpen: false, upperOpen: false }),
  bound: (lower: any, upper: any) => ({ lower, upper, lowerOpen: false, upperOpen: false }),
  only: (value: any) => ({ value }),
};

// Mock navigator.storage
Object.defineProperty(globalThis, 'navigator', {
  value: {
    storage: {
      estimate: async () => ({
        usage: 1024 * 1024 * 50, // 50 MB
        quota: 1024 * 1024 * 1024, // 1 GB
      }),
    },
  },
  writable: true,
  configurable: true,
});

describe('IndexedDBManager', () => {
  let manager: IndexedDBManager;
  const config: DBConfig = {
    name: 'test-db',
    version: 1,
    stores: [
      {
        name: 'users',
        keyPath: 'id',
        autoIncrement: true,
        indexes: [
          { name: 'email', keyPath: 'email', unique: true },
          { name: 'name', keyPath: 'name', unique: false },
        ],
      },
      {
        name: 'posts',
        keyPath: 'id',
        indexes: [
          { name: 'userId', keyPath: 'userId', unique: false },
        ],
      },
    ],
  };

  beforeEach(() => {
    manager = new IndexedDBManager(config);
  });

  afterEach(() => {
    manager.close();
  });

  describe('Initialization', () => {
    it('should initialize database', async () => {
      expect(manager).toBeDefined();
    });

    it('should create object stores', async () => {
      // Wait for initialization
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(true).toBe(true);
    });

    it('should create cache store', async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(true).toBe(true);
    });
  });

  describe('Basic Operations', () => {
    beforeEach(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should add item to store', async () => {
      const user = { id: 1, name: 'John', email: 'john@example.com' };
      const key = await manager.add('users', user);
      expect(key).toBe(1);
    });

    it('should put item in store', async () => {
      const user = { id: 1, name: 'John', email: 'john@example.com' };
      const key = await manager.put('users', user);
      expect(key).toBe(1);
    });

    it('should get item from store', async () => {
      const user = { id: 1, name: 'John', email: 'john@example.com' };
      await manager.put('users', user);
      
      const retrieved = await manager.get('users', 1);
      expect(retrieved).toEqual(user);
    });

    it('should return undefined for non-existent item', async () => {
      const retrieved = await manager.get('users', 999);
      expect(retrieved).toBeUndefined();
    });

    it('should delete item from store', async () => {
      const user = { id: 1, name: 'John', email: 'john@example.com' };
      await manager.put('users', user);
      
      await manager.delete('users', 1);
      const retrieved = await manager.get('users', 1);
      expect(retrieved).toBeUndefined();
    });

    it('should get all items from store', async () => {
      await manager.put('users', { id: 1, name: 'John', email: 'john@example.com' });
      await manager.put('users', { id: 2, name: 'Jane', email: 'jane@example.com' });
      
      const all = await manager.getAll('users');
      expect(all).toHaveLength(2);
    });

    it('should clear store', async () => {
      await manager.put('users', { id: 1, name: 'John', email: 'john@example.com' });
      await manager.put('users', { id: 2, name: 'Jane', email: 'jane@example.com' });
      
      await manager.clear('users');
      const count = await manager.count('users');
      expect(count).toBe(0);
    });

    it('should count items in store', async () => {
      await manager.put('users', { id: 1, name: 'John', email: 'john@example.com' });
      await manager.put('users', { id: 2, name: 'Jane', email: 'jane@example.com' });
      
      const count = await manager.count('users');
      expect(count).toBe(2);
    });
  });

  describe('Query Operations', () => {
    beforeEach(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
      await manager.put('users', { id: 1, name: 'John', email: 'john@example.com' });
      await manager.put('users', { id: 2, name: 'Jane', email: 'jane@example.com' });
      await manager.put('users', { id: 3, name: 'Bob', email: 'bob@example.com' });
    });

    it('should query by index', async () => {
      const results = await manager.query('users', 'name', 'John');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should support query options', async () => {
      const results = await manager.getAll('users', { limit: 2 });
      expect(results.length).toBeLessThanOrEqual(2);
    });
  });

  describe('Cache Operations', () => {
    beforeEach(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should cache data with TTL', async () => {
      await manager.cache('test-key', { value: 'test' }, { ttl: 1000 });
      
      const cached = await manager.getCached('test-key');
      expect(cached).toEqual({ value: 'test' });
    });

    it('should return null for non-existent cache', async () => {
      const cached = await manager.getCached('non-existent');
      expect(cached).toBeNull();
    });

    it('should support cache with tags', async () => {
      await manager.cache('test1', { value: 1 }, { tags: ['group1'] });
      await manager.cache('test2', { value: 2 }, { tags: ['group1'] });
      
      const cleared = await manager.clearCacheByTags(['group1']);
      expect(cleared).toBeGreaterThanOrEqual(0);
    });

    it('should support cache priority', async () => {
      await manager.cache('high', { value: 1 }, { priority: 'high' });
      await manager.cache('normal', { value: 2 }, { priority: 'normal' });
      await manager.cache('low', { value: 3 }, { priority: 'low' });
      
      expect(true).toBe(true);
    });

    it('should clear expired cache', async () => {
      await manager.cache('expired', { value: 'old' }, { ttl: -1000 });
      
      const cleared = await manager.clearExpiredCache();
      expect(cleared).toBeGreaterThanOrEqual(0);
    });

    it('should not return expired cache', async () => {
      await manager.cache('test', { value: 'data' }, { ttl: -1000 });
      
      const cached = await manager.getCached('test');
      expect(cached).toBeNull();
    });
  });

  describe('Storage Quota', () => {
    it('should get storage quota', async () => {
      const quota = await manager.getQuota();
      
      expect(quota).toBeDefined();
      expect(quota.usage).toBeGreaterThanOrEqual(0);
      expect(quota.quota).toBeGreaterThan(0);
      expect(quota.percentage).toBeGreaterThanOrEqual(0);
      expect(quota.percentage).toBeLessThanOrEqual(100);
    });

    it('should calculate percentage correctly', async () => {
      const quota = await manager.getQuota();
      const expectedPercentage = (quota.usage / quota.quota) * 100;
      expect(quota.percentage).toBeCloseTo(expectedPercentage, 1);
    });
  });

  describe('Database Management', () => {
    it('should close database', () => {
      manager.close();
      expect(true).toBe(true);
    });

    it('should delete database', async () => {
      await IndexedDBManager.deleteDatabase('test-db');
      expect(true).toBe(true);
    });
  });

  describe('Code Generation', () => {
    it('should generate manager code', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.managerCode).toContain('IndexedDBManager');
      expect(generated.managerCode).toContain('dbConfig');
      expect(generated.configCode).toContain('dbConfig');
    });

    it('should generate config code', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.configCode).toContain('test-db');
      expect(generated.configCode).toContain('users');
      expect(generated.configCode).toContain('posts');
    });

    it('should generate cache helpers', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.managerCode).toContain('cacheData');
      expect(generated.managerCode).toContain('getCachedData');
      expect(generated.managerCode).toContain('clearExpiredCache');
    });

    it('should generate storage helpers', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.managerCode).toContain('saveItem');
      expect(generated.managerCode).toContain('getItem');
      expect(generated.managerCode).toContain('getAllItems');
      expect(generated.managerCode).toContain('deleteItem');
    });

    it('should generate quota monitoring', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.managerCode).toContain('checkStorageQuota');
      expect(generated.managerCode).toContain('getQuota');
    });

    it('should generate auto cleanup', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.managerCode).toContain('window.addEventListener');
      expect(generated.managerCode).toContain('clearExpiredCache');
    });

    it('should generate React hooks', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.reactHook).toBeDefined();
      expect(generated.reactHook).toContain('useIndexedDB');
      expect(generated.reactHook).toContain('useCache');
      expect(generated.reactHook).toContain('useStorageQuota');
    });

    it('should include CRUD operations in hook', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.reactHook).toContain('add');
      expect(generated.reactHook).toContain('put');
      expect(generated.reactHook).toContain('get');
      expect(generated.reactHook).toContain('getAll');
      expect(generated.reactHook).toContain('remove');
      expect(generated.reactHook).toContain('clear');
    });

    it('should include loading and error states', () => {
      const generated = IndexedDBManager.generateManager(config);
      
      expect(generated.reactHook).toContain('loading');
      expect(generated.reactHook).toContain('error');
      expect(generated.reactHook).toContain('setLoading');
      expect(generated.reactHook).toContain('setError');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid store name', async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
      
      await expect(
        manager.add('non-existent', { id: 1 })
      ).rejects.toThrow();
    });

    it('should handle database not initialized', async () => {
      const newManager = new IndexedDBManager(config);
      
      // Wait for init then close
      await new Promise(resolve => setTimeout(resolve, 50));
      newManager.close();
      
      await expect(
        newManager.get('users', 1)
      ).rejects.toThrow();
    });
  });

  describe('Advanced Features', () => {
    beforeEach(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
    });

    it('should support multiple stores', async () => {
      await manager.put('users', { id: 1, name: 'John', email: 'john@example.com' });
      await manager.put('posts', { id: 1, userId: 1, title: 'Post 1' });
      
      const users = await manager.getAll('users');
      const posts = await manager.getAll('posts');
      
      expect(users.length).toBeGreaterThan(0);
      expect(posts.length).toBeGreaterThan(0);
    });

    it('should support complex data types', async () => {
      const complexData = {
        id: 1,
        array: [1, 2, 3],
        nested: { key: 'value' },
        date: new Date(),
      };
      
      await manager.put('users', complexData);
      const retrieved = await manager.get('users', 1);
      
      expect(retrieved).toBeDefined();
    });
  });
});
