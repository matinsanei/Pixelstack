// Stoat bridge helpers: deterministic credential derivation (pure) —
// the same user id always yields the same bridge email and vault key.
import { describe, it, expect } from "vitest";
import {
  bridgeEmailFor,
  vaultKeyFor,
} from "../services/stoat-bridge.service.js";

const UID = "fc227aea-f4e0-4566-910f-919a4bad808c";

describe("bridgeEmailFor", () => {
  it("derives a stable bridge email", () => {
    expect(bridgeEmailFor(UID)).toBe("u-fc227aeaf4e0@users.artemify.cloud");
    expect(bridgeEmailFor(UID.toUpperCase())).toBe(bridgeEmailFor(UID));
  });

  it("rejects non-uuid input", () => {
    expect(() => bridgeEmailFor("not-a-user")).toThrow();
    expect(() => bridgeEmailFor("")).toThrow();
  });
});

describe("vaultKeyFor", () => {
  it("derives an UPPER_SNAKE vault key", () => {
    const key = vaultKeyFor(UID);
    expect(key).toMatch(/^STOAT_PW_[0-9A-F]{32}$/);
  });

  it("rejects non-uuid input", () => {
    expect(() => vaultKeyFor("nope")).toThrow();
  });
});
