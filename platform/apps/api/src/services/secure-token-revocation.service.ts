/**
 * Secure Token Revocation with Fail-Closed Default
 * 
 * Replaces token-revocation.service.ts with stricter defaults:
 * - FAIL-CLOSED by default (fail-open only with explicit env flag)
 * - Dual-backend revocation (Redis + Postgres fallback)
 * - jti blocklist with expiry enforcement
 */

import crypto from 'crypto';
import { logger } from '../utils/logger.js';
import { db } from '../config/drizzle.js';
import { sql } from 'drizzle-orm';

const REVOKED_PREFIX = 'jwt:revoked:';
const ROTATED_PREFIX = 'jwt:rotated:';
const REDIS_TIMEOUT_MS = 500;
const MAX_TTL_SECONDS = 30 * 24 * 3600; // refresh-token lifetime cap
const ROTATION_GRACE_SECONDS = 120;

// Table `jwt_revoked_tokens` is defined in src/db/schema.ts (jwtRevokedTokens)
// and created by drizzle/0067_silent_lizard.sql.

interface RevocationStore {
  setex(key: string, seconds: number, value: string): Promise<unknown>;
  exists(key: string): Promise<number>;
  del(key: string): Promise<unknown>;
}

let storeOverride: RevocationStore | null = null;

export function __setRevocationStore(store: RevocationStore | null): void {
  storeOverride = store;
}

async function resolveStore(): Promise<RevocationStore> {
  if (storeOverride) return storeOverride;
  // Revocations share the dedicated auth Redis with OTP cooldowns, so general
  // cache pressure cannot evict them.
  const { authRedisClient } = await import('./cache.service.js');
  return authRedisClient as unknown as RevocationStore;
}

/**
 * Before REDIS_AUTH_URL existed, revocations were written to the main Redis.
 * When the dedicated auth Redis is enabled, those legacy markers remain valid
 * until their TTL expires, so a miss on the auth store must also check the
 * legacy (main) store. Returns null when auth and main are the same client
 * (no migration boundary) or when a test override is active.
 */
async function resolveLegacyStore(): Promise<RevocationStore | null> {
  if (storeOverride || !process.env.REDIS_AUTH_URL) return null;
  const { redisClient } = await import('./cache.service.js');
  return redisClient as unknown as RevocationStore;
}

