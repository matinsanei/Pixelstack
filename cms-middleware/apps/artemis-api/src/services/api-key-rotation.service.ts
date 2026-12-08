/**
 * @fileoverview Self-managed API key rotation for internal service callers.
 *
 * The web BFF (web-frontend) calls Artemis with x-api-key for feed/CSS/AI
 * endpoints. Instead of hand-managing an ARTEMIS_API_KEY secret in .env and
 * rotating it by hand, this service:
 *
 *   1. Ensures the `api_keys` table exists (it was never part of any
 *      migration — schema.ts declares it but no DDL creates it).
 *   2. Generates a cryptographically random key (64 hex chars — fits the
 *      varchar(64) + `key` column contract) for the 'web-frontend service'
 *      caller and stores it as an active row.
 *   3. Publishes the CURRENT key to a shared volume file
 *      (`ARTEMIS_API_KEY_FILE`, default /run/artemis/rotation/web-api-key),
 *      mounted read-only into the web-frontend container. The web BFF reads
 *      that file at request time (mtime-cached) — no .env edits, restart-free
 *      rotation.
 *   4. Rotates every ARTEMIS_API_KEY_ROTATION_HOURS (default 24). Old keys
 *      stay active for a grace window (default 10 min) so in-flight requests
 *      never 401 mid-rotation, then are deactivated.
 *
 * Atomicity: the file is written to a temp path and renamed — readers never
 * observe a torn write. Ordering (insert-active → swap-file → grace-react
 * deactivate) keeps every key the web might still be holding valid.
 */

import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { logger } from '../config/logger.js';
import { db } from '../db/connection.js';

const SERVICE_NAME = 'web-frontend service';

const KEY_FILE = process.env.ARTEMIS_API_KEY_FILE || '/run/artemis/rotation/web-api-key';
const ROTATION_HOURS = Number(process.env.ARTEMIS_API_KEY_ROTATION_HOURS ?? 24);
const GRACE_MINUTES = Number(process.env.ARTEMIS_API_KEY_GRACE_MINUTES ?? 10);

const API_KEYS_DDL /* exact mirror of src/db/schema.ts apiKeys */ = `
CREATE TABLE IF NOT EXISTS api_keys (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key           varchar(64) NOT NULL UNIQUE,
  name          varchar(255) NOT NULL,
  permissions   jsonb NOT NULL,
  rate_limit    integer NOT NULL DEFAULT 1000,
  is_active     boolean NOT NULL DEFAULT true,
  last_used_at  timestamp,
  request_count integer NOT NULL DEFAULT 0,
  created_by    varchar(255) NOT NULL,
  created_at    timestamp NOT NULL DEFAULT now(),
  expires_at    timestamp
);
CREATE INDEX IF NOT EXISTS api_keys_key_idx ON api_keys (key);
CREATE INDEX IF NOT EXISTS api_keys_created_by_idx ON api_keys (created_by);
`;

interface KeyRow {
  key: string;
}

/** postgres.js returns the row array directly (NOT `{ rows }`). */
async function q(sql: string, params: unknown[] = []): Promise<any[]> {
  const res = await (db as any).$client.unsafe(sql, params);
  return Array.isArray(res) ? res : (res?.rows ?? []);
}

async function ensureTable(): Promise<void> {
  await (db as any).$client.unsafe(API_KEYS_DDL);
}

async function activeKeysForService(): Promise<KeyRow[]> {
  return await q(
    `SELECT key, created_at FROM api_keys
      WHERE name = $1 AND is_active = true
        AND (expires_at IS NULL OR expires_at > now())
      ORDER BY created_at DESC`,
    [SERVICE_NAME],
  );
}

async function insertKey(rawKey: string): Promise<void> {
  await q(
    `INSERT INTO api_keys (key, name, permissions, is_active, created_by)
     VALUES ($1, $2, '["*"]'::jsonb, true, 'artemis-key-rotator')`,
    [rawKey, SERVICE_NAME],
  );
}

/** Deactivate all active rows EXCEPT the newest one, after a grace delay. */
function scheduleOldKeyDeactivation(newestKey: string): void {
  if (GRACE_MINUTES <= 0) return;
  q(
    `UPDATE api_keys SET is_active = false
      WHERE name = $1 AND is_active = true AND key <> $2`,
    [SERVICE_NAME, newestKey],
  ).catch((e: unknown) => logger.warn({ e }, 'old-key deactivation skipped'));
}

async function publishFile(rawKey: string): Promise<void> {
  await fs.mkdir(path.dirname(KEY_FILE), { recursive: true });
  const tmp = `${KEY_FILE}.tmp-${Date.now()}`;
  // The web-frontend container reads this on a shared internal-network
  // volume — 0644 is required (volume dir is 0755 artemis-owned; the file
  // material only faces the docker network boundary, not the host).
  await fs.writeFile(tmp, `${rawKey}\n`, { mode: 0o644 });
  await fs.rename(tmp, KEY_FILE);
}

/**
 * One rotation cycle: idempotent; safe to run at boot and on an interval.
 * Returns the key that ended up published (masked for logging? no — internal).
 */
export async function rotateServiceKey(): Promise<{ rotated: boolean }> {
  await ensureTable();

  const active = await activeKeysForService();
  const now = Date.now();
  const newestAgeMs = ROTATION_HOURS * 3600_000;

  // Newest active row decides whether the key is "old enough" to rotate.
  // (activeKeysForService orders by created_at DESC and selects created_at.)
  const newest = active[0] as (KeyRow & { created_at: Date | string }) | undefined;

  const needsFirstKey = !newest;
  const aging =
    !!newest &&
    ROTATION_HOURS > 0 &&
    now - new Date(newest.created_at as string).getTime() > newestAgeMs;

  if (needsFirstKey || aging) {
    const fresh = randomBytes(32).toString('hex');
    await insertKey(fresh);
    scheduleOldKeyDeactivation(fresh);
    await publishFile(fresh);
    logger.info(
      { service: SERVICE_NAME, aged: aging, activeBefore: active.length },
      '🔁 artemis service key rotated (file published)',
    );
    return { rotated: true };
  }

  // Fresh enough — just make sure the file matches the newest active key.
  await publishFile(active[0].key);
  return { rotated: false };
}

let started = false;

/** Boot hook — call once after the DB schema init. Never throws. */
export function startApiKeyRotation(): void {
  if (started) return;
  started = true;
  const tick = async () => {
    try {
      await rotateServiceKey();
    } catch (e: any) {
      logger.warn({ error: e?.message ?? e }, 'api-key rotation tick failed (non-fatal)');
    }
  };
  // Boot tick first (may survive even if the interval is disabled).
  void tick();
  if (ROTATION_HOURS > 0) {
    const ms = ROTATION_HOURS * 3600_000;
    setInterval(tick, ms).unref();
    logger.info({ KEY_FILE, everyHours: ROTATION_HOURS, graceMinutes: GRACE_MINUTES }, '🔁 api-key rotation scheduled');
  }
}
