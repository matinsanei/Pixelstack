// Phase-1 multi-tenancy: authMiddleware shop binding + revocation.
// Real tokens, fake revocation store — no Redis, no DB.
import { describe, it, expect, beforeEach, vi } from "vitest";
import jwt from "jsonwebtoken";

// This suite has no database. `isTokenRevoked` always confirms a Redis miss
// against the durable Postgres table, so stub the DB with an empty result set.
vi.mock("../config/drizzle.js", () => ({
  db: {
    execute: async () => ({ rows: [] }),
    select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
  },
}));
import {
  authMiddleware,
  __setSessionLookup,
} from "../middlewares/auth.middleware.js";
import { optionalAuthMiddleware } from "../middlewares/optionalAuth.middleware.js";
import { issueTokenPair } from "../services/token.service.js";
import {
  __setRevocationStore as __setLegacyRevocationStore,
  type RevocationStore,
} from "../services/token-revocation.service.js";
// authMiddleware uses the NEW secure revocation service — the fake store
// must be injected into BOTH modules (legacy for optionalAuth tests).
import {
  __setRevocationStore as __setSecureRevocationStore,
} from "../services/secure-token-revocation.service.js";
import { RequestContextStore } from "../core/request-context.js";

const ACCESS = "mw-test-access-secret";
const REFRESH = "mw-test-refresh-secret";
const TEST_SID = "00000000-0000-4000-8000-000000000001";

function ctx(shopId: string) {
  return { channelSlug: "default-channel", locale: "en", shopId };
}

function reqWith(token?: string) {
  return {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    cookies: {},
    path: "/api/test",
    originalUrl: "/api/test",
  } as never;
}

async function run(user: { reqToken?: string; shopId: string }): Promise<unknown> {
  const errors: unknown[] = [];
  await RequestContextStore.run(ctx(user.shopId), () =>
    authMiddleware(reqWith(user.reqToken), {} as never, ((e?: unknown) =>
      errors.push(e ?? null)) as never),
  );
  return errors[0] ?? null;
}

