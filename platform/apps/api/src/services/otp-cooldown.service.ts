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
import { redisClient } from "./cache.service.js";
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
  const verifiedReloginKey = (id: string, ip: string) =>
    `otp:${name}:verified:${scopePrefix()}${String(id).toLowerCase()}:ip:${ip}`;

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

  const consumeVerifiedRelogin = async (identifier: string, ip: string): Promise<boolean> => {
    if (!ip) return false;
    try {
      return (await redisClient.del(verifiedReloginKey(identifier, ip))) > 0;
    } catch {
      return false;
    }
  };

  const hasVerifiedRelogin = async (identifier: string, ip: string): Promise<boolean> => {
    if (!ip) return false;
    try {
      return Boolean(await redisClient.get(verifiedReloginKey(identifier, ip)));
    } catch {
      return false;
    }
  };

  return {
    async checkAndRecordAttempt(identifier, ip): Promise<CooldownResult> {
      const [idCount, ipCount, isVerifiedRelogin] = await Promise.all([
        incrementWithTtl(attemptKey(identifier)),
        incrementWithTtl(attemptIpKey(ip)),
        consumeVerifiedRelogin(identifier, ip),
      ]);

      // A cooldown already active → reject with the remaining seconds.
      // A one-time verified-relogin marker scoped to (identifier, ip) bypasses
      // the shared IP cooldown so a recently verified user can re-login
      // immediately after logout without clearing the IP bucket for other targets.
      const [idTtl, ipTtl] = await Promise.all([
        ttlOf(cooldownKey(identifier)),
        ttlOf(cooldownIpKey(ip)),
      ]);
      const effectiveIpTtl = isVerifiedRelogin ? -2 : ipTtl;
      if (idTtl > 0 || effectiveIpTtl > 0) {
        return { allowed: false, retryAfterSeconds: Math.max(idTtl, effectiveIpTtl) };
      }

      // First attempt in the window must never be blocked: a fresh identifier
      // AND a fresh IP starting a session always succeeds with no cooldown, so
      // a legitimate first login is never "limited after one request". Only
      // REPEAT attempts within the window arm the growing delay (which is the
      // actual purpose of this service — throttling resends/retries).
      if (idCount === 1 && (ipCount === 1 || isVerifiedRelogin)) {
        return { allowed: true, retryAfterSeconds: 0 };
      }

      // Repeat attempt — cooldown grows with every attempt on either bucket.
      const newDelay = Math.max(
        delayForAttempt(idCount),
        delayForAttempt(ipCount)
      );

      // Arm the cooldown for the next request.
      await Promise.all([
        redisClient.set(cooldownKey(identifier), "1", "EX", newDelay),
        redisClient.set(cooldownIpKey(ip), "1", "EX", newDelay),
      ]);

      logger.debug(`[OTP:${name}] Attempt recorded for ${identifier} — next in ${newDelay}s`);
      return { allowed: true, retryAfterSeconds: newDelay };
    },

    async getCooldownRemaining(identifier, ip): Promise<number> {
      const [idTtl, ipTtl, isVerifiedRelogin] = await Promise.all([
        ttlOf(cooldownKey(identifier)),
        ttlOf(cooldownIpKey(ip)),
        hasVerifiedRelogin(identifier, ip),
      ]);
      return Math.max(idTtl, isVerifiedRelogin ? 0 : ipTtl, 0);
    },

    async resetAttemptCooldown(identifier, ip): Promise<void> {
      // Do not delete global IP-level rate-limit/cooldown keys on single-target
      // success; scope reset strictly to the verified identifier and grant a
      // one-time re-login marker scoped to (identifier, ip).
      const ops: Promise<unknown>[] = [
        redisClient.del(attemptKey(identifier)),
        redisClient.del(cooldownKey(identifier)),
      ];
      if (ip) {
        ops.push(redisClient.set(verifiedReloginKey(identifier, ip), "1", "EX", maxSeconds));
      }
      await Promise.all(ops);
    },
  };
}

/** Code-SEND cooldown — base 120s (resend button), doubles per attempt. */
export const otpSendCooldown = createCooldown("send", 120, 30 * 60);

/** Verification-attempt cooldown — base 30s, doubles per failed attempt. */
export const otpVerifyCooldown = createCooldown("verify", 30, 15 * 60);
