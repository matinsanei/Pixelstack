import { describe, it, expect, beforeEach, vi } from "vitest";

interface Entry {
  value: string;
  ttl: number;
}

const store = new Map<string, Entry>();

const mockRedis = {
  get: vi.fn(async (key: string) => store.get(key)?.value ?? null),
  set: vi.fn(async (key: string, value: string, _ex?: string, ttl?: number) => {
    store.set(key, { value: String(value), ttl: typeof ttl === "number" ? ttl : -1 });
    return "OK";
  }),
  del: vi.fn(async (...keys: string[]) => {
    let removed = 0;
    for (const k of keys) {
      if (store.delete(k)) removed += 1;
    }
    return removed;
  }),
  incr: vi.fn(async (key: string) => {
    const cur = store.get(key);
    const next = cur ? Number(cur.value) + 1 : 1;
    store.set(key, { value: String(next), ttl: cur ? cur.ttl : -1 });
    return next;
  }),
  expire: vi.fn(async (key: string, seconds: number) => {
    const cur = store.get(key);
    if (!cur) return 0;
    cur.ttl = seconds;
    return 1;
  }),
  ttl: vi.fn(async (key: string) => {
    const cur = store.get(key);
    return cur ? cur.ttl : -2;
  }),
  eval: vi.fn(async (script: string, _numKeys: number, key: string, arg1?: string, arg2?: string) => {
    // 1. reserveVerifiedRelogin
    if (script.includes("string.sub(v, 1, 9) == 'reserved:'")) {
      const cur = store.get(key);
      if (!cur || cur.value.startsWith("reserved:")) return null;
      const ttl = cur.ttl <= 0 ? Number(arg1) : cur.ttl;
      store.set(key, { value: `reserved:${cur.value}`, ttl });
      return cur.value;
    }
    // 2. releaseVerifiedRelogin
    if (script.includes("if v == ('reserved:' .. ARGV[1])")) {
      const cur = store.get(key);
      if (cur && cur.value === `reserved:${arg1}`) {
        const ttl = cur.ttl <= 0 ? Number(arg2) : cur.ttl;
        store.set(key, { value: String(arg1), ttl });
        return 1;
      }
      return 0;
    }
    // 3. DECR attemptKey on release
    if (script.includes("redis.call('DECR', KEYS[1])")) {
      const cur = store.get(key);
      const next = (cur ? Number(cur.value) : 0) - 1;
      if (next <= 0) {
        store.delete(key);
      } else {
        store.set(key, { value: String(next), ttl: cur ? cur.ttl : -1 });
      }
      return next;
    }
    // 4. consumeVerifiedRelogin
    if (script.includes("v == ARGV[1] or v == ('reserved:' .. ARGV[1])")) {
      const cur = store.get(key);
      if (cur && (cur.value === arg1 || cur.value === `reserved:${arg1}`)) {
        store.delete(key);
        return 1;
      }
      return 0;
    }
    // 5. extendCooldownIfLonger
    if (script.includes("local cur = redis.call('TTL', KEYS[1])")) {
      const cur = store.get(key);
      const curTtl = cur ? cur.ttl : -2;
      const next = Number(arg1);
      if (curTtl < next) {
        store.set(key, { value: "1", ttl: next });
        return "OK";
      }
      return 0;
    }
    // 6. atomic INCR + initial EXPIRE (incrementWithTtl)
    if (script.includes("if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1])")) {
      const cur = store.get(key);
      const next = cur ? Number(cur.value) + 1 : 1;
      const ttl = next === 1 ? Number(arg1) : (cur?.ttl ?? Number(arg1));
      store.set(key, { value: String(next), ttl });
      return next;
    }
    throw new Error(`Unexpected eval script: ${script}`);
  }),
};

vi.mock("../services/cache.service.js", () => ({
  redisClient: mockRedis,
  authRedisClient: mockRedis,
}));

vi.mock("../utils/logger.js", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe("otpSendCooldown", () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
  });

  it("allows retry after consecutive send failures when holding a verified-relogin marker", async () => {
    const { otpSendCooldown } = await import("../services/otp-cooldown.service.js");
    const ip = "203.0.113.10";
    const targetA = "09120000001";
    const targetB = "09120000002";

    // Target B triggers an active shared IP cooldown
    await otpSendCooldown.checkAndRecordAttempt(targetB, ip);
    const secondB = await otpSendCooldown.checkAndRecordAttempt(targetB, ip);
    expect(secondB.allowed).toBe(true);
    expect(secondB.retryAfterSeconds).toBeGreaterThan(0);

    // Target A verifies successfully, granting a one-time verified-relogin marker
    // without clearing the shared IP cooldown
    await otpSendCooldown.resetAttemptCooldown(targetA, ip);

    // Failure #1: checkAndRecordAttempt reserves the marker, then send fails -> release
    const attempt1 = await otpSendCooldown.checkAndRecordAttempt(targetA, ip);
    expect(attempt1.allowed).toBe(true);
    expect(attempt1.verifiedReloginToken).toBeTruthy();
    await otpSendCooldown.releaseVerifiedRelogin(targetA, ip, attempt1.verifiedReloginToken);

    // Failure #2: consecutive send failure still rolls back identifier cooldown/attempts
    const attempt2 = await otpSendCooldown.checkAndRecordAttempt(targetA, ip);
    expect(attempt2.allowed).toBe(true);
    expect(attempt2.verifiedReloginToken).toBe(attempt1.verifiedReloginToken);
    await otpSendCooldown.releaseVerifiedRelogin(targetA, ip, attempt2.verifiedReloginToken);

    // Retry #3 succeeds and consumes the marker
    const attempt3 = await otpSendCooldown.checkAndRecordAttempt(targetA, ip);
    expect(attempt3.allowed).toBe(true);
    expect(attempt3.verifiedReloginToken).toBe(attempt1.verifiedReloginToken);
    await otpSendCooldown.consumeVerifiedRelogin(targetA, ip, attempt3.verifiedReloginToken);

    // Subsequent send without re-verifying is now gated by the active IP cooldown
    const attempt4 = await otpSendCooldown.checkAndRecordAttempt(targetA, ip);
    expect(attempt4.allowed).toBe(false);
    expect(attempt4.retryAfterSeconds).toBeGreaterThan(0);
  });
});
