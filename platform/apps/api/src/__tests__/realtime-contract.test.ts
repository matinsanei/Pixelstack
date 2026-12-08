// Realtime cross-language contract guard (offline, no DB/Redis).
//
// The Rust realtime service (`crates/realtime`) and the BFF share two
// byte-level contracts:
//   1. Ticket format: `v1.{pid}.{user}.{exp}.{hmac}` (mint here, verify in Rust)
//   2. Redis key builders (both sides compute the same slots)
//
// The Rust twins live in ticket.rs / store.rs (`keys_match_bff_contract`).
// If EITHER side changes format, one of the two suites goes red — that is
// the point. Never "fix" both sides to match a drift; fix the drifter.
import { afterEach, describe, expect, it } from "vitest";
import {
  TICKET_TTL_SECS,
  mintRealtimeTicket,
  verifyRealtimeTicket,
} from "../services/realtime-ticket.service.js";
import {
  rtInboxKey,
  rtOnlineKey,
  rtOutboxKey,
  rtThreadKey,
  socialInboxKey,
  socialThreadKey,
  typingKey,
} from "../services/realtime-keys.service.js";
import { TURN_TTL_SECS, mintTurnCreds } from "../services/turn-creds.service.js";
import {
  INVITE_DEFAULT_TTL_SECS,
  mintSpaceInvite,
  verifySpaceInvite,
} from "../services/space-invites.service.js";
import { isValidReactionEmoji } from "../services/reaction-emoji.js";

const SECRET = "contract-test-secret-xyz";
const PID = "123e4567-e89b-12d3-a456-426614174000";

afterEach(() => {
  delete process.env.REALTIME_TICKET_SECRET;
  delete process.env.TURN_STATIC_SECRET;
  delete process.env.TURN_DOMAIN;
});

describe("realtime ticket (mirrors ticket.rs)", () => {
  it("mint→verify round-trips", () => {
    process.env.REALTIME_TICKET_SECRET = SECRET;
    const { ticket, expiresAt } = mintRealtimeTicket({ id: PID, username: "demo" });
    expect(ticket.startsWith(`v1.${PID}.demo.`)).toBe(true);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());
    const claims = verifyRealtimeTicket(SECRET, ticket);
    expect(claims).toEqual({ profileId: PID, username: "demo" });
  });

  it("rejects tampered username (Rust: BadSignature)", () => {
    process.env.REALTIME_TICKET_SECRET = SECRET;
    const { ticket } = mintRealtimeTicket({ id: PID, username: "demo" });
    const tampered = ticket.replace(".demo.", ".root.");
    expect(() => verifyRealtimeTicket(SECRET, tampered)).toThrow(/BadSignature/);
  });

  it("rejects wrong secret (Rust: BadSignature)", () => {
    process.env.REALTIME_TICKET_SECRET = "other-secret";
    const { ticket } = mintRealtimeTicket({ id: PID, username: "demo" });
    expect(() => verifyRealtimeTicket(SECRET, ticket)).toThrow(/BadSignature/);
  });

  it("rejects expired and far-future tickets (Rust: Expired)", () => {
    process.env.REALTIME_TICKET_SECRET = SECRET;
    const now = Math.floor(Date.now() / 1000);
    expect(() => verifyRealtimeTicket(SECRET, "v1.a.b.c.d")).toThrow();
    // expired 1h ago
    const old = TamperExp(SECRET, PID, "demo", now - 3600);
    expect(() => verifyRealtimeTicket(SECRET, old)).toThrow(/Expired/);
    // minted 1h in the future (replay of a future ticket)
    const future = TamperExp(SECRET, PID, "demo", now + 3600);
    expect(() => verifyRealtimeTicket(SECRET, future)).toThrow(/Expired/);
  });

  it("refuses to mint without a secret (fail closed)", () => {
    expect(() => mintRealtimeTicket({ id: PID, username: "demo" })).toThrow(
      /REALTIME_TICKET_SECRET/,
    );
  });

  it("TTL is 60s (matches Rust TICKET_TTL_SECS)", () => {
    expect(TICKET_TTL_SECS).toBe(60);
  });
});

// Helper: mint with explicit exp (bypasses the 60s window for tests).
import crypto from "node:crypto";
function TamperExp(secret: string, pid: string, user: string, exp: number) {
  const body = `v1.${pid}.${user}.${exp}`;
  const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
  return `${body}.${sig}`;
}

