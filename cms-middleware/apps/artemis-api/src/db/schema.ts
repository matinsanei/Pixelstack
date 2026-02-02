/**
 * @fileoverview Database Schema Definitions
 * @module db/schema
 * 
 * Drizzle ORM schema for components_vault with versioning support.
 */

import { pgTable, uuid, varchar, text, timestamp, integer, boolean, jsonb, index } from 'drizzle-orm/pg-core';

/**
 * Components Vault Table
 * Stores versioned UI component definitions with rollback support
 */
export const componentsVault = pgTable(
  'components_vault',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 255 }).notNull(),
    version: integer('version').notNull().default(1),
    
    // Canvas state as JSONB for query flexibility
    canvasState: jsonb('canvas_state').notNull(),
    
    // Generated code (cached)
    generatedCode: text('generated_code'),
    
    // Framework info
    framework: varchar('framework', { length: 50 }).notNull().default('next'),
    
    // Metadata
    description: text('description'),
    tags: jsonb('tags').$type<string[]>(),
    
    // Access control
    isPublic: boolean('is_public').notNull().default(false),
    createdBy: varchar('created_by', { length: 255 }),
    
    // Timestamps
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    
    // Soft delete
    deletedAt: timestamp('deleted_at'),
    
    // Parent version tracking (for rollbacks)
    parentId: uuid('parent_id'),
  },
  (table) => ({
    nameIdx: index('components_vault_name_idx').on(table.name),
    versionIdx: index('components_vault_version_idx').on(table.version),
    frameworkIdx: index('components_vault_framework_idx').on(table.framework),
    createdByIdx: index('components_vault_created_by_idx').on(table.createdBy),
    createdAtIdx: index('components_vault_created_at_idx').on(table.createdAt),
    tagsIdx: index('components_vault_tags_idx').on(table.tags),
    deletedAtIdx: index('components_vault_deleted_at_idx').on(table.deletedAt),
  })
);

/**
 * Generation History Table
 * Tracks all code generation requests for analytics and debugging
 */
export const generationHistory = pgTable(
  'generation_history',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    componentId: uuid('component_id').references(() => componentsVault.id),
    
    // Request details
    requestPayload: jsonb('request_payload').notNull(),
    options: jsonb('options').notNull(),
    
    // Generation result
    success: boolean('success').notNull(),
    generatedCode: text('generated_code'),
    errorMessage: text('error_message'),
    
    // Performance metrics
    durationMs: integer('duration_ms'),
    astNodeCount: integer('ast_node_count'),
    codeSize: integer('code_size'), // bytes
    
    // Cache info
    cacheHit: boolean('cache_hit').notNull().default(false),
    cacheKey: varchar('cache_key', { length: 255 }),
    
    // Request metadata
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: text('user_agent'),
    apiKey: varchar('api_key', { length: 255 }),
    
    // Timestamp
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => ({
    componentIdIdx: index('generation_history_component_id_idx').on(table.componentId),
    createdAtIdx: index('generation_history_created_at_idx').on(table.createdAt),
    cacheKeyIdx: index('generation_history_cache_key_idx').on(table.cacheKey),
  })
);

/**
 * API Keys Table
 * Manages API key authentication
 */
export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    key: varchar('key', { length: 64 }).notNull().unique(),
    name: varchar('name', { length: 255 }).notNull(),
    
    // Permissions
    permissions: jsonb('permissions').$type<string[]>().notNull(),
    rateLimit: integer('rate_limit').notNull().default(1000), // requests per hour
    
    // Status
    isActive: boolean('is_active').notNull().default(true),
    
    // Usage tracking
    lastUsedAt: timestamp('last_used_at'),
    requestCount: integer('request_count').notNull().default(0),
    
    // Ownership
    createdBy: varchar('created_by', { length: 255 }).notNull(),
    
    // Timestamps
    createdAt: timestamp('created_at').notNull().defaultNow(),
    expiresAt: timestamp('expires_at'),
  },
  (table) => ({
    keyIdx: index('api_keys_key_idx').on(table.key),
    createdByIdx: index('api_keys_created_by_idx').on(table.createdBy),
  })
);

// Export types
export type ComponentsVault = typeof componentsVault.$inferSelect;
export type NewComponent = typeof componentsVault.$inferInsert;
export type GenerationHistory = typeof generationHistory.$inferSelect;
export type NewGenerationHistory = typeof generationHistory.$inferInsert;
export type ApiKey = typeof apiKeys.$inferSelect;
export type NewApiKey = typeof apiKeys.$inferInsert;
