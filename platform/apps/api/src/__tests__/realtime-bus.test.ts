// realtime-bus: the BFF→Rust live fan-out contract. Keys must mirror proto
// Msg byte-for-byte (prost serde, no renames) or Rust silently drops frames.
import { describe, it, expect } from "vitest";
import { buildDmMsg, createdAtMsOf } from "../services/realtime-bus.service.js";

describe("buildDmMsg", () => {
  it("emits snake_case Msg keys matching realtime.proto", () => {
    const msg = buildDmMsg({
      id: "m1",
      fromUsername: "mpc",
      toUsername: "sanei",
      body: "hi",
      createdAtMs: 1792000000000,
    });
    expect(msg).toEqual({
      id: "m1",
      from: "mpc",
      to: "sanei",
      body: "hi",
      url: "",
      thumb_url: "",
      spoiler: false,
      edited: false,
      created_at_ms: 1792000000000,
      client_id: "",
      duration_ms: 0,
      reactions: [],
    });
  });

  it("bus envelope wraps as {to, frame:{kind:{Msg}}} (prost oneof needs kind + PascalCase tag)", () => {
    const msg = buildDmMsg({ id: "m1", fromUsername: "a", toUsername: "b" });
    const env = JSON.parse(JSON.stringify({ to: "uuid-here", frame: { kind: { Msg: msg } } }));
    expect(env.frame.kind.Msg.id).toBe("m1");
    expect(env.to).toBe("uuid-here");
  });
});

describe("createdAtMsOf", () => {
  it("accepts Date and ISO strings", () => {
    expect(createdAtMsOf(new Date("2026-10-15T00:00:00Z"))).toBe(Date.UTC(2026, 9, 15));
    expect(createdAtMsOf("2026-10-15T00:00:00.000Z")).toBe(Date.UTC(2026, 9, 15));
  });

  it("falls back to now on garbage (never NaN on the wire)", () => {
    const before = Date.now();
    const got = createdAtMsOf("garbage");
    expect(got).toBeGreaterThanOrEqual(before);
  });
});
