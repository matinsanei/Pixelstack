/**
 * DB-backed secret store with in-memory cache + Redis pub/sub broadcast.
 *
 * Reads are synchronous in-memory `Map.get()` calls → zero added latency.
 * Writes (rare, admin-triggered) upsert to PostgreSQL and update the local
 * cache, then publish a `secret:updated <key>` message so every cluster
 * worker reloads the key from the DB immediately — no restart required.
 */

import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { redisClient, redisPubSubClient } from "../config/redis-sentinel.js";
import { appSettings } from "../db/schema.js";
import { logger } from "../utils/logger.js";

export const DB_SECRET_KEYS = [
  "SALEOR_ADMIN_AUTH_TOKEN",
  "SALEOR_WEBHOOK_SECRET",
  "STRAPI_API_TOKEN",
] as const;

const CHANNEL = "secret:updated";

const cache = new Map<string, string>();

// =============================
//  LOW-LEVEL HELPERS
// =============================

async function ensureTable(): Promise<void> {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS app_settings (
      key varchar(255) PRIMARY KEY,
      value text NOT NULL,
      updated_at timestamp NOT NULL DEFAULT now()
    )`,
  );
}

// Secret reads go to the primary (`db`), NOT the replica (`readDb`).
// Secrets are written via `db` and re-read immediately on admin updates; a slow
// replica would drop/return stale values and break service auth (read-after-write).
async function fetchFromDb(key: string): Promise<string | null> {
  try {
    const rows = await db
      .select({ value: appSettings.value })
      .from(appSettings)
      .where(eq(appSettings.key, key))
      .limit(1);
    return rows[0]?.value ?? null;
  } catch (err) {
    logger.error(`[SecretStore] read failed for ${key}:`, err);
    return null;
  }
}

async function upsertToDb(key: string, value: string): Promise<void> {
  await db
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

// =============================
//  PUBLIC API
// =============================

/** Synchronous in-memory read. Falls back to process.env, then ''. Zero latency. */
export function getSecret(key: string): string {
  return cache.get(key) ?? process.env[key] ?? "";
}

/** Masked status for the admin API — never exposes the token value. */
export function getSecretStatus(key: string): { key: string; set: boolean } {
  return { key, set: Boolean(getSecret(key)) };
}

/** Persist a secret and propagate to all workers instantly. */
export async function setSecret(key: string, value: string): Promise<void> {
  const trimmed = value.trim();
  if (!trimmed) throw new Error("value is required");

  cache.set(key, trimmed);
  await upsertToDb(key, trimmed);

  try {
    await redisClient.publish(CHANNEL, key);
  } catch (err) {
    logger.warn(`[SecretStore] redis publish failed for ${key}:`, err);
  }
  logger.info(`[SecretStore] secret updated: ${key}`);
}

/**
 * Empty the cache for a key and reload it from the DB.
 * Used by the pub/sub handler so every cluster worker reloads updated keys from the DB.
 */
async function refreshFromDb(key: string): Promise<void> {
  const value = await fetchFromDb(key);
  if (value === null) {
    cache.delete(key);
  } else {
    cache.set(key, value);
  }
}

/**
 * One-time bootstrapping — idempotent.
 *  1. ensure the table exists (self-healing, no manual migration needed)
 *  2. load all rows into the in-memory cache
 *  3. seed the 3 known keys from process.env if they have no DB row
 */
export async function loadSecretStore(): Promise<void> {
  try {
    await ensureTable();

    let rows: Array<{ key: string; value: string }> = [];
    try {
      rows = await db
        .select({ key: appSettings.key, value: appSettings.value })
        .from(appSettings);
    } catch (err) {
      logger.error("[SecretStore] load from DB failed:", err);
    }

    const dbKeys = new Set<string>();
    for (const row of rows) {
      cache.set(row.key, row.value);
      dbKeys.add(row.key);
    }

    // Seed missing known keys from .env (one-time migration of existing deployments)
    let seeded = 0;
    for (const k of DB_SECRET_KEYS) {
      if (!dbKeys.has(k) && process.env[k]) {
        cache.set(k, process.env[k]!);
        await upsertToDb(k, process.env[k]!);
        seeded++;
      }
    }

    logger.info(
      `[SecretStore] loaded ${rows.length} setting(s) into cache${seeded ? `, seeded ${seeded} from .env` : ""}`,
    );
  } catch (err) {
    logger.error("[SecretStore] init failed:", err);
  }
}

/** Subscribe to broadcasts so this worker reloads updated keys from the DB. */
export async function subscribeSecretInvalidations(): Promise<void> {
  try {
    await redisPubSubClient.subscribe(CHANNEL);
    redisPubSubClient.on("message", (channel, key) => {
      if (channel !== CHANNEL) return;
      void refreshFromDb(key).then(() => {
        logger.info(`[SecretStore] refetched ${key} from DB (broadcast)`);
      });
    });
    logger.info("[SecretStore] subscribed to secret:updated");
  } catch (err) {
    logger.warn("[SecretStore] pub/sub subscribe failed:", err);
  }
}