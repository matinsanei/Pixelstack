/**
 * OTP cooldown service — server-side, exponential backoff for code sends and
 * verification attempts.
 *
 * Every attempt (send or verify) is counted per identifier AND per IP in Redis
 * (shared across cluster workers). The cooldown grows after each attempt:
 *   send   → 120s → 240s → 480s → 960s → capped 30min
 *   verify →  30s →  60s → 120s →  240s → capped 15min
 *
 * The frontend uses the returned `retryAfter` to render a live countdown and to
 * disable the resend/verify actions until the cooldown expires.
 */
import { authRedisClient as redisClient } from "./cache.service.js";
import { logger } from "../utils/logger.js";
import { RequestContextStore } from "../core/request-context.js";

/**
 * Phase-1 multi-tenancy: identifier buckets are namespaced per shop, so
 * activity on shop A never consumes shop B's quota (and can never be used
 * to lock a victim identifier out of another shop). IP buckets stay GLOBAL
 * on purpose — IP abuse is shop-independent.
 */
function scopePrefix(): string {
  const shop = RequestContextStore.get().shopId || "default";
  return `${shop}:`;
}

const ATTEMPT_WINDOW_SECONDS = 60 * 60; // attempt counters slide over 1 hour

/**
 * In-process fallback for a Redis outage. Without it, a rejected Redis write
 * silently disabled throttling for the whole OTP flow, which is a brute-force
 * opening. The fallback is per worker and bounded, and Redis stays the shared
 * source of truth whenever it answers.
 */
const FALLBACK_MAX_ENTRIES = 10_000;
const fallbackAttempts = new Map<string, { count: number; expiresAt: number }>();
const fallbackCooldowns = new Map<string, number>();

function fallbackPrune(now: number) {
  if (fallbackAttempts.size <= FALLBACK_MAX_ENTRIES && fallbackCooldowns.size <= FALLBACK_MAX_ENTRIES) {
    return;
  }
  for (const [k, v] of fallbackAttempts) {
    if (v.expiresAt <= now) fallbackAttempts.delete(k);
  }
  for (const [k, at] of fallbackCooldowns) {
    if (at <= now) fallbackCooldowns.delete(k);
  }
}

function fallbackIncrement(key: string): number {
  const now = Date.now();
  fallbackPrune(now);
  const entry = fallbackAttempts.get(key);
  const next =
    entry && entry.expiresAt > now
      ? { count: entry.count + 1, expiresAt: entry.expiresAt }
      : { count: 1, expiresAt: now + ATTEMPT_WINDOW_SECONDS * 1000 };
  fallbackAttempts.set(key, next);
  return next.count;
}

function fallbackArm(key: string, seconds: number) {
  fallbackCooldowns.set(key, Date.now() + seconds * 1000);
}

function fallbackRemaining(key: string): number {
  const at = fallbackCooldowns.get(key) ?? 0;
  const left = Math.ceil((at - Date.now()) / 1000);
  return left > 0 ? left : 0;
}


export interface CooldownResult {
  /** true → request is allowed to proceed (code sent / verify attempt counted). */
  allowed: boolean;
  /** Seconds to wait before the next attempt (0 when allowed and none pending). */
  retryAfterSeconds: number;
}

export interface OtpCooldown {
  checkAndRecordAttempt(identifier: string, ip: string): Promise<CooldownResult>;
  getCooldownRemaining(identifier: string, ip: string): Promise<number>;
  resetAttemptCooldown(identifier: string, ip: string): Promise<void>;
}

