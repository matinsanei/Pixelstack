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

/**
 * Multitenancy v1 — per-owner isolation.
 *
 * Owner = stable user id (hub email, lowercased; 'admin' for legacy rows).
 * Every tenant-scoped table gets `owner TEXT NOT NULL DEFAULT 'admin'`:
 * existing rows backfill to 'admin' automatically (Postgres fills ADD
 * COLUMN ... DEFAULT on existing rows), new code always writes explicit
 * owners and filters by them. The global plugin CATALOG stays unowned
 * (shared manifests); only INSTANCES are per-owner.
 *
 * artemis_grants: quota envelope per owner. plan free|paid, quota_tokens
 * NULL = unlimited (paid). used_tokens counts gateway usage (totalTokens).
 * Admins bypass quotas entirely. No time windows in v1 (lifetime quota).
 *
 * artemis_chat_sessions: server-side chat state (replaces localStorage as
 * source of truth). Messages + files live in JSONB per owner.
 */
export const ARTEMIS_MULTITENANT_MIGRATION = `
  ALTER TABLE artemis_plugin_instances ADD COLUMN IF NOT EXISTS owner TEXT NOT NULL DEFAULT 'admin';
  CREATE INDEX IF NOT EXISTS artemis_plugin_instances_owner_idx ON artemis_plugin_instances (owner);
  ALTER TABLE artemis_ai_sessions ADD COLUMN IF NOT EXISTS owner TEXT NOT NULL DEFAULT 'admin';
  CREATE INDEX IF NOT EXISTS artemis_ai_sessions_owner_idx ON artemis_ai_sessions (owner);
  ALTER TABLE artemis_provider_keys ADD COLUMN IF NOT EXISTS owner TEXT NOT NULL DEFAULT 'admin';
  ALTER TABLE artemis_provider_keys ADD COLUMN IF NOT EXISTS granted_by TEXT;
  CREATE INDEX IF NOT EXISTS artemis_provider_keys_owner_idx ON artemis_provider_keys (owner);
  ALTER TABLE artemis_mcp_tokens ADD COLUMN IF NOT EXISTS owner TEXT NOT NULL DEFAULT 'admin';
  CREATE INDEX IF NOT EXISTS artemis_mcp_tokens_owner_idx ON artemis_mcp_tokens (owner);

  CREATE TABLE IF NOT EXISTS artemis_grants (
    owner TEXT PRIMARY KEY,
    plan VARCHAR(10) NOT NULL DEFAULT 'free',
    quota_tokens BIGINT,
    used_tokens BIGINT NOT NULL DEFAULT 0,
    granted_by TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS artemis_chat_sessions (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL DEFAULT 'admin',
    title TEXT NOT NULL DEFAULT 'New Conversation',
    messages JSONB NOT NULL DEFAULT '[]',
    files JSONB NOT NULL DEFAULT '[]',
    generated_code TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS artemis_chat_sessions_owner_idx ON artemis_chat_sessions (owner);
  CREATE INDEX IF NOT EXISTS artemis_chat_sessions_updated_idx ON artemis_chat_sessions (updated_at);
`;

/**
 * Per-endpoint BYOK slots.
 *
 * Several OpenAI-compatible endpoints (OpenAI, DeepSeek, Kimi, OpenRouter,
 * Ollama, vLLM…) share provider kind 'openai' but need DIFFERENT keys.
 * base_url scopes the slot: NULL = provider default endpoint, otherwise the
 * normalized endpoint URL. Resolution prefers the exact endpoint, then the
 * default slot.
 */
export const ARTEMIS_BASEURL_MIGRATION = `
  ALTER TABLE artemis_provider_keys ADD COLUMN IF NOT EXISTS base_url TEXT;
  CREATE INDEX IF NOT EXISTS artemis_provider_keys_owner_lookup_idx
    ON artemis_provider_keys (owner, project_id, provider);
`;

/**
 * Offered model catalog (what WE provide).
 *
 * The model picker lists ONLY these rows (+ the user's own custom models).
 * No mock entries: an admin adds real provider/model/endpoint triples here.
 * `key` selects which stored BYOK slot serves the model: the row's endpoint
 * (OpenAI-compatible) or the provider default when endpoint is NULL.
 */
export const ARTEMIS_OFFERED_MODELS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS artemis_offered_models (
    id TEXT PRIMARY KEY,
    label VARCHAR(120) NOT NULL,
    provider VARCHAR(30) NOT NULL,
    model VARCHAR(120) NOT NULL,
    endpoint TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    sort INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS artemis_offered_models_enabled_idx ON artemis_offered_models (enabled);
`;

// ─────────────────── Per-user custom AI models (storefront parity) ───────────
// Mirror of src/db/schema.ts artemisUserModels — this migration form is what
// init-db.ts applies idempotently at boot.
export const ARTEMIS_USER_MODELS_MIGRATION = `
CREATE TABLE IF NOT EXISTS artemis_user_models (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner       varchar(255) NOT NULL,
  label       varchar(120) NOT NULL,
  provider    varchar(30)  NOT NULL DEFAULT 'openai',
  model       varchar(160) NOT NULL,
  base_url    text,
  enabled     boolean NOT NULL DEFAULT true,
  sort        integer NOT NULL DEFAULT 0,
  created_at  text NOT NULL,
  updated_at  text NOT NULL
);
CREATE INDEX IF NOT EXISTS artemis_user_models_owner_idx ON artemis_user_models (owner);
CREATE INDEX IF NOT EXISTS artemis_user_models_owner_label_idx ON artemis_user_models (owner, label);
`;
