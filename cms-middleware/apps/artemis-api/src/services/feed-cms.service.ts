/**
 * @fileoverview Feed CMS service — mini content layer for feed plugins
 * @module services/feed-cms
 *
 * Pure logic (fractional ordering, schema-subset validation, AI manifest)
 * is DB-free and unit-tested. DB access is thin raw SQL, same style as
 * the rest of artemis-api (db.$client.unsafe).
 *
 * Schema-subset philosophy (allowlist, not blocklist):
 *   - flat only: no nested objects, no arrays-of-objects
 *   - field types: text | longtext | number | boolean | enum | image | product
 *   - strict props: unknown keys are rejected, not ignored
 * The same schema drives: AI generation constraints, builder props-form,
 * publish validation. One source of truth.
 */

import { createHash, randomBytes } from 'crypto';
import { db } from '../db/connection.js';
import { logger } from '../config/logger.js';

// ---------------------------------------------------------------- types

export type FeedPluginStatus = 'draft' | 'published' | 'deprecated';
export type FeedFieldType =
  | 'text'
  | 'longtext'
  | 'number'
  | 'boolean'
  | 'enum'
  | 'image'
  | 'product';

export interface FeedFieldDef {
  type: FeedFieldType;
  label?: string;
  hint?: string;
  required?: boolean;
  default?: unknown;
  maxLength?: number;
  min?: number;
  max?: number;
  options?: string[];
}

export interface FeedPluginSchema {
  properties: Record<string, FeedFieldDef>;
  required?: string[];
}

export interface FeedPeekDef {
  /** prop names shown in the collapsed strip */
  fields: string[];
  collapsed_px?: number;
  expanded_cap_px?: number;
}

export interface FeedPlugin {
  slug: string;
  name: string;
  description: string;
  status: FeedPluginStatus;
  position: number;
  component_id: string;
  schema: FeedPluginSchema;
  peek: FeedPeekDef;
  live_version: number;
  owner: string;
  created_at: string;
  updated_at: string;
}

export interface FeedPluginVersion {
  id: string;
  plugin_slug: string;
  version: number;
  code_hash: string;
  schema_snapshot: FeedPluginSchema;
  created_at: string;
}

export interface FeedDraftStackItem {
  plugin_slug: string;
  version: number;
  props: Record<string, unknown>;
  hero?: boolean;
}

export interface FeedDraft {
  id: string;
  owner: string;
  intent: Record<string, unknown>;
  stack: FeedDraftStackItem[];
  status: 'open' | 'published' | 'abandoned';
  history: Array<{ at: string; stack: FeedDraftStackItem[] }>;
  created_at: string;
  updated_at: string;
}

export interface FeedTemplate {
  slug: string;
  name: string;
  stack: FeedDraftStackItem[];
  position: number;
  status: 'published' | 'draft';
  created_at: string;
  updated_at: string;
}

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export const MAX_HERO_PER_POST = 1;
export const MAX_ATTACHMENTS_PER_POST = 4;
export const DRAFT_HISTORY_CAP = 20;

const FIELD_TYPES: FeedFieldType[] = [
  'text',
  'longtext',
  'number',
  'boolean',
  'enum',
  'image',
  'product',
];

// ------------------------------------------------------- pure: ordering

/**
 * Fractional rank between two neighbours. Returns null when the gap is
 * too small and the caller must rebalance (evenly re-space) instead.
 */
export function reorderPosition(
  prev: number | null,
  next: number | null,
): number | null {
  const STEP = 1024;
  if (prev == null && next == null) return 1000;
  if (prev == null) return (next as number) - STEP;
  if (next == null) return prev + STEP;
  if (next - prev < 1e-6) return null;
  return (prev + next) / 2;
}

/** Evenly re-space positions: 1024, 2048, ... (stable by current order). */
export function rebalancePositions(slugsInOrder: string[]): Map<string, number> {
  const out = new Map<string, number>();
  slugsInOrder.forEach((slug, i) => out.set(slug, (i + 1) * 1024));
  return out;
}

