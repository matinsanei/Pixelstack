// Slug availability (pure logic). Routes supply registry/DB reads.
import { describe, it, expect } from "vitest";
import {
  checkSlugAvailability,
  checkSlugFormat,
  isSlugTaken,
} from "../services/slug-availability.service.js";
import { payloadPlanFor, tenantAdminPayload, tenantPayload } from "../services/cms-access.service.js";

describe("checkSlugFormat", () => {
  it("accepts clean slugs", () => {
    expect(checkSlugFormat("my-shop-1")).toEqual({ available: true });
  });
  it("rejects bad format + reserved", () => {
    expect(checkSlugFormat("ab")).toEqual({ available: false, reason: "format" });
    expect(checkSlugFormat("-lead")).toEqual({ available: false, reason: "format" });
    expect(checkSlugFormat("do--uble")).toEqual({ available: false, reason: "format" });
    expect(checkSlugFormat("admin")).toEqual({ available: false, reason: "reserved" });
    expect(checkSlugFormat("dashboard")).toEqual({ available: false, reason: "reserved" });
  });
});

describe("isSlugTaken", () => {
  const input = {
    staticIds: ["default"],
    dynamicIds: ["legend"],
    applicationSlugs: ["matin"],
  };
  it("catches every source (case-insensitive)", () => {
    expect(isSlugTaken("default", input)).toBe(true);
    expect(isSlugTaken("LEGEND", input)).toBe(true);
    expect(isSlugTaken("Matin", input)).toBe(true);
    expect(isSlugTaken("fresh-shop", input)).toBe(false);
  });
  it("full check composes format + taken", () => {
    expect(checkSlugAvailability("fresh-shop", input)).toEqual({ available: true });
    expect(checkSlugAvailability("legend", input)).toEqual({ available: false, reason: "taken" });
    expect(checkSlugAvailability("ab", input)).toEqual({ available: false, reason: "format" });
  });
});

describe("payload tenant/user payloads", () => {
  it("maps hub plans to tenant plans", () => {
    expect(payloadPlanFor("free")).toBe("free");
    expect(payloadPlanFor("starter")).toBe("startup");
    expect(payloadPlanFor("growth")).toBe("pro");
    expect(payloadPlanFor("business")).toBe("enterprise");
    expect(payloadPlanFor(null)).toBe("startup");
    expect(payloadPlanFor("weird")).toBe("startup");
  });
  it("builds tenant create bodies", () => {
    const t = tenantPayload({ slug: "demo1", name: "Demo", plan: "growth", email: "a@b.co" }) as any;
    expect(t).toMatchObject({
      name: "Demo",
      slug: "demo1",
      plan: "pro",
      isActive: true,
      ownerInfo: { companyName: "Demo", email: "a@b.co" },
      saleorConfig: { channelSlug: "demo1-channel" },
    });
    expect(t.domain).toBeUndefined();
  });
  it("builds tenant-admin user bodies (membership shape)", () => {
    const u = tenantAdminPayload("A@B.co", "pw", "tid-1") as any;
    expect(u).toEqual({
      email: "a@b.co",
      password: "pw",
      role: "tenant-admin",
      tenants: [{ tenant: "tid-1" }],
    });
  });
});
