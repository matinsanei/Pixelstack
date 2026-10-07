// Runtime shop registry: auto-provisioned shops resolve with no restart.
// Pure in-memory paths only (persist/load need a DB — server-tested).
import { describe, it, expect } from "vitest";
import {
  getShop,
  isKnownShopHost,
  registerShopRuntime,
  resolveShop,
  shopIdFromSubdomain,
  type ShopConfig,
} from "../config/shops.js";

const demo: ShopConfig = {
  id: "demo9",
  engineUrl: "http://saleor-demo9:8000/graphql/",
  adminTokenKey: "SALEOR_ADMIN_AUTH_TOKEN_DEMO9",
  webhookSecretKey: "SALEOR_WEBHOOK_SECRET_DEMO9",
  channelSlug: "demo9-channel",
  domains: ["demo9.artemify.cloud"],
  saleorDb: { host: "saleor-db", port: 5432, user: "saleor", password: "x", database: "saleor_demo9" },
  mode: "full",
  locales: ["fa", "en"],
  brand: {},
  hasOwnEngine: false,
  hasOwnSaleorDb: false,
};

describe("runtime shop registry", () => {
  it("unknown auto-subdomain stays unknown (never default-silent)", () => {
    expect(shopIdFromSubdomain("ghost99.artemify.cloud")).toBeNull();
    expect(resolveShop({ host: "ghost99.artemify.cloud" }).id).toBe("default");
    expect(isKnownShopHost({ host: "ghost99.artemify.cloud" })).toBe(false);
  });

  it("non-hub hosts are untouched by the convention", () => {
    expect(shopIdFromSubdomain("demo9.example.com")).toBeNull();
    expect(shopIdFromSubdomain("artemify.cloud")).toBeNull();
    expect(shopIdFromSubdomain(undefined)).toBeNull();
  });

  it("registered shops resolve by subdomain + domain + id", () => {
    registerShopRuntime(demo);
    expect(getShop("demo9")?.channelSlug).toBe("demo9-channel");
    expect(shopIdFromSubdomain("demo9.artemify.cloud")).toBe("demo9");
    expect(resolveShop({ host: "demo9.artemify.cloud" }).id).toBe("demo9");
    expect(isKnownShopHost({ host: "demo9.artemify.cloud" })).toBe(true);
    expect(isKnownShopHost({ shopId: "demo9" })).toBe(true);
  });

  it("static SHOPS_JSON always wins on id collision", () => {
    const before = getShop("default")!;
    registerShopRuntime({ ...demo, id: "default" });
    expect(getShop("default")).toBe(before);
  });
});
