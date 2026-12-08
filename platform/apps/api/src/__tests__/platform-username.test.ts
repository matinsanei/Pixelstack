// Platform username rules: shape, normalization and reservations are
// enforced BEFORE reaching the DB — a bad handle can never ship.
import { describe, it, expect } from "vitest";
import {
  isReservedUsername,
  normalizeUsername,
} from "../services/platform-profile.service.js";

describe("normalizeUsername", () => {
  it("accepts valid handles and lowercases them", () => {
    expect(normalizeUsername("SaneiMatin85")).toBe("saneimatin85");
    expect(normalizeUsername("  a.b-c_d  ")).toBe("a.b-c_d");
    expect(normalizeUsername("abc")).toBe("abc");
  });

  it("rejects bad shapes", () => {
    for (const bad of ["ab", ".abc", "abc.", "-ab", "a", "a b", "a/b", "اa1", "", "x".repeat(41)]) {
      expect(() => normalizeUsername(bad)).toThrow();
    }
  });

  it("rejects reserved names (case-insensitive)", () => {
    for (const r of ["admin", "ADMIN", "Messages", "explore", "api", "pixelstack"]) {
      expect(() => normalizeUsername(r)).toThrow(/reserved/);
      expect(isReservedUsername(r)).toBe(true);
    }
    expect(isReservedUsername("saneimatin85")).toBe(false);
  });
});
