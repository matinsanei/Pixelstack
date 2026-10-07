// Hard isolation: Saleor node resolution is fail-closed.
// Unprovisioned shops throw instead of sharing the default engine/DB.
import { describe, it, expect, vi, beforeEach } from "vitest";

describe("requireShopNode / requireShopSaleorDb", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.SHOPS_JSON;
  });

  it("default shop resolves to legacy values (single-shop boot)", async () => {
    const shops = await import("../config/shops.js");
    const node = shops.requireShopNode("default");
    expect(node.shopId).toBe("default");
    expect(typeof node.engineUrl).toBe("string");
    expect(typeof node.dbName).toBe("string");
    expect(() => shops.requireShopSaleorDb("default")).not.toThrow();
  });

  it("unprovisioned non-default shop throws instead of sharing", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "shopB", channelSlug: "shopb-channel" },
    ]);
    const shops = await import("../config/shops.js");
    expect(() => shops.requireShopNode("shopB")).toThrow(
      /no dedicated Saleor engine/,
    );
    expect(() => shops.requireShopSaleorDb("shopB")).toThrow(
      /no dedicated Saleor database/,
    );
    let err: unknown;
    try {
      shops.requireShopNode("shopB");
    } catch (e) {
      err = e;
    }
    expect((err as Error).name).toBe("ShopNotProvisionedError");
    // The error tells ops exactly what to do.
    expect((err as Error).message).toContain("/api/admin/saleor/nodes");
    delete process.env.SHOPS_JSON;
  });

  it("explicitly provisioned shop resolves to its OWN engine + DB", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      {
        id: "shopB",
        engineUrl: "http://saleor-shopb:8000/graphql/",
        channelSlug: "shopb-channel",
        saleorDb: { database: "saleor_shopb" },
      },
    ]);
    const shops = await import("../config/shops.js");
    const node = shops.requireShopNode("shopB");
    expect(node.engineUrl).toBe("http://saleor-shopb:8000/graphql/");
    expect(node.dbName).toBe("saleor_shopb");
    // Default shop untouched by the second shop's presence.
    expect(shops.requireShopNode("default").shopId).toBe("default");
    delete process.env.SHOPS_JSON;
  });

  it("catalog-mode shops need no worker (zero RAM path)", async () => {
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "showcase", mode: "catalog", channelSlug: "showcase" },
    ]);
    const shops = await import("../config/shops.js");
    // No engineUrl, no saleorDb — still resolves (nothing to provision).
    expect(shops.requireShopNode("showcase")).toEqual({
      shopId: "showcase",
      engineUrl: "",
      dbName: "",
    });
    delete process.env.SHOPS_JSON;
  });

  it("partial provisioning fails closed on the missing half", async () => {
    // Engine yes, DB no → DB resolution throws; engine resolves.
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "shopC", engineUrl: "http://saleor-shopc:8000/graphql/" },
    ]);
    const shops = await import("../config/shops.js");
    expect(shops.requireShopNode("shopC").engineUrl).toContain("shopc");
    expect(() => shops.requireShopSaleorDb("shopC")).toThrow();
    delete process.env.SHOPS_JSON;
  });
});
