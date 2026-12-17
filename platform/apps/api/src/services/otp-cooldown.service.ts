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

/**
 * In-process fallback for a Redis outage. Without it, a rejected Redis write
 * silently disabled throttling for the whole OTP flow, which is a brute-force
 * opening. The fallback is per worker and bounded, and Redis stays the shared
 * source of truth whenever it answers.
 */
const FALLBACK_MAX_ENTRIES = 10_000;
const FALLBACK_PRUNE_INTERVAL_MS = 10_000;
const AUTH_COMMAND_TIMEOUT_MS = 1_500;

/**
 * Reject when an auth-Redis command does not settle in time. Protects the OTP
 * paths from a connected-but-silent auth Redis; the main Redis client is not
 * involved. The race attaches handlers so a late rejection is never unhandled.
 */
async function withAuthDeadline<T>(op: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('Auth Redis command timed out')),
      AUTH_COMMAND_TIMEOUT_MS
    );
  });
  try {
    return await Promise.race([op, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}
const fallbackAttempts = new Map<string, { count: number; expiresAt: number }>();
const fallbackCooldowns = new Map<string, number>();
let lastFallbackPrune = 0;

/**
 * Remove expired entries. Amortized: at most one full scan per interval, so a
 * steady stream of new identifiers does not scan every retained entry on each
 * request.
 */
function fallbackPrune(now: number) {
  if (now - lastFallbackPrune < FALLBACK_PRUNE_INTERVAL_MS) return;
  lastFallbackPrune = now;
  for (const [k, v] of fallbackAttempts) {
    if (v.expiresAt <= now) fallbackAttempts.delete(k);
  }
  for (const [k, at] of fallbackCooldowns) {
    if (at <= now) fallbackCooldowns.delete(k);
  }
}

function fallbackForget(key: string) {
  fallbackAttempts.delete(key);
  fallbackCooldowns.delete(key);
}

/**
 * Enforce the hard capacity. Returns null when the map is full of live entries
 * so the caller can fail closed (conservative behavior) instead of growing
 * without bound or repeatedly scanning the whole map.
 */
function fallbackIncrement(key: string): number | null {
  const now = Date.now();
  fallbackPrune(now);
  const entry = fallbackAttempts.get(key);
  if (!entry && fallbackAttempts.size >= FALLBACK_MAX_ENTRIES) {
    return null;
  }
  const next =
    entry && entry.expiresAt > now
      ? { count: entry.count + 1, expiresAt: entry.expiresAt }
      : { count: 1, expiresAt: now + ATTEMPT_WINDOW_SECONDS * 1000 };
  fallbackAttempts.set(key, next);
  return next.count;
}

/**
 * Arm both keys atomically with respect to the capacity bound. Returns false
 * when the fallback is full of live entries, so callers can fail closed.
 */
function fallbackArmBoth(idKey: string, ipKey: string, seconds: number): boolean {
  const now = Date.now();
  fallbackPrune(now);
  const needed =
    (fallbackCooldowns.has(idKey) ? 0 : 1) + (fallbackCooldowns.has(ipKey) ? 0 : 1);
  if (fallbackCooldowns.size + needed > FALLBACK_MAX_ENTRIES) return false;
  const until = now + seconds * 1000;
  fallbackCooldowns.set(idKey, until);
  fallbackCooldowns.set(ipKey, until);
  return true;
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
    // Atomic INCR + initial EXPIRE: a delayed reply cannot leave the counter
    // without a TTL after the caller deadline rejects.
    const script =
      "local c = redis.call('INCR', KEYS[1]); " +
      "if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; " +
      "return c";
    const count = await withAuthDeadline(
      redisClient.eval(script, 1, key, String(ATTEMPT_WINDOW_SECONDS))
    );
    return Number(count);
  };

  const ttlOf = async (key: string): Promise<number | null> => {
    try {
      return await withAuthDeadline(redisClient.ttl(key));
    } catch (error) {
      logger.error(
        `[OTP:${name}] Cooldown TTL lookup failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return null;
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
      const token = await withAuthDeadline(
        redisClient.eval(
          "local v = redis.call('GET', KEYS[1]); if not v or string.sub(v, 1, 9) == 'reserved:' then return nil end; local ttl = redis.call('TTL', KEYS[1]); if ttl <= 0 then ttl = tonumber(ARGV[1]) end; redis.call('SET', KEYS[1], 'reserved:' .. v, 'EX', ttl); return v",
          1,
          verifiedReloginKey(identifier, ip),
          String(maxSeconds)
        )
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
      const released = await withAuthDeadline(
        redisClient.eval(
          "local v = redis.call('GET', KEYS[1]); if v == ('reserved:' .. ARGV[1]) then local ttl = redis.call('TTL', KEYS[1]); if ttl <= 0 then ttl = tonumber(ARGV[2]) end; redis.call('SET', KEYS[1], ARGV[1], 'EX', ttl); return 1 end; return 0",
          1,
          verifiedReloginKey(identifier, ip),
          token,
          String(maxSeconds)
        )
      );
      if (Number(released) > 0) {
        // Undo the failed attempt's identifier cooldown/count so consecutive
        // send failures do not lock out the identifier while the marker is held.
        await Promise.allSettled([
          withAuthDeadline(redisClient.del(cooldownKey(identifier))),
          withAuthDeadline(
            redisClient.eval(
              "local c = redis.call('DECR', KEYS[1]); if c <= 0 then redis.call('DEL', KEYS[1]) end; return c",
              1,
              attemptKey(identifier)
            )
          ),
        ]);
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
      const deleted = await withAuthDeadline(
        redisClient.eval(
          "local v = redis.call('GET', KEYS[1]); if v == ARGV[1] or v == ('reserved:' .. ARGV[1]) then return redis.call('DEL', KEYS[1]) else return 0 end",
          1,
          verifiedReloginKey(identifier, ip),
          token
        )
      );
      return Number(deleted) > 0;
    } catch {
      return false;
    }
  };

  const readVerifiedRelogin = async (identifier: string, ip: string): Promise<string | null> => {
    if (!ip) return null;
    try {
      const value = await withAuthDeadline(redisClient.get(verifiedReloginKey(identifier, ip)));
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
    await withAuthDeadline(
      redisClient.eval(
        "local cur = redis.call('TTL', KEYS[1]); local next = tonumber(ARGV[1]); if cur < next then return redis.call('SET', KEYS[1], '1', 'EX', next) end; return 0",
        1,
        key,
        String(delaySeconds)
      )
    );
  };

  return {
    async checkAndRecordAttempt(identifier, ip): Promise<CooldownResult> {
      // A local cooldown created during a Redis outage stays in force until it
      // expires (or is explicitly reset), even after Redis recovers.
      const localRemaining = Math.max(
        fallbackRemaining(cooldownKey(identifier)),
        fallbackRemaining(cooldownIpKey(ip))
      );
      if (localRemaining > 0) {
        return { allowed: false, retryAfterSeconds: localRemaining };
      }
      let verifiedReloginToken: string | null = null;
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
        if (idTtl === null || ipTtl === null) {
          // Fail closed when Redis TTL lookup times out or errors rather than
          // treating an unknown cooldown state as missing (-2) or falling back
          // to a fresh in-process counter.
          return {
            allowed: false,
            retryAfterSeconds: Math.max(
              idTtl ?? 0,
              ipTtl ?? 0,
              delayForAttempt(idCount),
              delayForAttempt(ipCount)
            ),
          };
        }
        // An identifier cooldown already active → reject without touching any
        // verified-relogin marker.
        if (idTtl > 0) {
          return { allowed: false, retryAfterSeconds: idTtl };
        }

        // For send cooldowns, atomically reserve a one-time verified-relogin
        // marker scoped to (identifier, ip) so concurrent sends cannot both
        // bypass the shared IP cooldown. For verify accounting, keep the lookup
        // read-only so a wrong code never leaves the marker reserved.
        verifiedReloginToken = shouldReserveMarker
          ? await reserveVerifiedRelogin(identifier, ip)
          : null;
        const hasReloginMarker = shouldReserveMarker
          ? Boolean(verifiedReloginToken)
          : Boolean(await readVerifiedRelogin(identifier, ip));

        const effectiveIpTtl = hasReloginMarker ? -2 : ipTtl;
        if (effectiveIpTtl > 0) {
          if (verifiedReloginToken) {
            await releaseVerifiedRelogin(identifier, ip, verifiedReloginToken);
            verifiedReloginToken = null;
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
        // allSettled keeps the delay when only one of the two writes succeeds.
        const armed = await Promise.allSettled([
          withAuthDeadline(redisClient.set(cooldownKey(identifier), "1", "EX", newDelay)),
          extendCooldownIfLonger(cooldownIpKey(ip), newDelay),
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
        if (armed.some((r) => r.status === "rejected")) {
          // Redis rejected at least one cooldown write: keep the throttle in
          // this worker with the same prune + capacity bound as the catch path.
          // If the fallback is full of live entries, fail closed rather than
          // drop the delay.
          if (!fallbackArmBoth(cooldownKey(identifier), cooldownIpKey(ip), newDelay)) {
            return { allowed: false, retryAfterSeconds: newDelay };
          }
        }

        logger.debug(`[OTP:${name}] Attempt recorded for ${identifier} — next in ${newDelay}s`);
        return {
          allowed: true,
          retryAfterSeconds: newDelay,
          verifiedReloginToken: verifiedReloginToken ?? null,
        };
      } catch (error) {
        if (verifiedReloginToken) {
          await releaseVerifiedRelogin(identifier, ip, verifiedReloginToken);
        }
        // Redis is the cooldown store; under memory pressure (noeviction) the
        // counter/cooldown writes can be rejected. Never turn that cache
        // failure into an HTTP 500 that blocks sign-in — degrade gracefully.
        logger.error(
          `[OTP:${name}] Cooldown store unavailable, using the in-process fallback: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
        // A cooldown armed locally must reject before consuming capacity or
        // inserting a new identifier.
        const existing = Math.max(
          fallbackRemaining(cooldownKey(identifier)),
          fallbackRemaining(cooldownIpKey(ip))
        );
        if (existing > 0) {
          return { allowed: false, retryAfterSeconds: existing };
        }
        // Count the attempt and apply the same growing delay locally, so a
        // Redis outage cannot remove the identifier backoff entirely.
        const idCount = fallbackIncrement(attemptKey(identifier));
        const ipCount = fallbackIncrement(attemptIpKey(ip));
        if (idCount === null || ipCount === null) {
          // Local fallback is at capacity: fail closed conservatively.
          return { allowed: false, retryAfterSeconds: 60 };
        }
        if (idCount === 1 && ipCount === 1) {
          return { allowed: true, retryAfterSeconds: 0 };
        }
        const delay = Math.max(delayForAttempt(idCount), delayForAttempt(ipCount));
        if (!fallbackArmBoth(cooldownKey(identifier), cooldownIpKey(ip), delay)) {
          // Local fallback is at capacity: fail closed conservatively.
          return { allowed: false, retryAfterSeconds: 60 };
        }
        return { allowed: true, retryAfterSeconds: delay };
      }
    },

    async getCooldownRemaining(identifier, ip): Promise<number> {
      const [idTtl, ipTtl, marker] = await Promise.all([
        ttlOf(cooldownKey(identifier)),
        ttlOf(cooldownIpKey(ip)),
        readVerifiedRelogin(identifier, ip),
      ]);
      if (idTtl === null || ipTtl === null) {
        throw new Error(`[OTP:${name}] Cooldown TTL lookup unavailable`);
      }
      // Do not consume the marker here; it must authorize only a real send.
      // A marker admits this identifier despite the shared IP cooldown, so
      // report only its own bucket: another target's IP cooldown must not
      // block a correct re-login code.
      if (marker) return Math.max(idTtl, 0);
      return Math.max(
        idTtl,
        ipTtl,
        fallbackRemaining(cooldownKey(identifier)),
        fallbackRemaining(cooldownIpKey(ip)),
        0
      );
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
      // one-time re-login marker scoped to (identifier, ip). Always clear the
      // local fallback state and tolerate auth-Redis outages: this cleanup runs
      // after a valid OTP was consumed, so a rejected DEL must not abort an
      // otherwise successful login.
      fallbackForget(attemptKey(identifier));
      fallbackForget(cooldownKey(identifier));
      const ops: Promise<unknown>[] = [
        withAuthDeadline(redisClient.del(attemptKey(identifier))),
        withAuthDeadline(redisClient.del(cooldownKey(identifier))),
      ];
      if (ip) {
        ops.push(
          withAuthDeadline(
            redisClient.set(
              verifiedReloginKey(identifier, ip),
              randomUUID(),
              "EX",
              maxSeconds
            )
          )
        );
      }
      const settled = await Promise.allSettled(ops);
      for (const r of settled) {
        if (r.status === "rejected") {
          logger.warn(
            `[OTP:${name}] Cooldown reset rejected: ${
              r.reason instanceof Error ? r.reason.message : String(r.reason)
            }`
          );
        }
      }
    },
  };
}

/** Code-SEND cooldown — base 120s (resend button), doubles per attempt. */
export const otpSendCooldown = createCooldown("send", 120, 30 * 60);

/** Verification-attempt cooldown — base 30s, doubles per failed attempt. */
export const otpVerifyCooldown = createCooldown("verify", 30, 15 * 60, { reserveMarker: false });
