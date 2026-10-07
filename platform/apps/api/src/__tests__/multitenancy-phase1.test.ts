// Phase-1 multi-tenancy: host classification + shop binding rules.
// Pure functions only — no DB, no network.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { isKnownShopHost } from "../config/shops.js";

describe("isKnownShopHost (default single-shop env)", () => {
  it("explicit known shop id is known", () => {
    expect(isKnownShopHost({ shopId: "default" })).toBe(true);
  });
  it("unknown shop id without host is unknown", () => {
    expect(isKnownShopHost({ shopId: "nope" })).toBe(false);
    expect(isKnownShopHost({})).toBe(false);
  });
  it("local/dev hosts are known", () => {
    for (const h of [
      "localhost",
      "localhost:3001",
      "127.0.0.1",
      "127.0.0.1:3000",
      "192.168.1.20",
      "10.0.0.5",
      "172.18.0.4",
      "myshop.local",
    ]) {
      expect(isKnownShopHost({ host: h })).toBe(true);
    }
  });
  it("platform apexes (DOMAIN_NAME=example.com in test env) are known", () => {
    for (const h of [
      "example.com",
      "www.example.com",
      "admin.example.com",
      "api.example.com",
      "artemis.example.com",
    ]) {
      expect(isKnownShopHost({ host: h })).toBe(true);
    }
  });
  it("unknown subdomains and foreign domains are unknown", () => {
    expect(isKnownShopHost({ host: "typo.artemify.cloud" })).toBe(false);
    expect(isKnownShopHost({ host: "evil.com" })).toBe(false);
    expect(isKnownShopHost({ host: "shop.example.net" })).toBe(false);
  });
  it("host matching is case-insensitive and port-tolerant", () => {
    expect(isKnownShopHost({ host: "ADMIN.EXAMPLE.COM:443" })).toBe(true);
  });
});

describe("isKnownShopHost (fleet registry via SHOPS_JSON)", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("registered shop domains and channels are known", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "demo", channelSlug: "demo-channel", domains: ["demo.artemify.cloud"] },
    ]);
    const shops = await import("../config/shops.js");
    expect(shops.isKnownShopHost({ host: "demo.artemify.cloud" })).toBe(true);
    expect(shops.isKnownShopHost({ channelSlug: "demo-channel" })).toBe(true);
    expect(shops.isKnownShopHost({ shopId: "demo" })).toBe(true);
    expect(shops.isKnownShopHost({ host: "other.com" })).toBe(false);
    delete process.env.SHOPS_JSON;
  });
});
