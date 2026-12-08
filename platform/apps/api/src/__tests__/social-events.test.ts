// Social event honesty gate: interaction history must originate server-side.
// Client beacons are allowlisted to impression/dwell/share only.
import { describe, it, expect } from "vitest";
import {
  isValidEventType,
  isClientEventType,
} from "../services/social-events.service.js";

describe("social event type gates", () => {
  it("accepts the full server-side vocabulary", () => {
    for (const t of [
      "impression", "dwell", "vote", "unvote", "save", "unsave",
      "comment", "comment_vote", "comment_unvote", "follow", "unfollow",
      "share", "dm", "post",
    ]) {
      expect(isValidEventType(t)).toBe(true);
    }
  });

  it("rejects unknown types", () => {
    expect(isValidEventType("hack")).toBe(false);
    expect(isValidEventType("")).toBe(false);
  });

  it("clients may only send impression/dwell/share", () => {
    expect(isClientEventType("impression")).toBe(true);
    expect(isClientEventType("dwell")).toBe(true);
    expect(isClientEventType("share")).toBe(true);
    // Interaction events must come from server-side capture, never beacons.
    for (const t of ["vote", "save", "comment", "follow", "dm", "post"]) {
      expect(isClientEventType(t)).toBe(false);
    }
  });
});
