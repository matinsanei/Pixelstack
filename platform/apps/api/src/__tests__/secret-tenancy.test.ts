// Per-shop secrets: STRAPI_API_TOKEN_<SHOP> override routing.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("strapiToken (per-shop override)", () => {
  const OLD_ENV = { ...process.env };
  beforeEach(() => {
    vi.resetModules();
    delete process.env.SHOPS_JSON;
    delete process.env.STRAPI_API_TOKEN_SHOPX;
  });
  afterEach(() => {
    process.env = { ...OLD_ENV };
  });

  it("prefers STRAPI_API_TOKEN_<SHOP> over the global token", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "shopx", channelSlug: "shopx" },
    ]);
    process.env.STRAPI_API_TOKEN_SHOPX = "tok-shopx";
    const settings = await import("../config/shop-settings.js");
    expect(settings.strapiToken("shopx")).toBe("tok-shopx");
  });

  it("falls back to global when no override exists", async () => {
    const settings = await import("../config/shop-settings.js");
    // DB-managed base with empty cache + no env → empty (never throws).
    expect(settings.strapiToken("default")).toBe("");
  });

  it("parseShopSecretKey recognizes the STRAPI_API_TOKEN base", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "shopx", channelSlug: "shopx" },
    ]);
    const settings = await import("../config/shop-settings.js");
    expect(settings.parseShopSecretKey("STRAPI_API_TOKEN_SHOPX")).toEqual({
      base: "STRAPI_API_TOKEN",
      shopId: "shopx",
    });
    expect(settings.parseShopSecretKey("STRAPI_API_TOKEN")).toBeNull();
  });
});
