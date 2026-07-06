/**
 * @fileoverview Test Setup for Artemis API
 * @module test/setup
 * 
 * Global test configuration and mocks
 */

import { vi } from 'vitest';

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/artemis_test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_SECRET = 'test-secret-key-for-testing-only';
process.env.API_KEY_SALT = 'test-salt-for-api-keys';

// Mock logger to prevent console pollution in tests
vi.mock('./src/config/logger.js', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn(),
    fatal: vi.fn(),
    child: vi.fn(() => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    })),
  },
}));

// Mock database connection
vi.mock('./src/db/connection.js', () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    execute: vi.fn(),
    transaction: vi.fn(),
  },
}));

// Mock cache service (use in-memory mock)
vi.mock('./src/services/cache.service.js', () => ({
  getCacheService: vi.fn(async () => ({
    get: vi.fn(async () => null),
    set: vi.fn(async () => 'OK'),
    del: vi.fn(async () => 1),
    exists: vi.fn(async () => false),
    expire: vi.fn(async () => true),
    ttl: vi.fn(async () => -1),
    keys: vi.fn(async () => []),
    flushall: vi.fn(async () => 'OK'),
    connect: vi.fn(async () => {}),
    disconnect: vi.fn(async () => {}),
  })),
  cacheService: null,
}));

// Global test utilities
declare global {
  var testUtils: {
    createMockElement: (overrides?: Record<string, any>) => any;
    createMockCanvasState: (overrides?: Record<string, any>) => any;
  };
}

global.testUtils = {
  createMockElement: (overrides = {}) => ({
    id: 'test-id',
    type: 'div',
    attributes: {},
    children: [],
    ...overrides,
  }),
  
  createMockCanvasState: (overrides = {}) => ({
    name: 'TestComponent',
    elements: [],
    designTokens: {},
    ...overrides,
  }),
};
