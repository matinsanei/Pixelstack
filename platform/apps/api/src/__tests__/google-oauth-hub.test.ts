// Hub Google OAuth intent: state-prefix + cookie detection.
// No DB, no network — generateAuthUrl works offline.
import { describe, it, expect } from "vitest";
import {
  HUB_STATE_PREFIX,
  getGoogleAuthUrl,
  isHubOAuthRequest,
} from "../services/oauth.service.js";

const mockRes = () => {
  const cookies: Record<string, { value: string; opts: any }> = {};
  return {
    cookies,
    cookie: (name: string, value: string, opts: any) => {
      cookies[name] = { value, opts };
    },
  };
};

describe("hub OAuth intent", () => {
  it("non-hub flow: plain state, no marker cookie", () => {
    const res = mockRes();
    const url = getGoogleAuthUrl(res as any, false);
    const state = new URL(url).searchParams.get("state")!;
    expect(state.startsWith(HUB_STATE_PREFIX)).toBe(false);
    expect(res.cookies["hub_oauth"]).toBeUndefined();
    expect(res.cookies["oauth_state"]!.value).toBe(state);
  });

  it("hub flow: prefixed state + host-only marker cookie", () => {
    const res = mockRes();
    const url = getGoogleAuthUrl(res as any, true);
    const state = new URL(url).searchParams.get("state")!;
    expect(state.startsWith(HUB_STATE_PREFIX)).toBe(true);
    // Server-set cookie is host-only (no Domain) — valid on the API host.
    expect(res.cookies["hub_oauth"]!.value).toBe("1");
    expect(res.cookies["hub_oauth"]!.opts.domain).toBeUndefined();
    expect(res.cookies["oauth_state"]!.value).toBe(state);
  });

  it("detects hub via cookie OR state prefix", () => {
    expect(isHubOAuthRequest({ cookies: { hub_oauth: "1" }, query: {} } as any)).toBe(true);
    expect(
      isHubOAuthRequest({ cookies: {}, query: { state: `${HUB_STATE_PREFIX}abc` } } as any),
    ).toBe(true);
    // Cookie lost but state survived Google round-trip — the incident case.
    expect(
      isHubOAuthRequest({ cookies: undefined, query: { state: `${HUB_STATE_PREFIX}abc` } } as any),
    ).toBe(true);
  });

  it("rejects shop flow", () => {
    expect(isHubOAuthRequest({ cookies: {}, query: { state: "plainhex" } } as any)).toBe(false);
    expect(isHubOAuthRequest({ cookies: {}, query: {} } as any)).toBe(false);
    expect(isHubOAuthRequest(undefined as any)).toBe(false);
  });
});
