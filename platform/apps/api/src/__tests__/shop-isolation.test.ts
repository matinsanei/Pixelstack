// Shop isolation units: per-shop auth + OTP namespacing + param binding.
// No DB, no network — Redis is mocked in-memory, JWT uses test secrets.

import { describe, it, expect, vi, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { RequestContextStore } from "../core/request-context.js";
import { currentShopId } from "../services/auth-orchestrator/config.js";
import {
  bindShopParam,
  isPlatformAdmin,
  tokenShop,
} from "../middlewares/shopAdmin.middleware.js";
import { profileCompletionAuth } from "../middlewares/profileCompletionAuth.middleware.js";

// ---- codeManager with in-memory Redis ----
const mem = new Map<string, string>();
vi.mock("../config/redis.js", () => ({
  default: {
    set: async (k: string, v: string) => {
      mem.set(k, String(v));
      return "OK";
    },
    get: async (k: string) => mem.get(k) ?? null,
    del: async (k: string) => (mem.delete(k) ? 1 : 0),
  },
}));

import { storeCode, verifyCode } from "../services/codeManager.js";

// ---- hub-notify with failing + working mail ----
const mailState = { fail: false };
vi.mock("../services/email.service.js", () => ({
  sendNotificationEmail: async () => {
    if (mailState.fail) throw new Error("SMTP down");
  },
}));

import {
  notifyApplicationReceived,
  notifyApplicationDecided,
} from "../services/hub-notify.service.js";

const inShop = <T>(shopId: string, fn: () => T): T =>
  RequestContextStore.run({ channelSlug: "c", locale: "en", shopId }, fn);

describe("currentShopId", () => {
  it("defaults to 'default' outside a request", () => {
    expect(currentShopId()).toBe("default");
  });
  it("follows the request shop", () => {
    expect(inShop("shopA", () => currentShopId())).toBe("shopA");
  });
});

describe("OTP shop namespacing (codeManager)", () => {
  beforeEach(() => mem.clear());

  it("a code from shop A never verifies on shop B", async () => {
    const code = await inShop("shopA", () => storeCode("09120000000"));
    expect(await inShop("shopB", () => verifyCode("09120000000", code))).toBe(false);
    // ...and the shop-A code is still unconsumed afterwards.
    expect(await inShop("shopA", () => verifyCode("09120000000", code))).toBe(true);
  });

  it("verify consumes one-time (replay fails)", async () => {
    const code = await inShop("shopA", () => storeCode("user@x.co"));
    expect(await inShop("shopA", () => verifyCode("user@x.co", code))).toBe(true);
    expect(await inShop("shopA", () => verifyCode("user@x.co", code))).toBe(false);
  });

  it("explicit hub scope is disjoint from shop scopes", async () => {
    const code = await storeCode("same@x.co", "hub");
    expect(await inShop("default", () => verifyCode("same@x.co", code))).toBe(false);
    expect(await verifyCode("same@x.co", code, "hub")).toBe(true);
  });
});

describe("bindShopParam", () => {
  const reqAs = (roles: string[], shop?: string) =>
    ({ user: { userId: "u1", roles, ...(shop ? { shop } : {}) } }) as any;

  it("platform admins pass any shop through", () => {
    expect(bindShopParam(reqAs(["admin"], "default"), "shopB")).toBe("shopB");
    expect(bindShopParam(reqAs(["admin"], "default"), "")).toBeUndefined();
  });

  it("non-platform callers resolve missing selector to their own shop", () => {
    expect(bindShopParam(reqAs(["customer"], "shopA"), "")).toBe("shopA");
    expect(bindShopParam(reqAs(["customer"], "shopA"), undefined)).toBe("shopA");
  });

  it("non-platform callers pass their own shop, 403 on others", () => {
    expect(bindShopParam(reqAs(["customer"], "shopA"), "shopA")).toBe("shopA");
    expect(() => bindShopParam(reqAs(["customer"], "shopA"), "shopB")).toThrowError(
      /Access denied to shop 'shopB'/,
    );
  });

  it("legacy tokens without a shop claim are treated as default", () => {
    const req = reqAs(["customer"]);
    expect(tokenShop(req)).toBe("default");
    expect(isPlatformAdmin(req)).toBe(false);
    expect(bindShopParam(req, "")).toBe("default");
  });
});

describe("profileCompletionAuth shop binding", () => {
  const secret = process.env.JWT_EMAIL_VERIFICATION_SECRET!;
  const runMw = (token: string, shopId: string) =>
    new Promise<{ ok: boolean; status?: number; user?: any }>((resolve) => {
      const req: any = { headers: { authorization: `Bearer ${token}` } };
      inShop(shopId, () =>
        profileCompletionAuth(req, {} as any, (err?: any) => {
          if (err) resolve({ ok: false, status: err.statusCode });
          else resolve({ ok: true, user: req.user });
        }),
      );
    });

  it("rejects a completion token on another shop", async () => {
    const token = jwt.sign({ phone: "09120000000", action: "complete-profile", shop: "shopA" }, secret, {
      expiresIn: "1h",
    });
    const res = await runMw(token, "shopB");
    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
  });

  it("accepts it on the issuing shop and exposes phone", async () => {
    const token = jwt.sign({ phone: "09120000000", action: "complete-profile", shop: "shopA" }, secret, {
      expiresIn: "1h",
    });
    const res = await runMw(token, "shopA");
    expect(res.ok).toBe(true);
    expect(res.user).toMatchObject({ phone: "09120000000" });
  });

  it("legacy tokens without shop claim work on default only", async () => {
    const token = jwt.sign({ phone: "09120000000", action: "complete-profile" }, secret, {
      expiresIn: "1h",
    });
    expect((await runMw(token, "default")).ok).toBe(true);
    expect((await runMw(token, "shopA")).ok).toBe(false);
  });
});

describe("hub notifications never throw", () => {
  beforeEach(() => {
    mailState.fail = false;
  });

  it("received/decided resolve true when mail works", async () => {
    await expect(
      notifyApplicationReceived({ to: "a@x.co", slug: "s1", name: "S1" }),
    ).resolves.toBe(true);
    await expect(
      notifyApplicationDecided({ to: "a@x.co", slug: "s1", name: "S1", status: "active", address: "s1.artemify.cloud" }),
    ).resolves.toBe(true);
    await expect(
      notifyApplicationDecided({ to: "a@x.co", slug: "s1", name: "S1", status: "rejected", reason: "taken" }),
    ).resolves.toBe(true);
  });

  it("degrades to logs (false) when SMTP is down — never rejects", async () => {
    mailState.fail = true;
    await expect(
      notifyApplicationReceived({ to: "a@x.co", slug: "s1", name: "S1" }),
    ).resolves.toBe(false);
    await expect(
      notifyApplicationDecided({ to: "a@x.co", slug: "s1", name: "S1", status: "rejected", reason: "taken" }),
    ).resolves.toBe(false);
  });
});
