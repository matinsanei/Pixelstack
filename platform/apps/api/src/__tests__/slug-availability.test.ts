// Slug availability (pure logic). Routes supply registry/DB reads.
import { describe, it, expect } from "vitest";
import {
  checkSlugAvailability,
  checkSlugFormat,
  isSlugTaken,
} from "../services/slug-availability.service.js";
import { cmsUsername } from "../services/cms-access.service.js";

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

describe("cmsUsername", () => {
  it("prefixes safely", () => {
    expect(cmsUsername("Legend")).toBe("shop-legend");
    expect(cmsUsername("  my-shop  ")).toBe("shop-my-shop");
  });
});
