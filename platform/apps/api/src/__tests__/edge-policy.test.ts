// Phase-1 multi-tenancy: edge policy units (CORS, rate-limit keys, shop scope).
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isOriginAllowed,
  CORS_ALLOWED_HEADERS,
} from "../middleware/cors.middleware.js";
import { buildRateLimitKey } from "../middleware/rate-limiter.middleware.js";
import { withParamShop, MEMBER_ROLES } from "../routes/admin/shop-members.routes.js";
import { RequestContextStore } from "../core/request-context.js";
import { NotFoundError } from "../utils/ApiError.js";

describe("CORS origin policy", () => {
  const OLD_EXTRA = process.env.CORS_EXTRA_ORIGINS;
  beforeEach(() => {
    delete process.env.CORS_EXTRA_ORIGINS;
  });
  afterEach(() => {
    if (OLD_EXTRA === undefined) delete process.env.CORS_EXTRA_ORIGINS;
    else process.env.CORS_EXTRA_ORIGINS = OLD_EXTRA;
  });

  it("allows same-origin/empty, platform apexes, and future shop subdomains", () => {
    expect(isOriginAllowed(undefined)).toBe(true);
    // DOMAIN_NAME=example.com in the shared vitest env
    expect(isOriginAllowed("https://example.com")).toBe(true);
    expect(isOriginAllowed("https://admin.example.com")).toBe(true);
    expect(isOriginAllowed("https://shop1.artemify.cloud")).toBe(true);
    // Hub apex (dashboard origin) — allowed regardless of DOMAIN_NAME.
    expect(isOriginAllowed("https://artemify.cloud")).toBe(true);
  });

  it("rejects foreign origins, http-wildcards, and lookalikes (fail-closed)", () => {
    expect(isOriginAllowed("https://evil.com")).toBe(false);
    expect(isOriginAllowed("http://shop1.artemify.cloud")).toBe(false);
    expect(isOriginAllowed("https://artemify.cloud.evil.com")).toBe(false);
    expect(isOriginAllowed("https://sub.shop1.artemify.cloud")).toBe(false);
  });

  it("honors CORS_EXTRA_ORIGINS for BYOD domains", () => {
    expect(isOriginAllowed("https://shop.com")).toBe(false);
    process.env.CORS_EXTRA_ORIGINS = "https://shop.com, https://shop2.com ";
    expect(isOriginAllowed("https://shop.com")).toBe(true);
    expect(isOriginAllowed("https://shop2.com")).toBe(true);
    expect(isOriginAllowed("https://shop3.com")).toBe(false);
  });

  it("exposes the shop header to browsers", () => {
    expect(CORS_ALLOWED_HEADERS).toContain("x-pixelstack-shop");
  });
});

describe("rate-limit keys", () => {
  function req(user?: { id?: string; userId?: string }, ip = "9.9.9.9") {
    return {
      user,
      ip,
      headers: {},
      socket: {},
    } as never;
  }

  it("scopes user and ip budgets per shop", () => {
    const a = RequestContextStore.run(
      { channelSlug: "c", locale: "en", shopId: "shopA" },
      () => buildRateLimitKey(req({ id: "u1" })),
    );
    const b = RequestContextStore.run(
      { channelSlug: "c", locale: "en", shopId: "shopB" },
      () => buildRateLimitKey(req({ id: "u1" })),
    );
    expect(a).toBe("ratelimit:shop:shopA:user:u1");
    expect(b).toBe("ratelimit:shop:shopB:user:u1");
    expect(a).not.toBe(b); // same user, different budgets
  });

  it("falls back to default shop outside a request", () => {
    expect(buildRateLimitKey(req(undefined))).toBe(
      "ratelimit:shop:default:ip:9.9.9.9",
    );
  });

  it("keys real sessions by userId (tokens never carry id)", () => {
    // Regression: reading user.id (absent on TokenPayload) silently dropped
    // every authenticated user into one shared per-IP bucket, 429ing legit
    // realtime traffic behind CGNAT egress IPs.
    expect(buildRateLimitKey(req({ userId: "u9" }))).toBe(
      "ratelimit:shop:default:user:u9",
    );
    expect(buildRateLimitKey(req({ userId: "u9", id: "legacy" }))).toBe(
      "ratelimit:shop:default:user:u9",
    );
  });
});

describe("withParamShop", () => {
  it("re-scopes a known shop into the async context", () => {
    let seen = "";
    RequestContextStore.run(
      { channelSlug: "c", locale: "en", shopId: "default" },
      () =>
        withParamShop(
          { params: { shopId: "default" } } as never,
          {} as never,
          (() => {
            seen = RequestContextStore.get().shopId;
          }) as never,
        ),
    );
    expect(seen).toBe("default");
  });

  it("404s unknown shops (never silent fallback)", () => {
    const errors: unknown[] = [];
    withParamShop({ params: { shopId: "ghost" } } as never, {} as never, ((e?: unknown) =>
      errors.push(e)) as never);
    expect(errors[0]).toBeInstanceOf(NotFoundError);
  });

  it("membership roles are a closed set", () => {
    expect([...MEMBER_ROLES].sort()).toEqual(
      ["admin", "manager", "owner", "staff", "viewer"].sort(),
    );
  });
});
