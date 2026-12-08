// Sign-in policy: ordered methods (admin-controlled) + identifier routing.
// Pure functions only — no DB, no network.
import { describe, it, expect } from "vitest";
import {
  AUTH_METHODS,
  normalizeAuthMethods,
} from "../config/shop-settings.js";
import {
  classifyPasswordIdentifier,
  normalizeLoginUsername,
} from "../services/auth-orchestrator/user-login.service.js";
import { getGoogleAuthUrl } from "../services/oauth.service.js";
// Runtime barrel (the handler imports THIS object) — a missing re-export
// compiles fine but explodes as "is not a function" at request time.
import * as authOrchestrator from "../services/auth-orchestrator.service.js";

const mockRes = () => {
  const cookies: Record<string, { value: string; opts: any }> = {};
  return {
    cookies,
    cookie: (name: string, value: string, opts: any) => {
      cookies[name] = { value, opts };
    },
  };
};

describe("normalizeAuthMethods", () => {
  it("keeps the admin-defined order", () => {
    expect(
      normalizeAuthMethods(["google", "email", "otp", "password"]),
    ).toEqual(["google", "email", "otp", "password"]);
    expect(normalizeAuthMethods(["password", "email"])).toEqual([
      "password",
      "email",
    ]);
  });

  it("drops unknown values and duplicates", () => {
    expect(normalizeAuthMethods(["email", "email", "ldap", 42])).toEqual([
      "email",
    ]);
  });

  it("promotes the legacy defaults to Google-first (not customized yet)", () => {
    expect(normalizeAuthMethods(["otp", "email"])).toEqual([
      "google",
      "otp",
      "email",
    ]);
    expect(normalizeAuthMethods(["otp", "email", "password"])).toEqual([
      "google",
      "otp",
      "email",
      "password",
    ]);
  });

  it("never re-adds Google once an admin saved a custom order", () => {
    expect(normalizeAuthMethods(["email", "password"])).toEqual([
      "email",
      "password",
    ]);
  });

  it("falls back to OTP + email on empty/invalid input", () => {
    expect(normalizeAuthMethods(undefined)).toEqual(["otp", "email"]);
    expect(normalizeAuthMethods([])).toEqual(["otp", "email"]);
    expect(normalizeAuthMethods(["nope"])).toEqual(["otp", "email"]);
  });

  it("exposes every supported method", () => {
    expect([...AUTH_METHODS]).toEqual(["google", "email", "otp", "password"]);
  });
});

describe("auth orchestrator barrel", () => {
  it("re-exports every symbol the HTTP handler calls", () => {
    expect(typeof authOrchestrator.classifyPasswordIdentifier).toBe("function");
    expect(typeof authOrchestrator.loginWithPassword).toBe("function");
    expect(typeof authOrchestrator.loginWithUsernamePassword).toBe("function");
  });
});

describe("classifyPasswordIdentifier", () => {
  it("routes emails, phones and usernames", () => {
    expect(classifyPasswordIdentifier("a@b.com")).toBe("email");
    expect(classifyPasswordIdentifier("09121234567")).toBe("phone");
    expect(classifyPasswordIdentifier("+989121234567")).toBe("phone");
    expect(classifyPasswordIdentifier("matin")).toBe("username");
    expect(classifyPasswordIdentifier("@matin")).toBe("username");
  });
});

describe("normalizeLoginUsername", () => {
  it("lowercases and strips a leading @", () => {
    expect(normalizeLoginUsername("  @Matin ")).toBe("matin");
    expect(normalizeLoginUsername("Matin")).toBe("matin");
  });
});

describe("app OAuth hand-off", () => {
  it("stores the client nonce in the oauth_app cookie", () => {
    const res = mockRes();
    const nonce = "ab".repeat(16);
    getGoogleAuthUrl(res as any, false, "", nonce);
    const cookie = res.cookies["oauth_app"]!;
    expect(cookie.value).toBe(nonce);
    expect(cookie.opts.httpOnly).toBe(true);
    expect(cookie.opts.sameSite).toBe("lax");
  });

  it("does not set the app cookie for the web flow", () => {
    const res = mockRes();
    getGoogleAuthUrl(res as any, false, "");
    expect(res.cookies.oauth_app).toBeUndefined();
  });
});
