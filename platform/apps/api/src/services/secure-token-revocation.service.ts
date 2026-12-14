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

// Create revocation table in schema if not exists
// (You'll need to add migration after this file)
export const revokedTokens = sql`
  CREATE TABLE IF NOT EXISTS jwt_revoked_tokens (
    jti VARCHAR(36) PRIMARY KEY,
    user_id UUID NOT NULL,
    revoked_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    reason VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  
  CREATE INDEX idx_jwt_revoked_expires ON jwt_revoked_tokens(expires_at);
  CREATE INDEX idx_jwt_revoked_user ON jwt_revoked_tokens(user_id);
`;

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
 * Revoke a token by jti. Writes to BOTH Redis (hot path) and Postgres (fallback).
 * Returns true if revocation succeeded on at least one backend.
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
  
  try {
    await db.execute(sql`
      INSERT INTO jwt_revoked_tokens (user_id, token_hash, expires_at, revoked_reason)
      VALUES (${userId || null}, ${tokenHash}, ${expiresAt}, ${reason})
      ON CONFLICT (token_hash) DO UPDATE SET
        revoked_at = NOW(),
        expires_at = ${expiresAt},
        revoked_reason = ${reason}
    `);
    postgresOk = true;
  } catch (error) {
    logger.error('[REVOCATION] Postgres write failed:', error instanceof Error ? error.message : String(error));
  }

  const success = redisOk || postgresOk;
  if (success) {
    logger.info(`[REVOCATION] Token ${jti} revoked (Redis: ${redisOk}, Postgres: ${postgresOk})`);
  }
  
  return success;
}

/**
 * Check if a token is revoked. Uses FAIL-CLOSED by default.
 * Fail-open only if explicitly enabled via env flag.
 */
export async function isTokenRevoked(
  jti: string | undefined,
): Promise<boolean> {
  if (!jti || typeof jti !== 'string') return false;

  // FAIL-CLOSED is now the default (was fail-open before)
  const failOpen = process.env.TOKEN_REVOCATION_FAIL_OPEN === '1';
  
  try {
    // Try Redis first (fast path)
    const store = await resolveStore();
    const redisBound = await withTimeout(store.exists(`${REVOKED_PREFIX}${jti}`));
    
    if (redisBound !== null) {
      return Number(redisBound) > 0;
    }
    
    // Redis timed out: check Postgres as fallback
    logger.warn('[REVOCATION] Redis timeout, checking Postgres fallback');
    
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
    return found;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    
    if (failOpen) {
      // Explicitly allow fail-open (not recommended)
      logger.error(`[REVOCATION] Check FAILED in fail-open mode: ${errorMsg}`);
      return false;
    }
    
    // Default: FAIL-CLOSED (deny on any backend failure)
    logger.error(`[REVOCATION] Check FAILED in fail-closed mode (strict): ${errorMsg}`);
    return true; // ← DENY by default on error
  }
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
  
  try {
    const store = await resolveStore();
    const found = await withTimeout(store.exists(`${ROTATED_PREFIX}${jti}`));
    return found !== null && Number(found) > 0;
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
