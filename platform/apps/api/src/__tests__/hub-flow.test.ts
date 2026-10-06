// Hub flow units: validation + Cloudflare DNS (mocked fetch, no network).
import { describe, it, expect } from "vitest";
import {
  validateSlug,
  validateDomain,
  validateEmail,
} from "../api/hub.routes.js";
import {
  sanitizeSubdomain,
  ensureSubdomain,
  deleteSubdomain,
} from "../services/cloudflare-dns.service.js";

describe("hub apply validation", () => {
  it("accepts clean slugs", () => {
    expect(validateSlug("my-shop-1")).toBe("my-shop-1");
    expect(validateSlug("  ABC  ")).toBe("abc");
  });
  it("rejects bad + reserved slugs", () => {
    for (const bad of ["ab", "a".repeat(41), "-lead", "trail-", "do--uble", "admin", "api", "default", "under_score", "dot.name"]) {
      expect(() => validateSlug(bad)).toThrow();
    }
  });
  it("accepts custom domains, rejects the auto-subdomain space", () => {
    expect(validateDomain("shop.com")).toBe("shop.com");
    expect(validateDomain("  Shop.COM. ")).toBe("shop.com");
    expect(validateDomain("")).toBeNull();
    expect(validateDomain(undefined)).toBeNull();
    for (const bad of ["not a domain", "artemify.cloud", "x.artemify.cloud", "a".repeat(250) + ".com"]) {
      expect(() => validateDomain(bad)).toThrow();
    }
  });
  it("validates contact email", () => {
    expect(validateEmail("a@b.co")).toBe("a@b.co");
    for (const bad of ["nope", "a@b", "@b.com", ""]) {
      expect(() => validateEmail(bad)).toThrow();
    }
  });
});

function cfFetch(routes: Record<string, { ok: boolean; status: number; body: unknown }>) {
  const calls: Array<{ url: string; init?: unknown }> = [];
  const fetchFn = async (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    calls.push({ url, init });
    const u = new URL(url);
    const key = `${init?.method || "GET"} ${u.pathname}`;
    const route = routes[key] ?? { ok: false, status: 404, body: { success: false, errors: [{ message: "no mock" }] } };
    return { ok: route.ok, status: route.status, json: async () => route.body };
  };
  return { calls, fetchFn };
}

const ENV_BACKUP = { ...process.env };

describe("cloudflare-dns", () => {
  it("sanitizes subdomains", () => {
    expect(sanitizeSubdomain("My-Shop_1")).toBe("my-shop1");
    expect(() => sanitizeSubdomain("ab")).toThrow();
    expect(() => sanitizeSubdomain("!!!")).toThrow();
  });

  it("creates missing CNAME (proxied) and returns id", async () => {
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    process.env.CLOUDFLARE_ZONE_ID = "zone";
    try {
      const { calls, fetchFn } = cfFetch({
        "GET /client/v4/zones/zone/dns_records": { ok: true, status: 200, body: { success: true, result: [] } },
        "POST /client/v4/zones/zone/dns_records": {
          ok: true, status: 200,
          body: { success: true, result: { id: "rec1", name: "s10.artemify.cloud", type: "CNAME", content: "shops.artemify.cloud" } },
        },
      });
      const out = await ensureSubdomain("s10", fetchFn);
      expect(out).toEqual({ fqdn: "s10.artemify.cloud", recordId: "rec1" });
      const post = calls.find((c) => (c.init as { method?: string })?.method === "POST");
      const body = JSON.parse((post?.init as { body: string }).body);
      expect(body).toMatchObject({ type: "CNAME", content: "shops.artemify.cloud", proxied: true });
    } finally {
      process.env = { ...ENV_BACKUP };
    }
  });

  it("is idempotent when the identical record exists", async () => {
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    process.env.CLOUDFLARE_ZONE_ID = "zone";
    try {
      const { calls, fetchFn } = cfFetch({
        "GET /client/v4/zones/zone/dns_records": {
          ok: true, status: 200,
          body: { success: true, result: [{ id: "rec9", name: "s10.artemify.cloud", type: "CNAME", content: "shops.artemify.cloud" }] },
        },
      });
      const out = await ensureSubdomain("s10", fetchFn);
      expect(out.recordId).toBe("rec9");
      expect(calls.some((c) => (c.init as { method?: string })?.method === "POST")).toBe(false);
    } finally {
      process.env = { ...ENV_BACKUP };
    }
  });

  it("throws loudly without token (never silent)", async () => {
    delete process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.CLOUDFLARE_ZONE_ID;
    const { fetchFn } = cfFetch({});
    await expect(ensureSubdomain("s10", fetchFn)).rejects.toThrow(/not configured/);
    process.env = { ...ENV_BACKUP };
  });

  it("deleteSubdomain removes matching records", async () => {
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    process.env.CLOUDFLARE_ZONE_ID = "zone";
    try {
      const { calls, fetchFn } = cfFetch({
        "GET /client/v4/zones/zone/dns_records": {
          ok: true, status: 200,
          body: { success: true, result: [{ id: "rec9", name: "s10.artemify.cloud", type: "CNAME", content: "x" }] },
        },
        "DELETE /client/v4/zones/zone/dns_records/rec9": { ok: true, status: 200, body: { success: true, result: {} } },
      });
      await deleteSubdomain("s10.artemify.cloud", fetchFn);
      expect(calls.some((c) => (c.init as { method?: string })?.method === "DELETE")).toBe(true);
    } finally {
      process.env = { ...ENV_BACKUP };
    }
  });
});
