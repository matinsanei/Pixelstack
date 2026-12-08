/**
 * @fileoverview Quota grants for Artemis multitenancy.
 * @module services/grants.service
 *
 * One grant row per owner: plan free|paid, quotaTokens (NULL = unlimited),
 * usedTokens (gateway totalTokens accumulator). Admins bypass quotas.
 * Free-tier default quota comes from ARTEMIS_FREE_QUOTA_TOKENS and is
 * materialized on first use (explicit row, auditable, adjustable).
 */

import { eq } from 'drizzle-orm';
import { db, isDbReady } from '../db/connection.js';
import { artemisGrants, type ArtemisGrant } from '../db/schema.js';
import { logger } from '../config/logger.js';

const FREE_QUOTA = Number(process.env.ARTEMIS_FREE_QUOTA_TOKENS || 250_000);

export class QuotaExceededError extends Error {
  code = 'QUOTA_EXCEEDED';
  status = 402;
}

export async function getGrant(owner: string): Promise<ArtemisGrant | null> {
  if (!isDbReady()) return null;
  const rows = await db.select().from(artemisGrants).where(eq(artemisGrants.owner, owner));
  return rows[0] ?? null;
}

/** Materialize the free-tier grant on first use (idempotent). */
export async function ensureFreeGrant(owner: string): Promise<ArtemisGrant> {
  const existing = await getGrant(owner);
  if (existing) return existing;
  const now = new Date().toISOString();
  const row: ArtemisGrant = {
    owner,
    plan: 'free',
    quotaTokens: FREE_QUOTA,
    usedTokens: 0,
    grantedBy: 'system',
    createdAt: now,
    updatedAt: now,
  };
  try {
    await db.insert(artemisGrants).values(row);
  } catch {
    // Lost a race with another first-use — re-read.
    return (await getGrant(owner)) ?? row;
  }
  logger.info({ owner, quota: FREE_QUOTA }, 'Free grant materialized');
  return row;
}

/** Throw when the owner must not consume more gateway tokens. */
export async function checkQuota(owner: string, isAdmin: boolean): Promise<ArtemisGrant | null> {
  if (isAdmin) return null;
  if (!isDbReady()) return null;
  const grant = await ensureFreeGrant(owner);
  if (grant.quotaTokens != null && grant.usedTokens >= grant.quotaTokens) {
    throw new QuotaExceededError(
      `AI quota exhausted for ${owner} (plan: ${grant.plan}, used ${grant.usedTokens}/${grant.quotaTokens}). Ask an admin for a higher plan.`
    );
  }
  return grant;
}

export async function addUsage(owner: string, tokens: number): Promise<void> {
  if (!isDbReady() || !tokens || tokens <= 0) return;
  const grant = await getGrant(owner);
  if (!grant) return;
  const now = new Date().toISOString();
  await db
    .update(artemisGrants)
    .set({ usedTokens: grant.usedTokens + Math.ceil(tokens), updatedAt: now })
    .where(eq(artemisGrants.owner, owner));
}

export async function setGrant(
  owner: string,
  input: { plan?: 'free' | 'paid'; quotaTokens?: number | null },
  grantedBy: string
): Promise<ArtemisGrant> {
  if (!isDbReady()) throw new Error('Database unavailable');
  const now = new Date().toISOString();
  const existing = await getGrant(owner);
  if (!existing) {
    const row: ArtemisGrant = {
      owner,
      plan: input.plan ?? 'free',
      quotaTokens: input.quotaTokens === undefined ? FREE_QUOTA : input.quotaTokens,
      usedTokens: 0,
      grantedBy,
      createdAt: now,
      updatedAt: now,
    };
    await db.insert(artemisGrants).values(row);
    logger.info({ owner, plan: row.plan }, 'Grant created');
    return row;
  }
  const patch: Partial<ArtemisGrant> = { updatedAt: now, grantedBy };
  if (input.plan) patch.plan = input.plan;
  if (input.quotaTokens !== undefined) patch.quotaTokens = input.quotaTokens;
  await db.update(artemisGrants).set(patch).where(eq(artemisGrants.owner, owner));
  return { ...existing, ...patch } as ArtemisGrant;
}

export async function resetUsage(owner: string, grantedBy: string): Promise<ArtemisGrant | null> {
  if (!isDbReady()) return null;
  const grant = await getGrant(owner);
  if (!grant) return null;
  await db
    .update(artemisGrants)
    .set({ usedTokens: 0, grantedBy, updatedAt: new Date().toISOString() })
    .where(eq(artemisGrants.owner, owner));
  logger.info({ owner, by: grantedBy }, 'Grant usage reset');
  return { ...grant, usedTokens: 0 };
}

export async function listGrants(): Promise<ArtemisGrant[]> {
  if (!isDbReady()) return [];
  return db.select().from(artemisGrants);
}