async function withTimeout<T>(promise: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), REDIS_TIMEOUT_MS);
  });
  try {
    // Guard the raced promise: if `promise` rejects AFTER the timeout branch
    // already won, an unobserved rejection would crash the worker (Node
    // kills the process on unhandled rejections). Attaching `.catch` keeps
    // the late rejection handled without changing resolved values.
    const guarded = promise.then(
      (v) => v,
      () => null,
    );
    guarded.catch(() => {});
    return await Promise.race([guarded, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

/**
 * Revoke a token by jti. Writes to BOTH Redis (hot path) and Postgres (durable
 * fallback). Redis is ephemeral (a pod restart clears it), so revocation is
 * only reported successful when the Postgres record is written. isTokenRevoked
 * confirms every Redis miss against Postgres, so the durable row is what keeps
 * a revoked token rejected after redis-auth is replaced.
 */
export async function revokeTokenByJti(
  jti: string | undefined,
  userId: string | undefined,
  ttlSeconds: number,
  reason = 'logout',
): Promise<boolean> {
  if (!jti || typeof jti !== 'string') return false;
  
  const ttl = Math.max(1, Math.min(Math.floor(ttlSeconds) || 60, MAX_TTL_SECONDS));
  const expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
  
  let redisOk = false;
  let postgresOk = false;

  // Redis: Fast path
  try {
    const store = await resolveStore();
    const done = await withTimeout(
      store.setex(`${REVOKED_PREFIX}${jti}`, ttl, userId || 'unknown')
    );
    redisOk = done !== null;
    if (!redisOk) {
      logger.warn('[REVOCATION] Redis setex timed out');
    }
  } catch (error) {
    logger.error('[REVOCATION] Redis write failed:', error instanceof Error ? error.message : String(error));
  }

  // Postgres: Fallback durable revocation
  // Hash the jti for storage (SHA-256)
  const tokenHash = crypto.createHash('sha256').update(jti).digest('hex');

  if (userId) {
    try {
      await db.execute(sql`
        INSERT INTO jwt_revoked_tokens (user_id, token_hash, expires_at, revoked_reason)
        VALUES (${userId}, ${tokenHash}, ${expiresAt}, ${reason})
        ON CONFLICT (token_hash) DO UPDATE SET
          revoked_at = NOW(),
          expires_at = ${expiresAt},
          revoked_reason = ${reason}
      `);
      postgresOk = true;
    } catch (error) {
      logger.error('[REVOCATION] Postgres write failed:', error instanceof Error ? error.message : String(error));
    }
  } else {
    logger.warn('[REVOCATION] Skipping Postgres revocation write: missing userId');
  }

  const success = postgresOk;
  if (success) {
    logger.info(`[REVOCATION] Token ${jti} revoked (Redis: ${redisOk}, Postgres: ${postgresOk})`);
  } else {
    logger.error(`[REVOCATION] Token ${jti} revocation NOT durable: Postgres write failed (Redis: ${redisOk})`);
  }
  
  return success;
}

export class RevocationUnavailableError extends Error {
  constructor(message = 'Token revocation store unavailable') {
    super(message);
    this.name = 'RevocationUnavailableError';
  }
}

export interface TokenRevocationStatus {
  revoked: boolean;
  unavailable: boolean;
}

/**
 * Check if a token is revoked while distinguishing confirmed revocation from
 * backend verification outages. Uses FAIL-CLOSED by default.
 * Fail-open only if explicitly enabled via env flag.
 */
export async function checkTokenRevocation(
  jti: string | undefined,
): Promise<TokenRevocationStatus> {
  if (!jti || typeof jti !== 'string') {
    return { revoked: false, unavailable: false };
  }

  // FAIL-CLOSED is now the default (was fail-open before)
  const failOpen = process.env.TOKEN_REVOCATION_FAIL_OPEN === '1';

  try {
    // Try Redis first (fast path)
    const store = await resolveStore();
    const redisBound = await withTimeout(store.exists(`${REVOKED_PREFIX}${jti}`));

    if (Number(redisBound) > 0) {
      return { revoked: true, unavailable: false };
    }

    // Legacy main-Redis markers written before REDIS_AUTH_URL was enabled stay
    // effective until their remaining TTL expires. Bounded by withTimeout so a
    // stalled legacy store cannot hold up the request.
    const legacy = await resolveLegacyStore();
    if (legacy) {
      try {
        const legacyBound = await withTimeout(legacy.exists(`${REVOKED_PREFIX}${jti}`));
        if (Number(legacyBound) > 0) {
          return { revoked: true, unavailable: false };
        }
      } catch (legacyErr) {
        logger.warn(
          '[REVOCATION] Legacy Redis lookup failed:',
          legacyErr instanceof Error ? legacyErr.message : String(legacyErr),
        );
      }
    }

    // Redis miss (0) or timeout (null): the hot store is not authoritative for
    // an absent key — Redis may have failed to persist the revocation write
    // (e.g. OOM under noeviction). Always confirm against the durable table so
    // a revoked token can never be accepted just because its key is missing.
    if (redisBound === null) {
      logger.warn('[REVOCATION] Redis timeout, checking Postgres fallback');
    }

    // Hash the jti for lookup (SHA-256)
    const tokenHash = crypto.createHash('sha256').update(jti).digest('hex');

    const result = await db.execute(sql`
      SELECT 1 FROM jwt_revoked_tokens
      WHERE token_hash = ${tokenHash}
      AND expires_at > NOW()
      LIMIT 1
    `);

    const found = (result as any).rows?.length > 0;
    if (found) {
      logger.warn(`[REVOCATION] Token ${jti} found in Postgres fallback — marking revoked`);
    }
    return { revoked: found, unavailable: false };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);

    if (failOpen) {
      // Explicitly allow fail-open (not recommended)
      logger.error(`[REVOCATION] Check FAILED in fail-open mode: ${errorMsg}`);
      return { revoked: false, unavailable: false };
    }

    // Default: FAIL-CLOSED (deny on any backend failure)
    logger.error(`[REVOCATION] Check FAILED in fail-closed mode (strict): ${errorMsg}`);
    return { revoked: false, unavailable: true }; // ← DENY by default on error
  }
}

/**
 * Check if a token is revoked. Uses FAIL-CLOSED by default.
 * Fail-open only if explicitly enabled via env flag.
 */
export async function isTokenRevoked(
  jti: string | undefined,
  options?: { throwOnError?: boolean },
): Promise<boolean> {
  if (!jti || typeof jti !== 'string') return false;
  const status = await checkTokenRevocation(jti);
  if (status.unavailable) {
    if (options?.throwOnError) {
      throw new RevocationUnavailableError();
    }
    return true;
  }
  return status.revoked;
}

/**
 * Clean up expired revoked tokens (scheduled job)
 */
export async function cleanupExpiredRevocations(): Promise<number> {
  try {
    // Clean Postgres
    const result = await db.execute(sql`
      DELETE FROM jwt_revoked_tokens
      WHERE expires_at < NOW()
    `);
    
    const count = (result as any).rowCount ?? 0;
    logger.info(`[REVOCATION] Cleaned up ${count} expired revocations`);
    
    return count;
  } catch (error) {
    logger.error('[REVOCATION] Cleanup failed:', error);
    return 0;
  }
}

// --- Session revocation (password reset, forced sign-out) ---
//
// Deleting a row from `sessions` stops refresh, but an access token already
// issued stays valid for its full 15 minutes. Every access token carries the
// `sid` claim, so a killed session also blocks its access tokens through this
// marker. Revoke the sid whenever a session row is deleted.

const SID_PREFIX = 'jwt:sid-revoked:';
/** A little over the 15-minute access-token lifetime. */
const SID_REVOKE_SECONDS = 20 * 60;

export async function revokeSessionId(
  sid: string | undefined,
  ttlSeconds: number = SID_REVOKE_SECONDS,
): Promise<boolean> {
  if (!sid || typeof sid !== 'string') return false;

  const ttl = Math.max(
    1,
    Math.min(Math.floor(ttlSeconds) || SID_REVOKE_SECONDS, MAX_TTL_SECONDS),
  );
  try {
    const store = await resolveStore();
    const done = await withTimeout(store.setex(`${SID_PREFIX}${sid}`, ttl, '1'));
    if (done === null) {
      logger.warn('[REVOCATION] session setex timed out — sid NOT revoked');
      return false;
    }
    return true;
  } catch (error) {
    logger.error(
      '[REVOCATION] session revoke failed:',
      error instanceof Error ? error.message : String(error),
    );
    return false;
  }
}

export async function isSessionRevoked(sid: string | undefined): Promise<boolean> {
  if (!sid || typeof sid !== 'string') return false;

  // Same posture as isTokenRevoked: fail-closed unless explicitly relaxed.
  const failOpen = process.env.TOKEN_REVOCATION_FAIL_OPEN === '1';
  try {
    const store = await resolveStore();
    const found = await withTimeout(store.exists(`${SID_PREFIX}${sid}`));
    if (found === null) throw new Error('session revocation check timed out');
    return Number(found) > 0;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    if (failOpen) {
      logger.error(`[REVOCATION] Session check FAILED in fail-open mode: ${errorMsg}`);
      return false;
    }
    logger.error(`[REVOCATION] Session check FAILED in fail-closed mode: ${errorMsg}`);
    return true;
  }
}

// --- Rotation grace (concurrent-refresh tolerance) ---

export async function rememberRotation(
  oldJti: string | undefined,
  ttlSeconds = ROTATION_GRACE_SECONDS,
): Promise<void> {
  if (!oldJti || typeof oldJti !== 'string') return;
  
  try {
    const store = await resolveStore();
    await withTimeout(
      store.setex(`${ROTATED_PREFIX}${oldJti}`, Math.max(1, Math.floor(ttlSeconds)), '1')
    );
  } catch (error) {
    logger.error('[REVOCATION] rememberRotation failed:', error instanceof Error ? error.message : String(error));
  }
}

export async function wasRotated(jti: string | undefined): Promise<boolean> {
  if (!jti || typeof jti !== 'string') return false;
  const key = `${ROTATED_PREFIX}${jti}`;
  
  try {
    const store = await resolveStore();
    const found = await withTimeout(store.exists(key));
    if (found !== null && Number(found) > 0) return true;
    // Revocation markers written before the auth-Redis switch live in the
    // legacy (main) store. Check it on a miss so a concurrent refresh during
    // the migration window still sees the grace marker.
    const legacy = await resolveLegacyStore();
    if (legacy) {
      const legacyFound = await withTimeout(legacy.exists(key));
      return legacyFound !== null && Number(legacyFound) > 0;
    }
    return false;
  } catch (error) {
    logger.error('[REVOCATION] rotation-grace check failed:', error instanceof Error ? error.message : String(error));
    return false;
  }
}

/**
 * Utility: Calculate TTL until expiry (unix timestamp)
 */
export function ttlUntilExp(exp: unknown): number {
  if (typeof exp !== 'number' || !Number.isFinite(exp)) return 0;
  return Math.max(0, Math.floor(exp - Date.now() / 1000));
}
