// Phase-1 multi-tenancy: authMiddleware shop binding + revocation.
// Real tokens, fake revocation store — no Redis, no DB.
import { describe, it, expect, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { optionalAuthMiddleware } from "../middlewares/optionalAuth.middleware.js";
import { issueTokenPair } from "../services/token.service.js";
import {
  __setRevocationStore,
  type RevocationStore,
} from "../services/token-revocation.service.js";
import { RequestContextStore } from "../core/request-context.js";

const ACCESS = "mw-test-access-secret";
const REFRESH = "mw-test-refresh-secret";

function ctx(shopId: string) {
  return { channelSlug: "default-channel", locale: "en", shopId };
}

function reqWith(token?: string) {
  return {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    cookies: {},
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
  beforeEach(() => {
    process.env.JWT_ACCESS_SECRET = ACCESS;
    process.env.JWT_REFRESH_SECRET = REFRESH;
    revoked.clear();
    const store: RevocationStore = {
      setex: async () => "OK",
      exists: async (key: string) =>
        revoked.has(key.replace("jwt:revoked:", "")) ? 1 : 0,
      del: async () => 1,
    };
    __setRevocationStore(store);
  });

  function mint(userId: string, shop: string, roles = ["customer"]) {
    return RequestContextStore.run(ctx(shop), () =>
      issueTokenPair({ userId, roles }, "sid-1", {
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

  it("lets platform admins work cross-shop", async () => {
    const err = await run({
      reqToken: mint("root", "shopA", ["admin"]),
      shopId: "shopB",
    });
    expect(err).toBeNull();
  });

  it("treats legacy tokens (no shop claim) as default shop", async () => {
    const legacy = jwt.sign({ userId: "u1", roles: ["customer"] }, ACCESS, {
      expiresIn: "15m",
    });
    expect(await run({ reqToken: legacy, shopId: "default" })).toBeNull();
    const err = (await run({ reqToken: legacy, shopId: "shopB" })) as Error;
    expect(err.constructor.name).toBe("ForbiddenError");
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