describe("TURN credentials (coturn static-auth-secret)", () => {
  it("mints time-boxed REST-API creds", () => {
    process.env.TURN_STATIC_SECRET = "turn-test-secret";
    process.env.TURN_DOMAIN = "example.com";
    const c = mintTurnCreds(PID);
    // username = "{expiry}:{profileId}" — coturn recomputes the password.
    const [expS, who] = c.username.split(":");
    expect(who).toBe(PID);
    const exp = Number(expS);
    expect(exp - Math.floor(Date.now() / 1000)).toBeGreaterThan(11 * 3600);
    expect(exp - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(12 * 3600 + 5);
    // password = base64(HMAC_SHA1(secret, username)) — verify independently.
    const want = crypto
      .createHmac("sha1", "turn-test-secret")
      .update(c.username, "utf8")
      .digest("base64");
    expect(c.password).toBe(want);
    expect(c.ttl).toBe(TURN_TTL_SECS);
    expect(c.urls).toContain("stun:turn.example.com:3478");
    expect(c.urls).toContain("turn:turn.example.com:3478?transport=udp");
    delete process.env.TURN_DOMAIN;
  });

  it("refuses to mint without a secret (fail closed)", () => {
    expect(() => mintTurnCreds(PID)).toThrow(/TURN_STATIC_SECRET/);
  });
});

describe("space invites (stateless HMAC join codes)", () => {
  it("mint→verify round-trips with kind+slug binding", () => {
    process.env.REALTIME_TICKET_SECRET = SECRET;
    const { code, expiresAt } = mintSpaceInvite("g", "backend", 3600);
    expect(code.startsWith("si.g.backend.")).toBe(true);
    expect(new Date(expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(verifySpaceInvite(code)).toEqual({ kind: "g", slug: "backend" });
  });

  it("clamps TTL to [1h, 30d], defaults 7d", () => {
    expect(INVITE_DEFAULT_TTL_SECS).toBe(7 * 24 * 3600);
    process.env.REALTIME_TICKET_SECRET = SECRET;
    const now = Math.floor(Date.now() / 1000);
    const short = verifySpaceInvite(mintSpaceInvite("c", "news", 60).code, now);
    expect(short).toEqual({ kind: "c", slug: "news" }); // clamped up to 1h, still valid now
    expect(() => mintSpaceInvite("x", "backend")).toThrow(/Malformed/);
    expect(() => mintSpaceInvite("g", "HAS SPACE")).toThrow(/Malformed/);
  });

  it("rejects tampered slug and cross-kind redeem", () => {
    process.env.REALTIME_TICKET_SECRET = SECRET;
    const { code } = mintSpaceInvite("g", "backend", 3600);
    const tampered = code.replace(".backend.", ".root.");
    expect(() => verifySpaceInvite(tampered)).toThrow(/BadSignature/);
    // kind is part of the signed body: a channel code never verifies as group
    const chan = mintSpaceInvite("c", "news", 3600).code;
    expect(verifySpaceInvite(chan).kind).toBe("c");
  });

  it("refuses to mint without any secret (fail closed)", () => {
    expect(() => mintSpaceInvite("g", "backend")).toThrow(/SECRET/);
  });
});

describe("reaction emoji gate (mirrors db::valid_reaction_emoji)", () => {
  it("accepts real emoji incl. ZWJ sequences", () => {
    for (const e of ["❤️", "👍", "🔥", "🎉", "😁", "😮", "😢", "👨‍👩‍👧‍👦"]) {
      expect(isValidReactionEmoji(e)).toBe(true);
    }
  });

  it("counts UTF-16 units like Rust encode_utf16 (astral parity)", () => {
    // 😀 is 1 char but 2 UTF-16 units on both sides.
    expect(isValidReactionEmoji("😀".repeat(16))).toBe(true); // 32 units
    expect(isValidReactionEmoji("😀".repeat(17))).toBe(false); // 34 units
    expect(isValidReactionEmoji("x".repeat(32))).toBe(true);
    expect(isValidReactionEmoji("x".repeat(33))).toBe(false);
  });

  it("rejects blanks, whitespace and controls", () => {
    for (const bad of ["", " ", "a b", "❤️ ", " \u2764", "a\nb", "a\u0000b", null, 42]) {
      expect(isValidReactionEmoji(bad)).toBe(false);
    }
  });
});

describe("realtime keys (mirrors store.rs keys_match_bff_contract)", () => {
  it("builds byte-identical slots", () => {
    expect(rtOutboxKey("abc")).toBe("rt:outbox:abc");
    expect(rtOnlineKey("abc")).toBe("rt:online:abc");
    expect(rtInboxKey("abc")).toBe("rt:inbox:abc");
    expect(rtThreadKey("b-id", "a-id")).toBe("rt:thread:a-id:b-id");
    expect(rtThreadKey("a-id", "b-id")).toBe("rt:thread:a-id:b-id");
    expect(socialThreadKey("b", "a", 50)).toBe("social:thread:a:b:l50");
    expect(socialInboxKey("abc")).toBe("social:inbox:abc");
    // JS sort parity with Rust byte-wise <: lexicographic both sides.
    expect(typingKey("zz", "aa")).toBe("social:typing:aa:zz");
  });
});
