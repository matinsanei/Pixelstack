// Auto-provision handle derivation: pure functions, no DB, no network.
import { describe, it, expect } from "vitest";
import {
  normalizeUsername,
  sanitizeHandleCandidate,
} from "../services/platform-profile.service.js";

describe("sanitizeHandleCandidate", () => {
  it("keeps a clean email local-part", () => {
    expect(sanitizeHandleCandidate("saneimatin33")).toBe("saneimatin33");
  });

  it("lowercases and strips invalid chars", () => {
    expect(sanitizeHandleCandidate("Sanei.Matin+33")).toBe("sanei.matin33");
  });

  it("returns null when too short after cleanup", () => {
    expect(sanitizeHandleCandidate("ab")).toBeNull();
    expect(sanitizeHandleCandidate("!!!")).toBeNull();
    expect(sanitizeHandleCandidate("")).toBeNull();
  });

  it("rejects reserved handles so derivation falls through", () => {
    expect(sanitizeHandleCandidate("admin")).toBeNull();
    expect(sanitizeHandleCandidate("feed")).toBeNull();
  });

  it("trims edge separators and caps length", () => {
    expect(sanitizeHandleCandidate("..matin..")).toBe("matin");
    const long = sanitizeHandleCandidate("a".repeat(60));
    expect(long!.length).toBeLessThanOrEqual(40);
  });
});

describe("normalizeUsername (unchanged contract)", () => {
  it("accepts valid handles", () => {
    expect(normalizeUsername("Sanei_Matin-33")).toBe("sanei_matin-33");
  });

  it("throws user-safe errors on invalid input", () => {
    expect(() => normalizeUsername("ab")).toThrow(/3-40/);
    expect(() => normalizeUsername("admin")).toThrow(/reserved/);
  });
});