// ------------------------------------------------- pure: schema validation

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Validate the schema ITSELF (gate that keeps AI-readable schemas sane). */
export function validatePluginSchema(schema: unknown): string[] {
  const errors: string[] = [];
  if (!isRecord(schema)) return ['schema must be an object'];
  const props = (schema as Record<string, unknown>).properties;
  if (!isRecord(props)) return ['schema.properties must be an object'];
  const required = (schema as Record<string, unknown>).required;
  if (required !== undefined) {
    if (!Array.isArray(required) || !required.every((r) => typeof r === 'string')) {
      errors.push('schema.required must be string[]');
    } else {
      for (const r of required) {
        if (!isRecord(props[r])) errors.push(`required field '${r}' missing from properties`);
      }
    }
  }
  for (const [name, def] of Object.entries(props)) {
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(name)) {
      errors.push(`field '${name}': name must be snake_case [a-z0-9_]`);
      continue;
    }
    if (!isRecord(def)) {
      errors.push(`field '${name}': definition must be an object`);
      continue;
    }
    const type = (def as Record<string, unknown>).type;
    if (!FIELD_TYPES.includes(type as FeedFieldType)) {
      errors.push(`field '${name}': unknown type '${String(type)}' (flat subset only, no nesting)`);
      continue;
    }
    if (type === 'object' || type === 'array') {
      errors.push(`field '${name}': nested types are forbidden (flat only)`);
    }
    const maxLength = (def as Record<string, unknown>).maxLength;
    if (maxLength !== undefined && !(typeof maxLength === 'number' && maxLength > 0)) {
      errors.push(`field '${name}': maxLength must be a positive number`);
    }
    const options = (def as Record<string, unknown>).options;
    if (type === 'enum') {
      if (!Array.isArray(options) || options.length === 0 || !options.every((o) => typeof o === 'string')) {
        errors.push(`field '${name}': enum requires non-empty string[] options`);
      }
    }
    for (const bound of ['min', 'max'] as const) {
      const v = (def as Record<string, unknown>)[bound];
      if (v !== undefined && typeof v !== 'number') {
        errors.push(`field '${name}': ${bound} must be a number`);
      }
    }
  }
  return errors;
}

function checkValue(type: FeedFieldType, value: unknown, def: FeedFieldDef, path: string): string[] {
  switch (type) {
    case 'text':
    case 'longtext':
    case 'image':
    case 'product':
      if (typeof value !== 'string') return [`${path}: expected string`];
      if (def.required && value.trim() === '') return [`${path}: required, must not be empty`];
      if (def.maxLength !== undefined && value.length > def.maxLength) {
        return [`${path}: exceeds maxLength ${def.maxLength}`];
      }
      if ((type === 'image' || type === 'product') && value !== '' && !/^(https?:\/\/|\/)/.test(value)) {
        return [`${path}: must be an http(s) URL or site-relative path`];
      }
      return [];
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) return [`${path}: expected number`];
      if (def.min !== undefined && value < def.min) return [`${path}: below min ${def.min}`];
      if (def.max !== undefined && value > def.max) return [`${path}: above max ${def.max}`];
      return [];
    case 'boolean':
      return typeof value === 'boolean' ? [] : [`${path}: expected boolean`];
    case 'enum':
      return def.options?.includes(value as string)
        ? []
        : [`${path}: must be one of [${(def.options ?? []).join(', ')}]`];
    default:
      return [`${path}: unknown field type`];
  }
}

/** Strict props validation: unknown keys rejected, required enforced. */
export function validatePropsAgainstSchema(
  schema: FeedPluginSchema,
  props: unknown,
): string[] {
  if (!isRecord(props)) return ['props must be an object'];
  const errors: string[] = [];
  const properties = schema.properties ?? {};
  for (const key of Object.keys(props)) {
    if (!isRecord(properties[key])) errors.push(`unknown prop '${key}' (strict schema)`);
  }
  const required = new Set(schema.required ?? []);
  for (const [name, def] of Object.entries(properties)) {
    const has = Object.prototype.hasOwnProperty.call(props, name);
    const isRequired = required.has(name) || def.required === true;
    if (!has) {
      if (isRequired) errors.push(`missing required prop '${name}'`);
      continue;
    }
    errors.push(...checkValue(def.type, (props as Record<string, unknown>)[name], def, name));
  }
  return errors;
}

