// Phase-1 multi-tenancy round 4: cache-key partitioning + background scope.
// Pure key-shape tests (no Redis) + tenant-scope runner semantics.
import { describe, it, expect } from "vitest";
import { buildRouteCacheKey } from "../middleware/cache.middleware.js";
import {
  runAsShop,
  runAcrossShops,
  allShopIds,
} from "../core/tenant-scope.js";
import { RequestContextStore } from "../core/request-context.js";
import { shopSegment } from "../middleware/rate-limiter.middleware.js";

describe("buildRouteCacheKey", () => {
  it("partitions identical paths by shop", () => {
    const a = buildRouteCacheKey("/homepage", {}, {}, "layout:page", [], "shopA");
    const b = buildRouteCacheKey("/homepage", {}, {}, "layout:page", [], "shopB");
    expect(a).toBe("layout:page:s:shopA:/homepage");
    expect(b).toBe("layout:page:s:shopB:/homepage");
    expect(a).not.toBe(b);
  });

  it("keeps varyBy semantics after the shop segment", () => {
    const k = buildRouteCacheKey(
      "/product/x",
      {},
      { slug: "x" },
      "layout:product",
      ["slug"],
      "shopA",
    );
    expect(k).toBe("layout:product:s:shopA:/product/x:slug=x");
  });

  it("falls back to default shop and keeps full query string by default", () => {
    const k = buildRouteCacheKey("/api/products", { b: 2, a: 1 }, {}, "api");
    expect(k).toBe("api:s:default:/api/products:a=1:b=2");
  });
});

describe("tenant-scope", () => {
  it("runAsShop establishes shop + channel", () => {
    const seen = runAsShop("default", () => ({ ...RequestContextStore.get() }));
    expect(seen.shopId).toBe("default");
    expect(typeof seen.channelSlug).toBe("string");
  });

  it("runAcrossShops visits every registered shop", async () => {
    const visited: string[] = [];
    await runAcrossShops(async (shopId) => {
      visited.push(shopId);
      // Context inside the callback matches the visited shop.
      expect(RequestContextStore.get().shopId).toBe(shopId);
    });
    expect(visited).toEqual(allShopIds());
    expect(visited.length).toBeGreaterThan(0);
  });

  it("shopSegment follows the ambient context", () => {
    expect(
      RequestContextStore.run(
        { channelSlug: "c", locale: "en", shopId: "shopZ" },
        () => shopSegment(),
      ),
    ).toBe("shopZ");
    expect(shopSegment()).toBe("default");
  });
});