describe("authMiddleware (shop binding)", () => {
  const revoked = new Set<string>();
  const activeSessions = new Set<string>();
  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = ACCESS;
    process.env.JWT_REFRESH_SECRET = REFRESH;
    revoked.clear();
    activeSessions.clear();
    activeSessions.add(TEST_SID);
    const store: RevocationStore = {
      setex: async () => "OK",
      exists: async (key: string) =>
        revoked.has(key.replace("jwt:revoked:", "")) ? 1 : 0,
      del: async () => 1,
    };
    __setLegacyRevocationStore(store);
    __setSecureRevocationStore(store);
    __setSessionLookup(async (sid: string) => activeSessions.has(sid));
  });

  function mint(userId: string, shop: string, roles = ["customer"]) {
    return RequestContextStore.run(ctx(shop), () =>
      issueTokenPair({ userId, roles }, TEST_SID, {
        access: ACCESS,
        refresh: REFRESH,
      }),
    ).accessToken;
  }

  it("passes when token shop matches request shop", async () => {
    const err = await run({ reqToken: mint("u1", "shopA"), shopId: "shopA" });
    expect(err).toBeNull();
  });

  it("403s cross-shop token reuse", async () => {
    const err = (await run({
      reqToken: mint("u1", "shopA"),
      shopId: "shopB",
    })) as Error;
    expect(err).toBeInstanceOf(Error);
    expect(err.constructor.name).toBe("ForbiddenError");
  });

  it("lets platform admins work cross-shop on /api/admin/* routes", async () => {
    // Admins can only work cross-shop on /api/admin/* routes
    // They're still scoped on regular routes
    const token = mint("root", "shopA", ["admin"]);
    
    // On /api/admin/* → cross-shop works
    const req1 = {
      headers: { authorization: `Bearer ${token}` },
      cookies: {},
      path: "/api/admin/users",
      originalUrl: "/api/admin/users",
    } as never;
    const errors1: unknown[] = [];
    await RequestContextStore.run(ctx("shopB"), () =>
      authMiddleware(req1, {} as never, ((e?: unknown) =>
        errors1.push(e ?? null)) as never),
    );
    expect(errors1[0]).toBeNull(); // ✅ Cross-shop on admin route

    // On /api/hub/* → scoped to token shop
    const req2 = {
      headers: { authorization: `Bearer ${token}` },
      cookies: {},
      path: "/api/hub/social",
      originalUrl: "/api/hub/social",
    } as never;
    const errors2: unknown[] = [];
    await RequestContextStore.run(ctx("shopB"), () =>
      authMiddleware(req2, {} as never, ((e?: unknown) =>
        errors2.push(e ?? null)) as never),
    );
    expect((errors2[0] as Error).constructor.name).toBe("ForbiddenError"); // ✅ Scoped on non-admin route
  });

  it("detects admin routes from originalUrl even when req.path is REBASED", async () => {
    // PRODUCTION REALITY: authMiddleware for /api/admin/* is mounted via
    // apiRouter.use("/admin", authMiddleware, ...) — Express strips the
    // mount prefix, so req.path inside the layer is "/orders", while
    // req.originalUrl stays "/api/admin/orders". The admin-route detection
    // must use originalUrl or cross-shop platform admins would 403.
    const token = mint("root", "shopA", ["admin"]);
    const req = {
      headers: { authorization: `Bearer ${token}` },
      cookies: {},
      path: "/orders", // REBASED by the /admin mount (no /api/admin prefix!)
      originalUrl: "/api/admin/orders", // full client URL (never rebased)
    } as never;
    const errors: unknown[] = [];
    await RequestContextStore.run(ctx("shopB"), () =>
      authMiddleware(req, {} as never, ((e?: unknown) =>
        errors.push(e ?? null)) as never),
    );
    expect(errors[0]).toBeNull(); // cross-shop admin route → allowed
  });

  it("treats legacy tokens (no shop claim) as default shop", async () => {
    const legacy = jwt.sign(
      { userId: "u1", roles: ["customer"], sid: TEST_SID },
      ACCESS,
      { expiresIn: "15m" },
    );
    expect(await run({ reqToken: legacy, shopId: "default" })).toBeNull();
    const err = (await run({ reqToken: legacy, shopId: "shopB" })) as Error;
    expect(err.constructor.name).toBe("ForbiddenError");
  });

  it("401s tokens without a valid UUID sid or whose session was deleted", async () => {
    const noSid = jwt.sign({ userId: "u1", roles: ["customer"] }, ACCESS, {
      expiresIn: "15m",
    });
    const noSidErr = (await run({ reqToken: noSid, shopId: "default" })) as Error;
    expect(noSidErr.constructor.name).toBe("UnauthorizedError");

    const token = mint("u1", "shopA");
    activeSessions.delete(TEST_SID);
    const deletedErr = (await run({ reqToken: token, shopId: "shopA" })) as Error;
    expect(deletedErr.constructor.name).toBe("UnauthorizedError");
  });

  it("401s revoked tokens even with a valid signature", async () => {
    const token = mint("u1", "shopA");
    const jti = (jwt.decode(token) as { jti: string }).jti;
    revoked.add(jti);
    const err = (await run({ reqToken: token, shopId: "shopA" })) as Error;
    expect(err.constructor.name).toBe("UnauthorizedError");
  });

  it("downgrades revoked tokens to guest in optional auth", async () => {
    const token = mint("u1", "shopA");
    const jti = (jwt.decode(token) as { jti: string }).jti;
    revoked.add(jti);
    const req = reqWith(token) as unknown as Record<string, unknown>;
    await RequestContextStore.run(ctx("shopA"), () =>
      optionalAuthMiddleware(
        req as never,
        { cookie: () => {} } as never,
        (() => {}) as never,
      ),
    );
    expect(req.user).toBeUndefined();
    expect(typeof req.guestId).toBe("string");
  });

  it("401s missing tokens and expired tokens", async () => {
    const missing = (await run({ shopId: "shopA" })) as Error;
    expect(missing.constructor.name).toBe("UnauthorizedError");
    const expired = jwt.sign(
      { userId: "u1", exp: Math.floor(Date.now() / 1000) - 10 },
      ACCESS,
    );
    const err = (await run({ reqToken: expired, shopId: "shopA" })) as Error;
    expect(err.constructor.name).toBe("UnauthorizedError");
  });
});