/** Validate a whole post stack: hero count, attachment cap, per-item props. */
export function validateDraftStack(
  stack: unknown,
  getSchema: (slug: string) => FeedPluginSchema | null,
): string[] {
  const errors: string[] = [];
  if (!Array.isArray(stack)) return ['stack must be an array'];
  if (stack.length === 0) return ['stack must not be empty'];
  const heroes = stack.filter((s) => isRecord(s) && (s as Record<string, unknown>).hero === true);
  if (heroes.length > MAX_HERO_PER_POST) {
    errors.push(`at most ${MAX_HERO_PER_POST} hero per post`);
  }
  if (stack.length > MAX_HERO_PER_POST + MAX_ATTACHMENTS_PER_POST) {
    errors.push(`at most ${MAX_ATTACHMENTS_PER_POST} attachments per post`);
  }
  const seen = new Set<string>();
  stack.forEach((item, i) => {
    if (!isRecord(item)) {
      errors.push(`stack[${i}]: must be an object`);
      return;
    }
    const slug = (item as Record<string, unknown>).plugin_slug;
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) {
      errors.push(`stack[${i}]: bad plugin_slug`);
      return;
    }
    if (seen.has(slug)) errors.push(`stack[${i}]: duplicate plugin '${slug}'`);
    seen.add(slug);
    const schema = getSchema(slug);
    if (!schema) {
      errors.push(`stack[${i}]: unknown plugin '${slug}'`);
      return;
    }
    for (const e of validatePropsAgainstSchema(schema, (item as Record<string, unknown>).props ?? {})) {
      errors.push(`stack[${i}].${e}`);
    }
  });
  return errors;
}

// ------------------------------------------------------- pure: AI manifest

export interface AiManifestField {
  name: string;
  type: FeedFieldType;
  required: boolean;
  options?: string[];
  maxLength?: number;
  hint?: string;
}

export interface AiManifestEntry {
  slug: string;
  name: string;
  description: string;
  live_version: number;
  fields: AiManifestField[];
  peek_fields: string[];
  collapsed_px: number;
  expanded_cap_px: number;
}

/**
 * Compact manifest for AI context: trimmed schemas, no code, no history.
 * This is what the builder chat reads — AI can only pick from this list.
 */
