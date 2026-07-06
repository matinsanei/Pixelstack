/**
 * @fileoverview Mock Index - Centralized Mock Exports
 * @module test/mocks
 * 
 * Centralized access to all mock data and utilities
 */

// Strapi Mocks
export * from './strapi.mock';

// Saleor Mocks
export * from './saleor.mock';

// Database Mocks
export * from './database.mock';

// Service Registry Mock
export {
  MockServiceRegistry,
  mockServiceRegistry,
  createMockPlugin,
  type MockPlugin,
  type MockStateHook,
  type MockAction,
} from './service-registry.mock';

// Re-export commonly used mocks
export { mockStrapiHero as strapiHero } from './strapi.mock';
export { mockSaleorProduct as saleorProduct } from './saleor.mock';
export { mockComponentVaultEntry as componentVault } from './database.mock';
