// Mandatory handle-claim contract: availability classifier + claim error
// mapping. Atomicity itself lives in the DB UNIQUE indexes (claimProfile
// translates 23505 → TAKEN); these tests lock the HTTP surface around it.
import { describe, it, expect } from "vitest";
import {
  classifyUsernameProbe,
  sendClaimError,
} from "../api/auth-controller/handlers/profile.handlers.js";

function fakeRes() {
  const calls: Array<["status" | "json", unknown]> = [];
  const res = {
    status(code: number) {
      calls.push(["status", code]);
      return res;
    },
    json(body: unknown) {
      calls.push(["json", body]);
      return res;
    },
  };
  return { res, calls };
}

describe("classifyUsernameProbe", () => {
  it("marks free handles available (normalized)", () => {
    expect(classifyUsernameProbe("SaneiMatin85", null)).toEqual({
      available: true,
      username: "saneimatin85",
    });
  });

  it("marks owned handles taken", () => {
    expect(
      classifyUsernameProbe("saneimatin85", { username: "saneimatin85" }),
    ).toEqual({ available: false, reason: "taken" });
  });

  it("distinguishes invalid shapes", () => {
    for (const bad of ["ab", ".abc", "a b", "اa1", ""]) {
      expect(classifyUsernameProbe(bad, null)).toEqual({
        available: false,
        reason: "invalid",
      });
    }
  });

  it("distinguishes reserved names", () => {
    expect(classifyUsernameProbe("admin", null)).toEqual({
      available: false,
      reason: "reserved",
    });
  });
});

describe("sendClaimError", () => {
  it("maps TAKEN/ALREADY_CLAIMED to 409 with code", () => {
    for (const code of ["TAKEN", "ALREADY_CLAIMED"]) {
      const { res, calls } = fakeRes();
      const err = new Error("taken") as Error & { code?: string };
      err.code = code;
      expect(sendClaimError(res, err)).toBe(true);
      expect(calls).toEqual([
        ["status", 409],
        ["json", { success: false, error: "taken", code }],
      ]);
    }
  });

  it("maps validation failures to 400", () => {
    const { res, calls } = fakeRes();
    expect(sendClaimError(res, new Error("Username must be 3-40 characters"))).toBe(true);
    expect(calls[0]).toEqual(["status", 400]);
    expect(calls[1]?.[1]).toMatchObject({ success: false, code: "INVALID_USERNAME" });
  });

  it("passes unknown errors through (returns false, sends nothing)", () => {
    const { res, calls } = fakeRes();
    expect(sendClaimError(res, new Error("ECONNREFUSED"))).toBe(false);
    expect(calls).toEqual([]);
  });
});
