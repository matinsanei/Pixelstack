// Identity extras: age derivation + handle-change cooldown. Both helpers are
// pure (no DB) so the contract is locked without fixtures.
import { describe, it, expect } from "vitest";
import {
  calcAge,
  usernameChangeStatus,
  USERNAME_CHANGE_COOLDOWN_MS,
} from "../services/platform-profile.service.js";

const NOW = new Date("2026-10-16T12:00:00Z");

describe("calcAge", () => {
  it("returns null for missing/garbage input", () => {
    expect(calcAge(null, NOW)).toBeNull();
    expect(calcAge("", NOW)).toBeNull();
    expect(calcAge("not-a-date", NOW)).toBeNull();
  });

  it("computes whole years (birthday passed this year)", () => {
    expect(calcAge("2000-01-15", NOW)).toBe(26);
  });

  it("computes whole years (birthday NOT yet this year)", () => {
    expect(calcAge("2000-12-15", NOW)).toBe(25);
  });

  it("accepts Date objects", () => {
    expect(calcAge(new Date("1995-10-16T00:00:00Z"), NOW)).toBe(31);
  });

  it("rejects future dates and absurd ages", () => {
    expect(calcAge("2030-01-01", NOW)).toBeNull();
    expect(calcAge("1800-01-01", NOW)).toBeNull();
  });
});

describe("usernameChangeStatus", () => {
  it("allows the first change (never changed)", () => {
    expect(usernameChangeStatus(null, NOW)).toEqual({ allowed: true });
  });

  it("blocks inside the 30-day window with retry days", () => {
    const yesterday = new Date(NOW.getTime() - 24 * 60 * 60 * 1000);
    const status = usernameChangeStatus(yesterday, NOW);
    expect(status.allowed).toBe(false);
    if (!status.allowed) {
      expect(status.retryAfterDays).toBe(29);
    }
    expect(USERNAME_CHANGE_COOLDOWN_MS).toBe(30 * 24 * 60 * 60 * 1000);
  });

  it("allows after the window elapsed", () => {
    const old = new Date(NOW.getTime() - 31 * 24 * 60 * 60 * 1000);
    expect(usernameChangeStatus(old, NOW)).toEqual({ allowed: true });
  });
});
