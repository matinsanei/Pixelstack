/**
 * @fileoverview Feed CMS persistence — raw SQL migrations
 * @module db/schema/feed-cms.schema
 *
 * Minimal, backend-owned CMS for feed plugins. Replaces the payload-cms
 * dependency for everything the storefront feed needs:
 *   - which plugins are feed-enabled, in what FLAT order (no nesting)
 *   - the JSON Schema per plugin = the single contract AI reads,
 *     the builder props-form renders from, and publish validates against
 *   - immutable published versions (old posts pin a version, updates
 *     never break live posts)
 *   - post drafts (builder handoff: hub composer -> artemis builder)
 *   - preset templates (preset prop bundles for one-click posts)
 *
 * Code itself stays where it is (plugins dir / components vault /
 * existing transpile pipeline). This layer is content + ordering only.
 *
 * Conventions (match the rest of artemis-api):
 *   - TEXT timestamps, ISO strings, NOT NULL
 *   - owner TEXT NOT NULL DEFAULT 'admin' on tenant tables
 *   - Applied idempotently by scripts/init-db.ts
 */

export const FEED_CMS_MIGRATION = `
  CREATE TABLE IF NOT EXISTS feed_plugins (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft',
    position DOUBLE PRECISION NOT NULL DEFAULT 1000,
    component_id TEXT NOT NULL,
    schema JSONB NOT NULL DEFAULT '{}',
    peek JSONB NOT NULL DEFAULT '{}',
    live_version INTEGER NOT NULL DEFAULT 0,
    owner TEXT NOT NULL DEFAULT 'admin',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS feed_plugins_status_idx ON feed_plugins (status);
  CREATE INDEX IF NOT EXISTS feed_plugins_position_idx ON feed_plugins (status, position);

  CREATE TABLE IF NOT EXISTS feed_plugin_versions (
    id TEXT PRIMARY KEY,
    plugin_slug TEXT NOT NULL REFERENCES feed_plugins(slug) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    code_hash TEXT NOT NULL,
    schema_snapshot JSONB NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(plugin_slug, version)
  );
  CREATE INDEX IF NOT EXISTS feed_plugin_versions_slug_idx
    ON feed_plugin_versions (plugin_slug, version DESC);

  CREATE TABLE IF NOT EXISTS feed_drafts (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL,
    intent JSONB NOT NULL DEFAULT '{}',
    stack JSONB NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'open',
    history JSONB NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS feed_drafts_owner_idx ON feed_drafts (owner, updated_at DESC);

  CREATE TABLE IF NOT EXISTS feed_templates (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    stack JSONB NOT NULL DEFAULT '[]',
    position DOUBLE PRECISION NOT NULL DEFAULT 1000,
    status TEXT NOT NULL DEFAULT 'published',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS feed_templates_status_idx ON feed_templates (status, position);
`;
