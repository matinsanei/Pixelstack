/**
 * @fileoverview Per-user custom model registry — the storefront "AI" tab lets
 * a user define their own models and endpoints (OpenAI-compatible AND
 * pre-configurable provider kinds) so the feed composer streams through
 * exactly what they configured. Rows live in `artemis_user_models`, scoped
 * by owner email (same identity the BYOK vault uses).
 *
 * Row shape mirrors artemis_offered_models so client model rows
 * ({id, name, provider, model, endpoint}) stay interchangeable.
 *
 * DDL lives in src/scripts/init-db.ts (ARTEMIS_USER_MODELS_MIGRATION) —
 * applied idempotently at boot like every other artemis_* table.
 */

import { logger } from '../config/logger.js';
import { db, isDbReady } from '../db/connection.js';
import { and, eq } from 'drizzle-orm';
import { artemisUserModels } from '../db/schema.js';
import type { ProviderKind } from './ai-provider-gateway.service.js';

export interface UserModel {
  id: string;
  owner: string;
  label: string;
  model: string;
  provider: ProviderKind;
  baseUrl: string | null;
  enabled: boolean;
  createdAt: string;
}

const MAX_PER_OWNER = 40;
const KINDS: ProviderKind[] = ['openai', 'anthropic', 'google'];

function ts(): string {
  return new Date().toISOString();
}

export async function listUserModels(owner: string): Promise<UserModel[]> {
  if (!isDbReady() || !owner) return [];
  try {
    const rows = await db
      .select()
      .from(artemisUserModels)
      .where(eq(artemisUserModels.owner, owner))
      .limit(MAX_PER_OWNER);
    return rows.map((r) => ({
      id: r.id,
      owner: r.owner,
      label: r.label,
      model: r.model,
      provider: (KINDS.includes(r.provider as ProviderKind) ? r.provider : 'openai') as ProviderKind,
      baseUrl: r.baseUrl ?? null,
      enabled: r.enabled !== false,
      createdAt: r.createdAt,
    }));
  } catch (e: any) {
    logger.warn({ error: e?.message, owner }, 'listUserModels failed');
    return [];
  }
}

/** Create or update (replace by owner+label) a user model. */
export async function upsertUserModel(
  owner: string,
  input: { label: string; model: string; provider: ProviderKind; baseUrl?: string | null },
): Promise<{ ok: boolean; model?: UserModel; error?: string }> {
  if (!isDbReady()) return { ok: false, error: 'db-unavailable' };
  if (!owner || !KINDS.includes(input.provider)) return { ok: false, error: 'invalid provider' };
  const label = (input.label || '').toString().trim().slice(0, 120);
  const model = (input.model || '').toString().trim().slice(0, 160);
  const baseUrl = (input.baseUrl || '').toString().trim() || null;
  if (!label || !model) return { ok: false, error: 'label and model are required' };
  if (!/^[\w.:\-/ ]+$/.test(model)) return { ok: false, error: 'model id contains illegal characters' };
  if (baseUrl && !/^https?:\/\//i.test(baseUrl)) return { ok: false, error: 'endpoint must be an http(s) URL' };
  if (baseUrl && baseUrl.length > 512) return { ok: false, error: 'endpoint too long' };
  try {
    const existing = await db
      .select()
      .from(artemisUserModels)
      .where(and(eq(artemisUserModels.owner, owner), eq(artemisUserModels.label, label)))
      .limit(1);
    if (existing[0]) {
      const updated = await db
        .update(artemisUserModels)
        .set({ model, provider: input.provider, baseUrl, enabled: true, updatedAt: ts() })
        .where(eq(artemisUserModels.id, existing[0].id))
        .returning();
      const r = updated[0];
      return { ok: true, model: toModel(r) };
    }
    const count = await db
      .select({ id: artemisUserModels.id })
      .from(artemisUserModels)
      .where(eq(artemisUserModels.owner, owner))
      .limit(MAX_PER_OWNER + 1);
    if (count.length > MAX_PER_OWNER) return { ok: false, error: `at most ${MAX_PER_OWNER} models per owner` };
    const inserted = await db
      .insert(artemisUserModels)
      .values({ owner, label, model, provider: input.provider, baseUrl, enabled: true, createdAt: ts(), updatedAt: ts() })
      .returning();
    return { ok: true, model: toModel(inserted[0]) };
  } catch (e: any) {
    logger.warn({ error: e?.message, owner }, 'upsertUserModel failed');
    return { ok: false, error: e?.message || 'failed' };
  }
}

export async function deleteUserModel(owner: string, id: string): Promise<boolean> {
  if (!isDbReady() || !owner || !id) return false;
  try {
    const res = await db
      .delete(artemisUserModels)
      .where(and(eq(artemisUserModels.owner, owner), eq(artemisUserModels.id, id)))
      .returning();
    return res.length > 0;
  } catch (e: any) {
    logger.warn({ error: e?.message, owner, id }, 'deleteUserModel failed');
    return false;
  }
}

function toModel(r: typeof artemisUserModels.$inferSelect): UserModel {
  return {
    id: r.id,
    owner: r.owner,
    label: r.label,
    model: r.model,
    provider: (KINDS.includes(r.provider as ProviderKind) ? r.provider : 'openai') as ProviderKind,
    baseUrl: r.baseUrl ?? null,
    enabled: r.enabled !== false,
    createdAt: r.createdAt,
  };
}
