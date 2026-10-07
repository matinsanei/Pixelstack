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

/**
 * Artemis Marketplace — Plugin Registry Table
 * Durable source of truth for registered plugins.
 * (Previously: in-memory Map + .artemis/plugin-registry.json only —
 *  lost on container recreate. DB is now authoritative, JSON is fallback.)
 */
export const artemisPlugins = pgTable(
  'artemis_plugins',
  {
    id: text('id').primaryKey(),
    manifest: jsonb('manifest').notNull(),
    sourceType: varchar('source_type', { length: 20 }).notNull(),
    sourceUrl: text('source_url').notNull(),
    published: boolean('published').notNull().default(true),
    registeredAt: text('registered_at').notNull(),
    syncedAt: text('synced_at').notNull(),
    versions: jsonb('versions').$type<string[]>().notNull(),
    latestVersion: varchar('latest_version', { length: 50 }).notNull(),
    deprecated: boolean('deprecated').notNull().default(false),
    deprecationMessage: text('deprecation_message'),
  },
  (table) => ({
    sourceTypeIdx: index('artemis_plugins_source_type_idx').on(table.sourceType),
    syncedAtIdx: index('artemis_plugins_synced_at_idx').on(table.syncedAt),
  })
);

/**
 * Artemis Marketplace — Plugin Instances Table
 * Durable source of truth for installed plugin instances.
 * (Previously: in-memory Map + .artemis/instances.json only.)
 */
export const artemisPluginInstances = pgTable(
  'artemis_plugin_instances',
  {
    id: text('id').primaryKey(),
    pluginId: text('plugin_id').notNull(),
    projectId: text('project_id').notNull(),
    manifest: jsonb('manifest').notNull(),
    config: jsonb('config').notNull().default({}),
    env: jsonb('env').notNull().default({}),
    enabled: boolean('enabled').notNull().default(true),
    status: varchar('status', { length: 20 }).notNull().default('installed'),
    installedVersion: varchar('installed_version', { length: 50 }).notNull(),
    installedAt: text('installed_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    variant: varchar('variant', { length: 20 }),
  },
  (table) => ({
    pluginIdIdx: index('artemis_plugin_instances_plugin_id_idx').on(table.pluginId),
    projectIdIdx: index('artemis_plugin_instances_project_id_idx').on(table.projectId),
    enabledIdx: index('artemis_plugin_instances_enabled_idx').on(table.enabled),
  })
);

/**
 * Artemis AI Sessions Table
 * Durable index of AI builder sessions (metadata mirror).
 * File contents stay on disk; id/token/files survive container recreates.
 * (Previously: .artemis/ai-sessions/<id>/metadata.json only.)
 */
export const artemisAiSessions = pgTable(
  'artemis_ai_sessions',
  {
    id: text('id').primaryKey(),
    deployTokenHash: varchar('deploy_token_hash', { length: 64 }).notNull(),
    metadata: jsonb('metadata').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => ({
    createdAtIdx: index('artemis_ai_sessions_created_at_idx').on(table.createdAt),
  })
);

export type ArtemisPlugin = typeof artemisPlugins.$inferSelect;
export type NewArtemisPlugin = typeof artemisPlugins.$inferInsert;
export type ArtemisPluginInstance = typeof artemisPluginInstances.$inferSelect;
export type NewArtemisPluginInstance = typeof artemisPluginInstances.$inferInsert;
export type ArtemisAiSession = typeof artemisAiSessions.$inferSelect;
export type NewArtemisAiSession = typeof artemisAiSessions.$inferInsert;

/**
 * AI Provider Keys (BYOK vault)
 * Per-project provider API keys, AES-256-GCM encrypted at rest.
 * Keys NEVER leave the server — the browser only sees source + hint.
 * Server-wide fallback keys come from env (OPENAI_API_KEY, ...).
 */
export const artemisProviderKeys = pgTable(
  'artemis_provider_keys',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    provider: varchar('provider', { length: 30 }).notNull(),
    label: varchar('label', { length: 120 }),
    encryptedKey: text('encrypted_key').notNull(),
    keyHint: varchar('key_hint', { length: 12 }),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => ({
    projectProviderIdx: index('artemis_provider_keys_project_provider_idx').on(
      table.projectId,
      table.provider
    ),
  })
);

/**
 * MCP Access Tokens (tenant-isolated)
 * Scoped bearer tokens for the MCP endpoint. A token is bound to exactly
 * one projectId (+ optional sessionId) and an explicit scope list.
 * Only the sha256 hash is stored — raw tokens are shown once at issue.
 */
export const artemisMcpTokens = pgTable(
  'artemis_mcp_tokens',
  {
    id: text('id').primaryKey(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    projectId: text('project_id').notNull(),
    sessionId: text('session_id'),
    scopes: jsonb('scopes').$type<string[]>().notNull(),
    label: varchar('label', { length: 120 }),
    createdAt: text('created_at').notNull(),
    lastUsedAt: text('last_used_at'),
    revokedAt: text('revoked_at'),
  },
  (table) => ({
    projectIdx: index('artemis_mcp_tokens_project_idx').on(table.projectId),
  })
);

export type ArtemisProviderKey = typeof artemisProviderKeys.$inferSelect;
export type NewArtemisProviderKey = typeof artemisProviderKeys.$inferInsert;
export type ArtemisMcpToken = typeof artemisMcpTokens.$inferSelect;
export type NewArtemisMcpToken = typeof artemisMcpTokens.$inferInsert;
