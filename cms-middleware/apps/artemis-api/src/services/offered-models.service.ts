/**
 * @fileoverview Offered model catalog (what WE provide).
 * @module services/offered-models.service
 *
 * The model picker lists ONLY enabled rows here (+ the user's own custom
 * models). No mocks: admins add real provider/model/endpoint triples.
 * Seeded once with the known-good defaults; admins curate afterwards.
 */

import { randomBytes } from 'crypto';
import { asc, eq } from 'drizzle-orm';
import { db, isDbReady } from '../db/connection.js';
import { artemisOfferedModels, type ArtemisOfferedModel } from '../db/schema.js';
import { logger } from '../config/logger.js';

const SEED: { label: string; provider: string; model: string; endpoint: string | null }[] = [
  { label: 'GPT-4o Mini', provider: 'openai', model: 'gpt-4o-mini', endpoint: null },
  { label: 'Claude Haiku', provider: 'anthropic', model: 'claude-3-5-haiku-20241022', endpoint: null },
  { label: 'Gemini Flash', provider: 'google', model: 'gemini-2.0-flash', endpoint: null },
  { label: 'DeepSeek Chat', provider: 'openai', model: 'deepseek-chat', endpoint: 'https://api.deepseek.com/v1' },
];

function needDb() {
  if (!isDbReady()) throw new Error('Database unavailable');
}

export async function listOfferedModels(adminAll = false): Promise<ArtemisOfferedModel[]> {
  needDb();
  const rows = await db.select().from(artemisOfferedModels).orderBy(asc(artemisOfferedModels.sort));
  const enabled = rows.filter((r) => r.enabled);
  if (enabled.length === 0 && !adminAll) {
    // First run before any admin curation: seed known-good defaults once.
    await seedOfferedModels();
    return (await db.select().from(artemisOfferedModels).orderBy(asc(artemisOfferedModels.sort))).filter((r) => r.enabled);
  }
  return adminAll ? rows : enabled;
}

async function seedOfferedModels(): Promise<void> {
  const now = new Date().toISOString();
  let sort = 0;
  for (const s of SEED) {
    await db
      .insert(artemisOfferedModels)
      .values({
        id: `om_${randomBytes(6).toString('hex')}`,
        label: s.label,
        provider: s.provider,
        model: s.model,
        endpoint: s.endpoint,
        enabled: true,
        sort: sort++,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }
  logger.info('Offered models seeded with defaults');
}

export async function addOfferedModel(input: {
  label: string;
  provider: string;
  model: string;
  endpoint?: string | null;
}): Promise<ArtemisOfferedModel> {
  needDb();
  const providers = ['openai', 'anthropic', 'google'];
  if (!providers.includes(input.provider)) throw new Error(`provider must be one of: ${providers.join(', ')}`);
  if (!input.label?.trim() || !input.model?.trim()) throw new Error('label and model are required');
  const now = new Date().toISOString();
  const row: ArtemisOfferedModel = {
    id: `om_${randomBytes(6).toString('hex')}`,
    label: input.label.trim().slice(0, 120),
    provider: input.provider,
    model: input.model.trim().slice(0, 120),
    endpoint: input.endpoint?.trim() || null,
    enabled: true,
    sort: 999,
    createdAt: now,
    updatedAt: now,
  };
  await db.insert(artemisOfferedModels).values(row);
  return row;
}

export async function setOfferedModelEnabled(id: string, enabled: boolean): Promise<boolean> {
  needDb();
  await db
    .update(artemisOfferedModels)
    .set({ enabled, updatedAt: new Date().toISOString() })
    .where(eq(artemisOfferedModels.id, id));
  return true;
}

export async function deleteOfferedModel(id: string): Promise<boolean> {
  needDb();
  await db.delete(artemisOfferedModels).where(eq(artemisOfferedModels.id, id));
  return true;
}
