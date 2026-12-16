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
import { randomUUID } from "node:crypto";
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

function normalizeIdentifier(raw: string): string {
  const ascii = String(raw || "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .trim()
    .toLowerCase();
  if (ascii.includes("@")) return ascii;
  const stripped = ascii.replace(/[\s()-]+/g, "");
  if (stripped.startsWith("+98")) return `0${stripped.slice(3)}`;
  if (stripped.startsWith("0098")) return `0${stripped.slice(4)}`;
  return stripped;
}

export interface CooldownResult {
  /** true → request is allowed to proceed (code sent / verify attempt counted). */
  allowed: boolean;
  /** Seconds to wait before the next attempt (0 when allowed and none pending). */
  retryAfterSeconds: number;
  /** Present when a verified-relogin marker authorized this send; pass it to
   *  consumeVerifiedRelogin after the send succeeds or releaseVerifiedRelogin on failure. */
  verifiedReloginToken?: string | null;
}

export interface OtpCooldown {
  checkAndRecordAttempt(identifier: string, ip: string): Promise<CooldownResult>;
  getCooldownRemaining(identifier: string, ip: string): Promise<number>;
  resetAttemptCooldown(identifier: string, ip: string): Promise<void>;
  consumeVerifiedRelogin(identifier: string, ip: string, token?: string | null): Promise<void>;
  releaseVerifiedRelogin(identifier: string, ip: string, token?: string | null): Promise<void>;
}

function createCooldown(
  name: string,
  baseSeconds: number,
  maxSeconds: number,
  options: { reserveMarker?: boolean } = {}
): OtpCooldown {
  const shouldReserveMarker = options.reserveMarker !== false;
  const attemptKey = (id: string) => `otp:${name}:attempts:${scopePrefix()}${normalizeIdentifier(id)}`;
  const attemptIpKey = (ip: string) => `otp:${name}:attempts:ip:${ip}`;
  const cooldownKey = (id: string) => `otp:${name}:cooldown:${scopePrefix()}${normalizeIdentifier(id)}`;
  const cooldownIpKey = (ip: string) => `otp:${name}:cooldown:ip:${ip}`;
  const verifiedReloginKey = (id: string, ip: string) =>
    `otp:${name}:verified:${scopePrefix()}${normalizeIdentifier(id)}:ip:${ip}`;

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

  const reserveVerifiedRelogin = async (
    identifier: string,
    ip: string
  ): Promise<string | null> => {
    if (!ip) return null;
    try {
      // Atomically reserve the marker so concurrent sends cannot both use
      // the same one-time grant before delivery completes.
      const token = await redisClient.eval(
        "local v = redis.call('GET', KEYS[1]); if not v or string.sub(v, 1, 9) == 'reserved:' then return nil end; local ttl = redis.call('TTL', KEYS[1]); if ttl <= 0 then ttl = tonumber(ARGV[1]) end; redis.call('SET', KEYS[1], 'reserved:' .. v, 'EX', ttl); return v",
        1,
        verifiedReloginKey(identifier, ip),
        String(maxSeconds)
      );
      return typeof token === "string" && token ? token : null;
    } catch {
      return null;
    }
  };

  const releaseVerifiedRelogin = async (
    identifier: string,
    ip: string,
    token?: string | null
  ): Promise<boolean> => {
    if (!ip || !token) return false;
    try {
      // Release only our own reservation so a failed send can be retried
      // without clobbering a newer marker from a subsequent verification.
      const released = await redisClient.eval(
        "local v = redis.call('GET', KEYS[1]); if v == ('reserved:' .. ARGV[1]) then local ttl = redis.call('TTL', KEYS[1]); if ttl <= 0 then ttl = tonumber(ARGV[2]) end; redis.call('SET', KEYS[1], ARGV[1], 'EX', ttl); return 1 end; return 0",
        1,
        verifiedReloginKey(identifier, ip),
        token,
        String(maxSeconds)
      );
      if (Number(released) > 0) {
        // Undo the failed attempt's identifier cooldown/count so consecutive
        // send failures do not lock out the identifier while the marker is held.
        await Promise.all([
          redisClient.del(cooldownKey(identifier)),
          redisClient.eval(
            "local c = redis.call('DECR', KEYS[1]); if c <= 0 then redis.call('DEL', KEYS[1]) end; return c",
            1,
            attemptKey(identifier)
          ),
        ]).catch(() => {});
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const consumeVerifiedRelogin = async (
    identifier: string,
    ip: string,
    token?: string | null
  ): Promise<boolean> => {
    if (!ip || !token) return false;
    try {
      // Delete only the marker (reserved or unreserved) that authorized this
      // send; a newer marker created by a later verification remains valid.
      const deleted = await redisClient.eval(
        "local v = redis.call('GET', KEYS[1]); if v == ARGV[1] or v == ('reserved:' .. ARGV[1]) then return redis.call('DEL', KEYS[1]) else return 0 end",
        1,
        verifiedReloginKey(identifier, ip),
        token
      );
      return Number(deleted) > 0;
    } catch {
      return false;
    }
  };

  const readVerifiedRelogin = async (identifier: string, ip: string): Promise<string | null> => {
    if (!ip) return null;
    try {
      const value = await redisClient.get(verifiedReloginKey(identifier, ip));
      return typeof value === "string" && value && !value.startsWith("reserved:")
        ? value
        : null;
    } catch {
      return null;
    }
  };

  const extendCooldownIfLonger = async (
    key: string,
    delaySeconds: number
  ): Promise<void> => {
    await redisClient.eval(
      "local cur = redis.call('TTL', KEYS[1]); local next = tonumber(ARGV[1]); if cur < next then return redis.call('SET', KEYS[1], '1', 'EX', next) end; return 0",
      1,
      key,
      String(delaySeconds)
    );
  };

  return {
    async checkAndRecordAttempt(identifier, ip): Promise<CooldownResult> {
      const [idCount, ipCount, idTtl, ipTtl] = await Promise.all([
        incrementWithTtl(attemptKey(identifier)),
        incrementWithTtl(attemptIpKey(ip)),
        ttlOf(cooldownKey(identifier)),
        ttlOf(cooldownIpKey(ip)),
      ]);

      // An identifier cooldown already active → reject without touching any
      // verified-relogin marker.
      if (idTtl > 0) {
        return { allowed: false, retryAfterSeconds: idTtl };
      }

      // For send cooldowns, atomically reserve a one-time verified-relogin
      // marker scoped to (identifier, ip) so concurrent sends cannot both
      // bypass the shared IP cooldown. For verify accounting, keep the lookup
      // read-only so a wrong code never leaves the marker reserved.
      const verifiedReloginToken = shouldReserveMarker
        ? await reserveVerifiedRelogin(identifier, ip)
        : null;
      const hasReloginMarker = shouldReserveMarker
        ? Boolean(verifiedReloginToken)
        : Boolean(await readVerifiedRelogin(identifier, ip));

      try {
        const effectiveIpTtl = hasReloginMarker ? -2 : ipTtl;
        if (effectiveIpTtl > 0) {
          if (verifiedReloginToken) {
            await releaseVerifiedRelogin(identifier, ip, verifiedReloginToken);
          }
          return { allowed: false, retryAfterSeconds: effectiveIpTtl };
        }

        // First attempt in the window must never be blocked: a fresh identifier
        // AND a fresh IP starting a session always succeeds with no cooldown, so
        // a legitimate first login is never "limited after one request". Only
        // REPEAT attempts within the window arm the growing delay (which is the
        // actual purpose of this service — throttling resends/retries).
        if (idCount === 1 && (ipCount === 1 || hasReloginMarker)) {
          return {
            allowed: true,
            retryAfterSeconds: 0,
            verifiedReloginToken: verifiedReloginToken ?? null,
          };
        }

        // Repeat attempt — cooldown grows with every attempt on either bucket.
        const newDelay = Math.max(
          delayForAttempt(idCount),
          delayForAttempt(ipCount)
        );

        // Arm the cooldown for the next request, extending IP TTL atomically
        // so concurrent requests cannot shorten a longer active IP cooldown.
        await Promise.all([
          redisClient.set(cooldownKey(identifier), "1", "EX", newDelay),
          extendCooldownIfLonger(cooldownIpKey(ip), newDelay),
        ]);

        logger.debug(`[OTP:${name}] Attempt recorded for ${identifier} — next in ${newDelay}s`);
        return {
          allowed: true,
          retryAfterSeconds: newDelay,
          verifiedReloginToken: verifiedReloginToken ?? null,
        };
      } catch (err) {
        if (verifiedReloginToken) {
          await releaseVerifiedRelogin(identifier, ip, verifiedReloginToken);
        }
        throw err;
      }
    },

    async getCooldownRemaining(identifier, ip): Promise<number> {
      const [idTtl, ipTtl, marker] = await Promise.all([
        ttlOf(cooldownKey(identifier)),
        ttlOf(cooldownIpKey(ip)),
        readVerifiedRelogin(identifier, ip),
      ]);
      // Do not consume the marker here; it must authorize only a real send.
      // A marker admits this identifier despite the shared IP cooldown, so
      // report only its own bucket: another target's IP cooldown must not
      // block a correct re-login code.
      if (marker) return Math.max(idTtl, 0);
      return Math.max(idTtl, ipTtl, 0);
    },

    async consumeVerifiedRelogin(identifier, ip, token): Promise<void> {
      await consumeVerifiedRelogin(identifier, ip, token);
    },

    async releaseVerifiedRelogin(identifier, ip, token): Promise<void> {
      await releaseVerifiedRelogin(identifier, ip, token);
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
        ops.push(
          redisClient.set(
            verifiedReloginKey(identifier, ip),
            randomUUID(),
            "EX",
            maxSeconds
          )
        );
      }
      await Promise.all(ops);
    },
  };
}

/** Code-SEND cooldown — base 120s (resend button), doubles per attempt. */
export const otpSendCooldown = createCooldown("send", 120, 30 * 60);

/** Verification-attempt cooldown — base 30s, doubles per failed attempt. */
export const otpVerifyCooldown = createCooldown("verify", 30, 15 * 60, { reserveMarker: false });
