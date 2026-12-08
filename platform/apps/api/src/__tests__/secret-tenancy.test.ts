// CMS needs NO per-shop tokens (single Payload service account, server
// env). This locks that in: STRAPI_API_TOKEN routing is gone, and no CMS
// key may re-enter the tenant-secret registry (a shared CMS token would
// let one shop's key read another shop's CMS).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("CMS token removal (no per-shop CMS secrets)", () => {
  const OLD_ENV = { ...process.env };
  beforeEach(() => {
    vi.resetModules();
    delete process.env.SHOPS_JSON;
  });
  afterEach(() => {
    process.env = { ...OLD_ENV };
  });

  it("shop-settings exposes no strapiToken helper", async () => {
    const settings = await import("../config/shop-settings.js");
    expect((settings as any).strapiToken).toBeUndefined();
  });

  it("cmsConfig carries no per-shop CMS url/token", async () => {
    const settings = await import("../config/shop-settings.js");
    const cfg = settings.cmsConfig("default");
    expect(cfg).not.toHaveProperty("strapiApiUrl");
    expect(cfg).not.toHaveProperty("previewSecret");
    expect(cfg).toHaveProperty("layoutCacheTtl");
  });

  it("STRAPI_API_TOKEN is not a routable tenant-secret base", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "shopx", channelSlug: "shopx" },
    ]);
    const settings = await import("../config/shop-settings.js");
    expect(settings.parseShopSecretKey("STRAPI_API_TOKEN_SHOPX")).toBeNull();
    expect(settings.parseShopSecretKey("STRAPI_API_TOKEN")).toBeNull();
  });
});
