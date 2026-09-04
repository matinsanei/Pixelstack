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
  "AMADAST_API_TOKEN",
  "POSTEX_API_KEY",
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

/**
 * Synchronous in-memory read. Zero latency.
 *
 * DB-managed tokens (DB_SECRET_KEYS) are ONLY ever read from the DB cache —
 * the process env is never consulted. These tokens are panel-only: setting
 * them in .env/compose is ignored by design. All other keys fall back to
 * process.env as before.
 */
export function getSecret(key: string): string {
  if ((DB_SECRET_KEYS as readonly string[]).includes(key)) {
    return cache.get(key) ?? "";
  }
  return cache.get(key) ?? process.env[key] ?? "";
}

/**
 * Masked status for the admin API — never exposes the token value itself,
 * only whether it is set plus the last 5 characters (for human verification).
 */
export function getSecretStatus(key: string): {
  key: string;
  set: boolean;
  last5: string | null;
} {
  const value = getSecret(key);
  return {
    key,
    set: Boolean(value),
    last5: value ? value.slice(-5) : null,
  };
}

/** Persist a secret and propagate to all workers instantly. */
export async function setSecret(key: string, value: string): Promise<void> {
  // Strip control characters (CR/LF/TAB) — e.g. a token pasted with a trailing
  // newline would otherwise poison the Authorization header with an invalid
  // character and fail every upstream request.
  const clean = value.replace(/[\r\n\t]+/g, "").trim();
  if (!clean) throw new Error("value is required");

  cache.set(key, clean);
  await upsertToDb(key, clean);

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

    // The DB is the single source of truth for these tokens — never seed from
    // process.env. Unset keys stay unset until an admin enters them via the
    // panel (PUT /api/admin/system/environment/:key).
    const unsetKeys = DB_SECRET_KEYS.filter((k) => !dbKeys.has(k));
    if (unsetKeys.length > 0) {
      logger.warn(
        `[SecretStore] DB-managed token(s) not set yet (enter via admin panel → Settings → Environment): ${unsetKeys.join(", ")}`,
      );
    }

    logger.info(
      `[SecretStore] loaded ${rows.length} setting(s) into cache`,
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