function createCooldown(
  name: string,
  baseSeconds: number,
  maxSeconds: number
): OtpCooldown {
  const attemptKey = (id: string) => `otp:${name}:attempts:${scopePrefix()}${String(id).toLowerCase()}`;
  const attemptIpKey = (ip: string) => `otp:${name}:attempts:ip:${ip}`;
  const cooldownKey = (id: string) => `otp:${name}:cooldown:${scopePrefix()}${String(id).toLowerCase()}`;
  const cooldownIpKey = (ip: string) => `otp:${name}:cooldown:ip:${ip}`;

  const delayForAttempt = (attempt: number): number =>
    Math.min(baseSeconds * Math.pow(2, attempt - 1), maxSeconds);

  const incrementWithTtl = async (key: string): Promise<number> => {
    const count = await redisClient.incr(key);
    if (count === 1) {
      await redisClient.expire(key, ATTEMPT_WINDOW_SECONDS);
    }
    return count;
  };

  const ttlOf = async (key: string): Promise<number> => {
    try {
      return await redisClient.ttl(key);
    } catch {
      return -2;
    }
  };

  return {
    async checkAndRecordAttempt(identifier, ip): Promise<CooldownResult> {
      try {
        const [idCount, ipCount] = await Promise.all([
          incrementWithTtl(attemptKey(identifier)),
          incrementWithTtl(attemptIpKey(ip)),
        ]);

        // A cooldown already active → reject with the remaining seconds.
        const [idTtl, ipTtl] = await Promise.all([
          ttlOf(cooldownKey(identifier)),
          ttlOf(cooldownIpKey(ip)),
        ]);
        if (idTtl > 0 || ipTtl > 0) {
          return { allowed: false, retryAfterSeconds: Math.max(idTtl, ipTtl) };
        }

        // First attempt in the window must never be blocked: a fresh identifier
        // AND a fresh IP starting a session always succeeds with no cooldown, so
        // a legitimate first login is never "limited after one request". Only
        // REPEAT attempts within the window arm the growing delay (which is the
        // actual purpose of this service — throttling resends/retries).
        if (idCount === 1 && ipCount === 1) {
          return { allowed: true, retryAfterSeconds: 0 };
        }

        // Repeat attempt — cooldown grows with every attempt on either bucket.
        const newDelay = Math.max(
          delayForAttempt(idCount),
          delayForAttempt(ipCount)
        );

        // Arm the cooldown for the next request. allSettled keeps the delay
        // when only one of the two writes succeeds.
        const armed = await Promise.allSettled([
          redisClient.set(cooldownKey(identifier), "1", "EX", newDelay),
          redisClient.set(cooldownIpKey(ip), "1", "EX", newDelay),
        ]);
        for (const r of armed) {
          if (r.status === "rejected") {
            logger.error(
              `[OTP:${name}] Cooldown write rejected: ${
                r.reason instanceof Error ? r.reason.message : String(r.reason)
              }`
            );
          }
        }
        if (armed.every((r) => r.status === "rejected")) {
          // Redis rejected both writes: keep the throttle in this worker.
          fallbackArm(cooldownKey(identifier), newDelay);
          fallbackArm(cooldownIpKey(ip), newDelay);
        }

        logger.debug(`[OTP:${name}] Attempt recorded for ${identifier} — next in ${newDelay}s`);
        return { allowed: true, retryAfterSeconds: newDelay };
      } catch (error) {
        // Redis is the cooldown store; under memory pressure (noeviction) the
        // counter/cooldown writes can be rejected. Never turn that cache
        // failure into an HTTP 500 that blocks sign-in — degrade gracefully.
        logger.error(
          `[OTP:${name}] Cooldown store unavailable, using the in-process fallback: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
        // Count the attempt and apply the same growing delay locally, so a
        // Redis outage cannot remove the identifier backoff entirely.
        const idCount = fallbackIncrement(attemptKey(identifier));
        const ipCount = fallbackIncrement(attemptIpKey(ip));
        const existing = Math.max(
          fallbackRemaining(cooldownKey(identifier)),
          fallbackRemaining(cooldownIpKey(ip))
        );
        if (existing > 0) {
          return { allowed: false, retryAfterSeconds: existing };
        }
        if (idCount === 1 && ipCount === 1) {
          return { allowed: true, retryAfterSeconds: 0 };
        }
        const delay = Math.max(delayForAttempt(idCount), delayForAttempt(ipCount));
        fallbackArm(cooldownKey(identifier), delay);
        fallbackArm(cooldownIpKey(ip), delay);
        return { allowed: true, retryAfterSeconds: delay };
      }
    },

    async getCooldownRemaining(identifier, ip): Promise<number> {
      const [idTtl, ipTtl] = await Promise.all([
        ttlOf(cooldownKey(identifier)),
        ttlOf(cooldownIpKey(ip)),
      ]);
      return Math.max(idTtl, ipTtl, 0);
    },

    async resetAttemptCooldown(identifier, ip): Promise<void> {
      await Promise.all([
        redisClient.del(attemptKey(identifier)),
        redisClient.del(attemptIpKey(ip)),
        redisClient.del(cooldownKey(identifier)),
        redisClient.del(cooldownIpKey(ip)),
      ]);
    },
  };
}

/** Code-SEND cooldown — base 120s (resend button), doubles per attempt. */
export const otpSendCooldown = createCooldown("send", 120, 30 * 60);

/** Verification-attempt cooldown — base 30s, doubles per failed attempt. */
export const otpVerifyCooldown = createCooldown("verify", 30, 15 * 60);