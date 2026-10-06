// Phase-1 multi-tenancy: revocation blocklist (fake store — no Redis needed).
import { describe, it, expect, beforeEach } from "vitest";
import {
  __setRevocationStore,
  revokeTokenByJti,
  isTokenRevoked,
  ttlUntilExp,
  type RevocationStore,
} from "../services/token-revocation.service.js";

function fakeStore(): RevocationStore & { data: Map<string, number>; calls: string[] } {
  const data = new Map<string, number>();
  const calls: string[] = [];
  return {
    data,
    calls,
    setex: async (key: string, seconds: number) => {
      calls.push(`setex:${key}:${seconds}`);
      data.set(key, seconds);
      return "OK";
    },
    exists: async (key: string) => {
      calls.push(`exists:${key}`);
      return data.has(key) ? 1 : 0;
    },
    del: async (key: string) => {
      data.delete(key);
      return 1;
    },
  };
}

const throwingStore: RevocationStore = {
  setex: async () => {
    throw new Error("redis is gone");
  },
  exists: async () => {
    throw new Error("redis is gone");
  },
  del: async () => {
    throw new Error("redis is gone");
  },
};

const hangingStore: RevocationStore = {
  setex: () => new Promise(() => {}),
  exists: () => new Promise(() => {}),
  del: () => new Promise(() => {}),
};

describe("token revocation", () => {
  let store: ReturnType<typeof fakeStore>;
  beforeEach(() => {
    store = fakeStore();
    __setRevocationStore(store);
  });

  it("revoked jti is reported revoked, unknown jti is not", async () => {
    expect(await isTokenRevoked("jti-1")).toBe(false);
    expect(await revokeTokenByJti("jti-1", 900)).toBe(true);
    expect(await isTokenRevoked("jti-1")).toBe(true);
    expect(await isTokenRevoked("jti-2")).toBe(false);
  });

  it("legacy tokens (no jti) are never blocklisted", async () => {
    expect(await revokeTokenByJti(undefined, 900)).toBe(false);
    expect(await isTokenRevoked(undefined)).toBe(false);
    expect(store.calls).toEqual([]);
  });

  it("TTL is clamped to the 30-day cap", async () => {
    await revokeTokenByJti("jti-x", 10 ** 9);
    expect(store.data.get("jwt:revoked:jti-x")).toBeLessThanOrEqual(30 * 24 * 3600);
  });

  it("fail-open: throwing store never blocks auth", async () => {
    __setRevocationStore(throwingStore);
    expect(await revokeTokenByJti("jti-1", 60)).toBe(false);
    expect(await isTokenRevoked("jti-1")).toBe(false);
  });

  it("fail-open: hanging store resolves via timeout (~500ms, not forever)", async () => {
    __setRevocationStore(hangingStore);
    const started = Date.now();
    expect(await isTokenRevoked("jti-1")).toBe(false);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

describe("ttlUntilExp", () => {
  it("future exp → positive seconds", () => {
    expect(ttlUntilExp(Math.floor(Date.now() / 1000) + 600)).toBeGreaterThan(590);
  });
  it("past/garbage exp → 0", () => {
    expect(ttlUntilExp(Math.floor(Date.now() / 1000) - 5)).toBe(0);
    expect(ttlUntilExp(undefined)).toBe(0);
    expect(ttlUntilExp("soon")).toBe(0);
    expect(ttlUntilExp(NaN)).toBe(0);
  });
});
