/**
 * @fileoverview Artemis Marketplace persistence — raw SQL migrations
 * @module db/schema/artemis-marketplace.schema
 *
 * Durable storage for plugin registry, plugin instances and AI sessions.
 * Applied idempotently by scripts/init-db.ts (CREATE TABLE IF NOT EXISTS).
 */

export const ARTEMIS_PLUGINS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS artemis_plugins (
    id TEXT PRIMARY KEY,
    manifest JSONB NOT NULL,
    source_type VARCHAR(20) NOT NULL,
    source_url TEXT NOT NULL,
    published BOOLEAN NOT NULL DEFAULT TRUE,
    registered_at TEXT NOT NULL,
    synced_at TEXT NOT NULL,
    versions JSONB NOT NULL,
    latest_version VARCHAR(50) NOT NULL,
    deprecated BOOLEAN NOT NULL DEFAULT FALSE,
    deprecation_message TEXT
  );
  CREATE INDEX IF NOT EXISTS artemis_plugins_source_type_idx ON artemis_plugins (source_type);
  CREATE INDEX IF NOT EXISTS artemis_plugins_synced_at_idx ON artemis_plugins (synced_at);
`;

export const ARTEMIS_PLUGIN_INSTANCES_MIGRATION = `
  CREATE TABLE IF NOT EXISTS artemis_plugin_instances (
    id TEXT PRIMARY KEY,
    plugin_id TEXT NOT NULL,
    project_id TEXT NOT NULL,
    manifest JSONB NOT NULL,
    config JSONB NOT NULL DEFAULT '{}',
    env JSONB NOT NULL DEFAULT '{}',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'installed',
    installed_version VARCHAR(50) NOT NULL,
    installed_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    variant VARCHAR(20)
  );
  CREATE INDEX IF NOT EXISTS artemis_plugin_instances_plugin_id_idx ON artemis_plugin_instances (plugin_id);
  CREATE INDEX IF NOT EXISTS artemis_plugin_instances_project_id_idx ON artemis_plugin_instances (project_id);
  CREATE INDEX IF NOT EXISTS artemis_plugin_instances_enabled_idx ON artemis_plugin_instances (enabled);
`;

export const ARTEMIS_AI_SESSIONS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS artemis_ai_sessions (
    id TEXT PRIMARY KEY,
    deploy_token_hash VARCHAR(64) NOT NULL,
    metadata JSONB NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS artemis_ai_sessions_created_at_idx ON artemis_ai_sessions (created_at);
`;

export const ARTEMIS_PROVIDER_KEYS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS artemis_provider_keys (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    provider VARCHAR(30) NOT NULL,
    label VARCHAR(120),
    encrypted_key TEXT NOT NULL,
    key_hint VARCHAR(12),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS artemis_provider_keys_project_provider_idx
    ON artemis_provider_keys (project_id, provider);
`;

export const ARTEMIS_MCP_TOKENS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS artemis_mcp_tokens (
    id TEXT PRIMARY KEY,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    project_id TEXT NOT NULL,
    session_id TEXT,
    scopes JSONB NOT NULL,
    label VARCHAR(120),
    created_at TEXT NOT NULL,
    last_used_at TEXT,
    revoked_at TEXT
  );
  CREATE INDEX IF NOT EXISTS artemis_mcp_tokens_project_idx ON artemis_mcp_tokens (project_id);
`;