export function buildAiManifest(plugins: FeedPlugin[]): AiManifestEntry[] {
  return plugins
    .filter((p) => p.status === 'published')
    .sort((a, b) => a.position - b.position)
    .map((p) => {
      const required = new Set(p.schema.required ?? []);
      const fields: AiManifestField[] = Object.entries(p.schema.properties ?? {}).map(
        ([name, def]) => ({
          name,
          type: def.type,
          required: required.has(name) || def.required === true,
          ...(def.options ? { options: def.options } : {}),
          ...(def.maxLength !== undefined ? { maxLength: def.maxLength } : {}),
          ...(def.hint ? { hint: def.hint } : {}),
        }),
      );
      return {
        slug: p.slug,
        name: p.name,
        description: p.description,
        live_version: p.live_version,
        fields,
        peek_fields: p.peek.fields ?? [],
        collapsed_px: p.peek.collapsed_px ?? 420,
        expanded_cap_px: p.peek.expanded_cap_px ?? 640,
      };
    });
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

export function newDraftId(): string {
  return randomBytes(16).toString('hex');
}

export function nowIso(): string {
  return new Date().toISOString();
}

// ------------------------------------------------------------------ DB

type UnsafeDb = { $client: { unsafe: (q: string, params?: unknown[]) => Promise<unknown> } };

function udb(): UnsafeDb {
  return db as unknown as UnsafeDb;
}

/** postgres.js returns the row array directly (NOT `{ rows }`). */
async function q(sql: string, params: unknown[] = []): Promise<Record<string, unknown>[]> {
  const res = await udb().$client.unsafe(sql, params);
  return Array.isArray(res) ? (res as Record<string, unknown>[]) : ((res as any)?.rows ?? []);
}

function rowToPlugin(r: Record<string, unknown>): FeedPlugin {
  return {
    slug: r.slug as string,
    name: r.name as string,
    description: (r.description as string) ?? '',
    status: r.status as FeedPluginStatus,
    position: Number(r.position),
    component_id: r.component_id as string,
    schema: (r.schema as FeedPluginSchema) ?? { properties: {} },
    peek: (r.peek as FeedPeekDef) ?? { fields: [] },
    live_version: Number(r.live_version ?? 0),
    owner: (r.owner as string) ?? 'admin',
    created_at: r.created_at as string,
    updated_at: r.updated_at as string,
  };
}

export async function listPublishedPlugins(): Promise<FeedPlugin[]> {
  const res = await q(
    `SELECT * FROM feed_plugins WHERE status = 'published' ORDER BY position ASC, slug ASC`,
  );
  return res.map(rowToPlugin);
}

export async function listAllPlugins(): Promise<FeedPlugin[]> {
  const res = await q(
    `SELECT * FROM feed_plugins ORDER BY position ASC, slug ASC`,
  );
  return res.map(rowToPlugin);
}

export async function getPlugin(slug: string): Promise<FeedPlugin | null> {
  const res = await q(`SELECT * FROM feed_plugins WHERE slug = $1`, [slug]);
  const rows = res;
  return rows.length ? rowToPlugin(rows[0]) : null;
}

export interface UpsertPluginInput {
  slug: string;
  name: string;
  description?: string;
  status?: FeedPluginStatus;
  position?: number;
  component_id: string;
  schema: FeedPluginSchema;
  peek?: FeedPeekDef;
}

export async function upsertPlugin(input: UpsertPluginInput, owner: string): Promise<FeedPlugin> {
  const now = nowIso();
  const res = await q(
    `INSERT INTO feed_plugins
       (slug, name, description, status, position, component_id, schema, peek, live_version, owner, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8, 0, $9, $10, $10)
     ON CONFLICT (slug) DO UPDATE SET
       name = EXCLUDED.name,
       description = EXCLUDED.description,
       status = EXCLUDED.status,
       position = EXCLUDED.position,
       component_id = EXCLUDED.component_id,
       schema = EXCLUDED.schema,
       peek = EXCLUDED.peek,
       owner = EXCLUDED.owner,
       updated_at = EXCLUDED.updated_at
     RETURNING *`,
    [
      input.slug,
      input.name,
      input.description ?? '',
      input.status ?? 'draft',
      input.position ?? 1000,
      input.component_id,
      JSON.stringify(input.schema),
      JSON.stringify(input.peek ?? { fields: [] }),
      owner,
      now,
    ],
  );
  return rowToPlugin(res[0]);
}

export async function setPluginPosition(slug: string, position: number): Promise<FeedPlugin | null> {
  const res = await q(
    `UPDATE feed_plugins SET position = $2, updated_at = $3 WHERE slug = $1 RETURNING *`,
    [slug, position, nowIso()],
  );
  const rows = res;
  return rows.length ? rowToPlugin(rows[0]) : null;
}

export async function setPluginStatus(slug: string, status: FeedPluginStatus): Promise<FeedPlugin | null> {
  const res = await q(
    `UPDATE feed_plugins SET status = $2, updated_at = $3 WHERE slug = $1 RETURNING *`,
    [slug, status, nowIso()],
  );
  const rows = res;
  return rows.length ? rowToPlugin(rows[0]) : null;
}

/**
 * Publish = immutable snapshot. Single atomic INSERT (version = max+1),
 * then bump live_version. No UPDATE/DELETE path exists for versions —
 * old posts pin (slug, version) forever.
 */
export async function publishPluginVersion(
  slug: string,
  codeHash: string,
): Promise<FeedPluginVersion> {
  const plugin = await getPlugin(slug);
  if (!plugin) throw new Error(`unknown plugin '${slug}'`);
  const now = nowIso();
  const ins = await q(
    `INSERT INTO feed_plugin_versions (id, plugin_slug, version, code_hash, schema_snapshot, created_at)
     SELECT $1, $2, COALESCE(MAX(version), 0) + 1, $3, $4, $5
     FROM feed_plugin_versions WHERE plugin_slug = $2
     RETURNING *`,
    [`${slug}:pending`, slug, codeHash, JSON.stringify(plugin.schema), now],
  );
  const row = ins[0];
  const version = Number(row.version);
  const id = `${slug}:v${version}`;
  await udb().$client.unsafe(`UPDATE feed_plugin_versions SET id = $2 WHERE id = $1`, [
    `${slug}:pending`,
    id,
  ]);
  await udb().$client.unsafe(
    `UPDATE feed_plugins SET live_version = $2, status = 'published', updated_at = $3 WHERE slug = $1`,
    [slug, version, now],
  );
  logger.info({ slug, version }, 'Feed plugin version published (immutable)');
  return {
    id,
    plugin_slug: slug,
    version,
    code_hash: codeHash,
    schema_snapshot: plugin.schema,
    created_at: now,
  };
}

export async function listPluginVersions(slug: string): Promise<FeedPluginVersion[]> {
  const res = await q(
    `SELECT * FROM feed_plugin_versions WHERE plugin_slug = $1 ORDER BY version DESC`,
    [slug],
  );
  return res.map((r) => ({
    id: r.id as string,
    plugin_slug: r.plugin_slug as string,
    version: Number(r.version),
    code_hash: r.code_hash as string,
    schema_snapshot: r.schema_snapshot as FeedPluginSchema,
    created_at: r.created_at as string,
  }));
}

// ---------------------------------------------------------------- drafts

function rowToDraft(r: Record<string, unknown>): FeedDraft {
  return {
    id: r.id as string,
    owner: r.owner as string,
    intent: (r.intent as Record<string, unknown>) ?? {},
    stack: (r.stack as FeedDraftStackItem[]) ?? [],
    status: (r.status as FeedDraft['status']) ?? 'open',
    history: (r.history as FeedDraft['history']) ?? [],
    created_at: r.created_at as string,
    updated_at: r.updated_at as string,
  };
}

export async function createDraft(
  owner: string,
  intent: Record<string, unknown>,
  stack: FeedDraftStackItem[] = [],
): Promise<FeedDraft> {
  const now = nowIso();
  const id = newDraftId();
  const res = await q(
    `INSERT INTO feed_drafts (id, owner, intent, stack, status, history, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'open','[]',$5,$5) RETURNING *`,
    [id, owner, JSON.stringify(intent), JSON.stringify(stack), now],
  );
  return rowToDraft(res[0]);
}

export async function getDraft(id: string, owner: string): Promise<FeedDraft | null> {
  const res = await q(
    `SELECT * FROM feed_drafts WHERE id = $1 AND (owner = $2 OR $2 = 'admin')`,
    [id, owner],
  );
  const rows = res;
  return rows.length ? rowToDraft(rows[0]) : null;
}

export async function updateDraftStack(
  id: string,
  owner: string,
  stack: FeedDraftStackItem[],
): Promise<FeedDraft | null> {
  const current = await getDraft(id, owner);
  if (!current || current.status !== 'open') return null;
  const history = [...current.history, { at: nowIso(), stack: current.stack }].slice(-DRAFT_HISTORY_CAP);
  const res = await q(
    `UPDATE feed_drafts SET stack = $2, history = $3, updated_at = $4
     WHERE id = $1 AND status = 'open' RETURNING *`,
    [id, JSON.stringify(stack), JSON.stringify(history), nowIso()],
  );
  const rows = res;
  return rows.length ? rowToDraft(rows[0]) : null;
}

export async function setDraftStatus(
  id: string,
  owner: string,
  status: FeedDraft['status'],
): Promise<FeedDraft | null> {
  const res = await q(
    `UPDATE feed_drafts SET status = $3, updated_at = $4
     WHERE id = $1 AND (owner = $2 OR $2 = 'admin') RETURNING *`,
    [id, owner, status, nowIso()],
  );
  const rows = res;
  return rows.length ? rowToDraft(rows[0]) : null;
}

// -------------------------------------------------------------- templates

function rowToTemplate(r: Record<string, unknown>): FeedTemplate {
  return {
    slug: r.slug as string,
    name: r.name as string,
    stack: (r.stack as FeedDraftStackItem[]) ?? [],
    position: Number(r.position),
    status: (r.status as FeedTemplate['status']) ?? 'published',
    created_at: r.created_at as string,
    updated_at: r.updated_at as string,
  };
}

export async function listTemplates(): Promise<FeedTemplate[]> {
  const res = await q(
    `SELECT * FROM feed_templates WHERE status = 'published' ORDER BY position ASC, slug ASC`,
  );
  return res.map(rowToTemplate);
}

export async function upsertTemplate(
  slug: string,
  name: string,
  stack: FeedDraftStackItem[],
  position = 1000,
): Promise<FeedTemplate> {
  const now = nowIso();
  const res = await q(
    `INSERT INTO feed_templates (slug, name, stack, position, status, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'published',$5,$5)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, stack = EXCLUDED.stack,
       position = EXCLUDED.position, updated_at = EXCLUDED.updated_at
     RETURNING *`,
    [slug, name, JSON.stringify(stack), position, now],
  );
  return rowToTemplate(res[0]);
}
