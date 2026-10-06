// Phase-1 multi-tenancy: token minting (shop binding, jti) + secret rotation.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import jwt from "jsonwebtoken";
import { issueTokenPair, verifyToken } from "../services/token.service.js";
import { RequestContextStore } from "../core/request-context.js";

const SECRETS = { access: "test-access-secret-xyz", refresh: "test-refresh-secret-xyz" };
const CTX_A = { channelSlug: "default-channel", locale: "en", shopId: "shopA" };

function decode(token: string): Record<string, unknown> {
  return jwt.decode(token) as Record<string, unknown>;
}

describe("issueTokenPair (multi-tenancy)", () => {
  it("stamps the request shop and distinct jtis on both tokens", () => {
    const pair = RequestContextStore.run(CTX_A, () =>
      issueTokenPair({ userId: "u1", roles: ["customer"] }, "sid-1", SECRETS),
    );
    const access = decode(pair.accessToken);
    const refresh = decode(pair.refreshToken);
    expect(access.shop).toBe("shopA");
    expect(refresh.shop).toBe("shopA");
    expect(typeof access.jti).toBe("string");
    expect(typeof refresh.jti).toBe("string");
    expect(access.jti).not.toBe(refresh.jti);
    expect(access.sid).toBe("sid-1");
    expect(refresh.sid).toBe("sid-1");
  });

  it("explicit payload.shop wins over request context", () => {
    const pair = RequestContextStore.run(CTX_A, () =>
      issueTokenPair({ userId: "u1", shop: "shopB" }, "sid-1", SECRETS),
    );
    expect(decode(pair.accessToken).shop).toBe("shopB");
    expect(decode(pair.refreshToken).shop).toBe("shopB");
  });

  it("falls back to 'default' outside a request", () => {
    const pair = issueTokenPair({ userId: "u1" }, "sid-1", SECRETS);
    expect(decode(pair.accessToken).shop).toBe("default");
  });
});

describe("verifyToken (secret rotation)", () => {
  const OLD_PREV = process.env.JWT_ACCESS_SECRET_PREVIOUS;
  const OLD_RPREV = process.env.JWT_REFRESH_SECRET_PREVIOUS;
  beforeEach(() => {
    delete process.env.JWT_ACCESS_SECRET_PREVIOUS;
    delete process.env.JWT_REFRESH_SECRET_PREVIOUS;
  });
  afterEach(() => {
    if (OLD_PREV === undefined) delete process.env.JWT_ACCESS_SECRET_PREVIOUS;
    else process.env.JWT_ACCESS_SECRET_PREVIOUS = OLD_PREV;
    if (OLD_RPREV === undefined) delete process.env.JWT_REFRESH_SECRET_PREVIOUS;
    else process.env.JWT_REFRESH_SECRET_PREVIOUS = OLD_RPREV;
  });

  it("verifies tokens signed with the previous secret during rotation", () => {
    process.env.JWT_ACCESS_SECRET_PREVIOUS = "old-access-secret";
    const legacy = jwt.sign({ userId: "u1", shop: "default" }, "old-access-secret", {
      expiresIn: "15m",
    });
    const payload = verifyToken(legacy, false, SECRETS);
    expect(payload.userId).toBe("u1");
  });

  it("rejects previous-secret tokens once rotation is over", () => {
    const legacy = jwt.sign({ userId: "u1" }, "old-access-secret", { expiresIn: "15m" });
    expect(() => verifyToken(legacy, false, SECRETS)).toThrow("Invalid token");
  });

  it("expired tokens fail fast even with a previous secret configured", () => {
    process.env.JWT_ACCESS_SECRET_PREVIOUS = "old-access-secret";
    const expired = jwt.sign(
      { userId: "u1", exp: Math.floor(Date.now() / 1000) - 10 },
      "old-access-secret",
    );
    expect(() => verifyToken(expired, false, SECRETS)).toThrow("Token has expired");
  });

  it("refresh rotation uses the refresh previous secret", () => {
    process.env.JWT_REFRESH_SECRET_PREVIOUS = "old-refresh-secret";
    const legacy = jwt.sign({ userId: "u1" }, "old-refresh-secret", { expiresIn: "30d" });
    expect(verifyToken(legacy, true, SECRETS).userId).toBe("u1");
  });
});
