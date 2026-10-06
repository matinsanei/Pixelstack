// src/services/token-revocation.service.ts
//
// Phase-1 multi-tenancy: JWT revocation (logout-everywhere, stolen-token kill).
//
// Design notes (read before touching):
// - Source of truth is Redis: `jwt:revoked:<jti>` with EX = remaining token
//   life. Memory-only revocation would not survive multi-worker/cluster.
// - Checks are FAIL-OPEN on Redis failure/timeout: a Redis blip must never
//   401 the whole platform. Outages are logged + metered (grep REVOCATION).
// - Every Redis call races a 500ms timeout: ioredis is configured with
//   enableOfflineQueue, which would otherwise park requests forever when
//   Redis is unreachable.
// - Legacy tokens (no jti) cannot be revoked individually — session-row
//   deletion remains their control. All newly minted tokens carry jti.
// - The L1 verified-token cache (jwt-verification-cache) is best-effort
//   cleared on revoke for the same worker; Redis remains authoritative for
//   the other workers (bounded 5-min staleness per worker, documented).

import { logger } from "../utils/logger.js";

const REVOKED_PREFIX = "jwt:revoked:";
const REDIS_TIMEOUT_MS = 500;
const MAX_TTL_SECONDS = 30 * 24 * 3600; // refresh-token lifetime cap

export interface RevocationStore {
  setex(key: string, seconds: number, value: string): Promise<unknown>;
  exists(key: string): Promise<number>;
  del(key: string): Promise<unknown>;
}

let storeOverride: RevocationStore | null = null;

/** Test seam — unit tests inject a fake store, no Redis required. */
export function __setRevocationStore(store: RevocationStore | null): void {
  storeOverride = store;
}

async function resolveStore(): Promise<RevocationStore> {
  if (storeOverride) return storeOverride;
  // Lazy import: keeps this module side-effect free (no eager ioredis
  // connection at import time — important for unit tests and CLIs).
  const { redisClient } = await import("./cache.service.js");
  return redisClient as unknown as RevocationStore;
}

async function withTimeout<T>(promise: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), REDIS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

/**
 * Revoke a single token by its jti. ttlSeconds should be the token's
 * remaining life (caller computes from exp); clamped to 30d.
 */
export async function revokeTokenByJti(
  jti: string | undefined,
  ttlSeconds: number,
): Promise<boolean> {
  if (!jti || typeof jti !== "string") return false; // legacy token: nothing to revoke
  const ttl = Math.max(1, Math.min(Math.floor(ttlSeconds) || 60, MAX_TTL_SECONDS));
  try {
    const store = await resolveStore();
    const done = await withTimeout(store.setex(`${REVOKED_PREFIX}${jti}`, ttl, "1"));
    if (done === null) {
      logger.warn("[REVOCATION] setex timed out — token NOT revoked");
      return false;
    }
    return true;
  } catch (error) {
    logger.error("[REVOCATION] revoke failed (fail-open):", error instanceof Error ? error.message : String(error));
    return false;
  }
}

/**
 * True when the jti is on the blocklist. Fail-open (false) on ANY store
 * failure — availability wins, the incident is logged.
 */
export async function isTokenRevoked(jti: string | undefined): Promise<boolean> {
  if (!jti || typeof jti !== "string") return false;
  try {
    const store = await resolveStore();
    const found = await withTimeout(store.exists(`${REVOKED_PREFIX}${jti}`));
    return found !== null && Number(found) > 0;
  } catch (error) {
    logger.error("[REVOCATION] check failed (fail-open):", error instanceof Error ? error.message : String(error));
    return false;
  }
}

/** Remaining seconds until `exp` (unix). Garbage/expired → 0. */
export function ttlUntilExp(exp: unknown): number {
  if (typeof exp !== "number" || !Number.isFinite(exp)) return 0;
  return Math.max(0, Math.floor(exp - Date.now() / 1000));
}
