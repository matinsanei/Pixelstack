import { describe, it, expect, beforeEach } from "vitest";
import {
  __setRevocationStore,
  rememberRotation,
  wasRotated,
  revokeTokenByJti,
  isTokenRevoked,
} from "../services/token-revocation.service.js";

// In-memory fake: setex honors TTL coarsely (enough for grace semantics).
function makeStore() {
  const mem = new Map<string, { v: string; exp: number }>();
  return {
    async setex(k: string, s: number, v: string) {
      mem.set(k, { v: String(v), exp: Date.now() + s * 1000 });
      return "OK";
    },
    async exists(k: string) {
      const e = mem.get(k);
      if (!e || e.exp <= Date.now()) {
        mem.delete(k);
        return 0;
      }
      return 1;
    },
    async del(k: string) {
      return mem.delete(k) ? 1 : 0;
    },
  };
}

describe("rotation grace (concurrent-refresh tolerance)", () => {
  beforeEach(() => {
    __setRevocationStore(makeStore());
  });

  it("accepts a just-retired jti inside the grace window", async () => {
    expect(await wasRotated("jti-old")).toBe(false);
    await rememberRotation("jti-old", 120);
    expect(await wasRotated("jti-old")).toBe(true);
  });

  it("ignores garbage jtis", async () => {
    expect(await wasRotated(undefined)).toBe(false);
    expect(await wasRotated(123 as never)).toBe(false);
    await rememberRotation(undefined);
    await rememberRotation(123 as never);
    expect(await wasRotated("never")).toBe(false);
  });

  it("revocation and grace are independent namespaces", async () => {
    await revokeTokenByJti("jti-x", 60);
    expect(await isTokenRevoked("jti-x")).toBe(true);
    expect(await wasRotated("jti-x")).toBe(false);
    await rememberRotation("jti-x", 60);
    expect(await wasRotated("jti-x")).toBe(true);
    expect(await isTokenRevoked("jti-x")).toBe(true);
  });
});
