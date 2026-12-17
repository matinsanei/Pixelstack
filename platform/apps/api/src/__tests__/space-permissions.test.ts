/**
 * Tests for services/space-permissions.service.js
 *
 * Pure-function tests: no DB / Redis / network. These run fast and cover
 * the permission resolution engine, slow-mode helper, and token normaliser.
 */
import { describe, it, expect } from "vitest";
import {
  ADMIN_PERMS,
  MEMBER_PERMS,
  resolveMemberRights,
  slowModeRemaining,
  normalizePermissionList,
  DEFAULT_MEMBER_PERMS,
} from "../services/space-permissions.service.js";
import {
  validateVideoFile,
  sniffVideoMime,
  MAX_VIDEO_BYTES,
} from "../services/social-media.service.js";

// ─────────────────────────────────────────────────────────────
// ADMIN_PERMS / MEMBER_PERMS vocabulary contracts
// ─────────────────────────────────────────────────────────────
describe("permission vocabulary", () => {
  it("ADMIN_PERMS contains the required admin tokens", () => {
    for (const token of [
      "change_info",
      "delete_messages",
      "ban_users",
      "invite_users",
      "pin_messages",
      "add_admins",
      "edit_tags",
      "manage_story",
      "manage_welcome",
      "manage_live",
      "anonymous",
    ]) {
      expect(ADMIN_PERMS).toContain(token);
    }
  });

  it("MEMBER_PERMS contains the required member tokens", () => {
    for (const token of [
      "send_text",
      "send_photo",
      "send_video",
      "send_sticker",
      "send_gif",
      "send_music",
      "send_file",
      "send_voice",
      "embed_link",
      "create_poll",
      "add_reactions",
    ]) {
      expect(MEMBER_PERMS).toContain(token);
    }
  });

  it("admin and member permission sets are disjoint for core tokens", () => {
    // manage_story / manage_live are admin-only
    expect(MEMBER_PERMS).not.toContain("manage_story");
    expect(MEMBER_PERMS).not.toContain("ban_users");
    expect(MEMBER_PERMS).not.toContain("delete_messages");
  });
});

// ─────────────────────────────────────────────────────────────
// resolveMemberRights — null / non-member
// ─────────────────────────────────────────────────────────────
describe("resolveMemberRights — no member", () => {
  it("returns isMember=false for null memberRow", () => {
    const r = resolveMemberRights({ memberRow: null });
    expect(r.isMember).toBe(false);
    expect(r.isAdmin).toBe(false);
    expect(r.isOwner).toBe(false);
  });

  it("can() always returns false for non-member", () => {
    const r = resolveMemberRights({ memberRow: null });
    expect(r.can("send_text")).toBe(false);
    expect(r.can("delete_messages")).toBe(false);
    expect(r.can("manage_story")).toBe(false);
  });

  it("handles undefined ctx gracefully", () => {
    const r = resolveMemberRights(undefined as any);
    expect(r.isMember).toBe(false);
    expect(r.can("send_text")).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────
// resolveMemberRights — owner
// ─────────────────────────────────────────────────────────────
describe("resolveMemberRights — owner", () => {
  const ownerRow = { role: "owner", roleSlug: null, tag: null };

  it("owner has all admin permissions", () => {
    const r = resolveMemberRights({ spaceKind: "groups", memberRow: ownerRow, spaceUserPerms: null, roleRow: null });
    expect(r.isOwner).toBe(true);
    expect(r.isAdmin).toBe(true);
    expect(r.isMember).toBe(true);
    for (const perm of ADMIN_PERMS) {
      expect(r.can(perm)).toBe(true);
    }
  });

  it("owner has all member send permissions", () => {
    const r = resolveMemberRights({ spaceKind: "groups", memberRow: ownerRow, spaceUserPerms: null, roleRow: null });
    for (const perm of MEMBER_PERMS) {
      expect(r.can(perm)).toBe(true);
    }
  });

  it("owner can manage_story and manage_live", () => {
    const r = resolveMemberRights({ spaceKind: "channels", memberRow: ownerRow, spaceUserPerms: null, roleRow: null });
    expect(r.can("manage_story")).toBe(true);
    expect(r.can("manage_live")).toBe(true);
    expect(r.can("anonymous")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────
// resolveMemberRights — plain admin (no custom role)
// ─────────────────────────────────────────────────────────────
describe("resolveMemberRights — plain admin", () => {
  const adminRow = { role: "admin", roleSlug: null, tag: null };

  it("default admin has all admin perms", () => {
    const r = resolveMemberRights({ spaceKind: "groups", memberRow: adminRow, spaceUserPerms: null, roleRow: null });
    expect(r.isAdmin).toBe(true);
    expect(r.isOwner).toBe(false);
    for (const perm of ADMIN_PERMS) {
      expect(r.can(perm)).toBe(true);
    }
  });

  it("admin can always send text even if space disables it", () => {
    const r = resolveMemberRights({
      spaceKind: "groups",
      memberRow: adminRow,
      spaceUserPerms: { send_text: false },
      roleRow: null,
    });
    expect(r.can("send_text")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────
// resolveMemberRights — custom role admin
// ─────────────────────────────────────────────────────────────
describe("resolveMemberRights — custom role admin", () => {
  const adminRow = { role: "admin", roleSlug: "mod-role-id", tag: null };

  it("custom role with limited perms: only listed perms active", () => {
    const roleRow = { id: "mod-role-id", name: "Moderator", permissions: ["delete_messages", "ban_users"] };
    const r = resolveMemberRights({ spaceKind: "groups", memberRow: adminRow, spaceUserPerms: null, roleRow });
    expect(r.can("delete_messages")).toBe(true);
    expect(r.can("ban_users")).toBe(true);
    expect(r.can("add_admins")).toBe(false);   // not in role
    expect(r.can("manage_live")).toBe(false);  // not in role
  });

  it("channel admin can post every media kind", () => {
    // Channels default their member map to reactions + invites only, but
    // admins/owner are the ones allowed to broadcast there, so media must
    // resolve to true for them.
    const r = resolveMemberRights({ spaceKind: "channels", memberRow: adminRow, spaceUserPerms: null, roleRow: null });
    for (const kind of ["send_text", "send_photo", "send_video", "send_file", "send_voice", "embed_link"]) {
      expect(r.can(kind)).toBe(true);
    }
  });

  it("custom role with manage_story grants story upload", () => {
    const roleRow = { id: "editor", name: "Editor", permissions: ["manage_story", "change_info"] };
    const r = resolveMemberRights({ spaceKind: "channels", memberRow: adminRow, spaceUserPerms: null, roleRow });
    expect(r.can("manage_story")).toBe(true);
    expect(r.can("change_info")).toBe(true);
    expect(r.can("ban_users")).toBe(false);
  });

  it("custom role with empty permissions has no pure-admin power", () => {
    const roleRow = { id: "empty", name: "Ghost", permissions: [] };
    const r = resolveMemberRights({ spaceKind: "groups", memberRow: adminRow, spaceUserPerms: null, roleRow });
    // Tokens that live ONLY in ADMIN_PERMS (not in MEMBER_PERMS) must be false.
    const adminOnlyTokens = ADMIN_PERMS.filter((p) => !MEMBER_PERMS.includes(p));
    for (const perm of adminOnlyTokens) {
      expect(r.can(perm)).toBe(false);
    }
    // Tokens shared with MEMBER_PERMS (invite_users, pin_messages, change_info)
    // may be true because memberPerms leaks into the perms map — this is correct
    // behaviour: the space's member defaults still apply.
  });
});

// ─────────────────────────────────────────────────────────────
// resolveMemberRights — plain member (groups vs channels)
// ─────────────────────────────────────────────────────────────
describe("resolveMemberRights — plain member", () => {
  const memberRow = { role: "member", roleSlug: null, tag: null };
  const subscriberRow = { role: "subscriber", roleSlug: null, tag: null };

  it("group member has all send permissions by default", () => {
    const r = resolveMemberRights({ spaceKind: "groups", memberRow, spaceUserPerms: null, roleRow: null });
    expect(r.isMember).toBe(true);
    expect(r.isAdmin).toBe(false);
    expect(r.can("send_text")).toBe(true);
    expect(r.can("send_video")).toBe(true);
    expect(r.can("send_photo")).toBe(true);
  });

  it("group member cannot perform admin actions", () => {
    const r = resolveMemberRights({ spaceKind: "groups", memberRow, spaceUserPerms: null, roleRow: null });
    expect(r.can("delete_messages")).toBe(false);
    expect(r.can("ban_users")).toBe(false);
    expect(r.can("manage_story")).toBe(false);
    expect(r.can("add_admins")).toBe(false);
  });

  it("channel subscriber gets only reactions and invite by default", () => {
    const r = resolveMemberRights({ spaceKind: "channels", memberRow: subscriberRow, spaceUserPerms: null, roleRow: null });
    expect(r.can("add_reactions")).toBe(true);
    expect(r.can("invite_users")).toBe(true);
    expect(r.can("send_text")).toBe(false);
    expect(r.can("send_photo")).toBe(false);
  });

  it("space userPerms can restrict group member send_video", () => {
    const r = resolveMemberRights({
      spaceKind: "groups",
      memberRow,
      spaceUserPerms: { send_video: false },
      roleRow: null,
    });
    expect(r.can("send_video")).toBe(false);
    expect(r.can("send_text")).toBe(true); // unchanged
  });

  it("space userPerms can grant channel subscriber send_text", () => {
    const r = resolveMemberRights({
      spaceKind: "channels",
      memberRow: subscriberRow,
      spaceUserPerms: { send_text: true },
      roleRow: null,
    });
    expect(r.can("send_text")).toBe(true);
  });

  it("userPerms with falsy-string 'false' disables perm", () => {
    const r = resolveMemberRights({
      spaceKind: "groups",
      memberRow,
      spaceUserPerms: { send_sticker: "false" },
      roleRow: null,
    });
    expect(r.can("send_sticker")).toBe(false);
  });

  it("userPerms with truthy-string '1' enables perm", () => {
    const r = resolveMemberRights({
      spaceKind: "channels",
      memberRow: subscriberRow,
      spaceUserPerms: { send_photo: "1" },
      roleRow: null,
    });
    expect(r.can("send_photo")).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────
// slowModeRemaining
// ─────────────────────────────────────────────────────────────
describe("slowModeRemaining", () => {
  it("returns 0 when slowModeSeconds is 0 or falsy", () => {
    expect(slowModeRemaining("2024-01-01T00:00:00Z", 0)).toBe(0);
    expect(slowModeRemaining("2024-01-01T00:00:00Z", null as any)).toBe(0);
    expect(slowModeRemaining("2024-01-01T00:00:00Z", undefined as any)).toBe(0);
  });

  it("returns 0 when lastAt is null/missing", () => {
    expect(slowModeRemaining(null as any, 30)).toBe(0);
    expect(slowModeRemaining("", 30)).toBe(0);
  });

  it("returns 0 when enough time has passed", () => {
    const past = new Date(Date.now() - 60_000).toISOString(); // 60s ago
    expect(slowModeRemaining(past, 30)).toBe(0); // 30s slow mode, 60s elapsed
  });

  it("returns positive seconds remaining when in slow-mode window", () => {
    const now = Date.now();
    const fiveSecondsAgo = new Date(now - 5_000).toISOString();
    const remaining = slowModeRemaining(fiveSecondsAgo, 30, now);
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(25);
  });

  it("accepts numeric timestamp as lastAt", () => {
    const now = Date.now();
    const remaining = slowModeRemaining(now - 1_000, 30, now); // 1s ago, 30s mode
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(29);
  });

  it("returns 0 for invalid date strings", () => {
    expect(slowModeRemaining("not-a-date", 30)).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────
// normalizePermissionList
// ─────────────────────────────────────────────────────────────
describe("normalizePermissionList", () => {
  it("accepts valid admin tokens", () => {
    const out = normalizePermissionList(["delete_messages", "ban_users", "manage_story"]);
    expect(out).toContain("delete_messages");
    expect(out).toContain("ban_users");
    expect(out).toContain("manage_story");
  });

  it("accepts valid member tokens (cross-role permissions)", () => {
    const out = normalizePermissionList(["send_text", "send_photo", "embed_link"]);
    expect(out).toContain("send_text");
    expect(out).toContain("embed_link");
  });

  it("strips unknown/invented tokens", () => {
    const out = normalizePermissionList(["delete_messages", "superpower", "hack_world"]);
    expect(out).toContain("delete_messages");
    expect(out).not.toContain("superpower");
    expect(out).not.toContain("hack_world");
  });

  it("deduplicates repeated tokens", () => {
    const out = normalizePermissionList(["ban_users", "ban_users", "ban_users"]);
    expect(out.filter((t) => t === "ban_users").length).toBe(1);
  });

  it("accepts comma-separated string input", () => {
    const out = normalizePermissionList("delete_messages,ban_users" as any);
    expect(out).toContain("delete_messages");
    expect(out).toContain("ban_users");
  });

  it("returns empty array for empty input", () => {
    expect(normalizePermissionList([])).toEqual([]);
    expect(normalizePermissionList(null as any)).toEqual([]);
    expect(normalizePermissionList(undefined as any)).toEqual([]);
  });
});

// ─────────────────────────────────────────────────────────────
// validateVideoFile
// ─────────────────────────────────────────────────────────────
describe("validateVideoFile", () => {
  it("accepts valid video mimes under the cap", () => {
    expect(validateVideoFile("video/mp4", 1024)).toBeNull();
    expect(validateVideoFile("video/webm", 1024)).toBeNull();
    expect(validateVideoFile("video/quicktime", 1024)).toBeNull();
  });

  it("rejects non-video mime types", () => {
    expect(validateVideoFile("image/jpeg", 1024)).not.toBeNull();
    expect(validateVideoFile("audio/mp4", 1024)).not.toBeNull();
    expect(validateVideoFile("application/octet-stream", 1024)).not.toBeNull();
  });

  it("rejects files over 64MB", () => {
    expect(validateVideoFile("video/mp4", MAX_VIDEO_BYTES)).toBeNull();
    expect(validateVideoFile("video/mp4", MAX_VIDEO_BYTES + 1)).toMatch(/64MB/);
  });

  it("rejects empty files (0 bytes)", () => {
    expect(validateVideoFile("video/mp4", 0)).not.toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────
// sniffVideoMime (magic bytes)
// ─────────────────────────────────────────────────────────────
describe("sniffVideoMime", () => {
  it("returns null for small/empty buffers", () => {
    expect(sniffVideoMime(Buffer.alloc(0))).toBeNull();
    expect(sniffVideoMime(Buffer.alloc(4))).toBeNull();
  });

  it("detects MP4 via ftyp box magic bytes", () => {
    // ISO-BMFF ftyp box: bytes 4-7 = 'f','t','y','p'
    const buf = Buffer.alloc(16);
    buf[4] = 0x66; buf[5] = 0x74; buf[6] = 0x79; buf[7] = 0x70;
    expect(sniffVideoMime(buf)).toBe("video/mp4");
  });

  it("detects WebM via EBML header magic bytes", () => {
    const buf = Buffer.alloc(16);
    buf[0] = 0x1a; buf[1] = 0x45; buf[2] = 0xdf; buf[3] = 0xa3;
    expect(sniffVideoMime(buf)).toBe("video/webm");
  });

  it("returns null for unrecognised magic bytes (e.g. JPEG)", () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    expect(sniffVideoMime(jpegBuf)).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────
// DEFAULT_MEMBER_PERMS shape (regression guard)
// ─────────────────────────────────────────────────────────────
describe("DEFAULT_MEMBER_PERMS regression", () => {
  it("groups default grants send_text, send_video, send_photo", () => {
    expect(DEFAULT_MEMBER_PERMS.groups.send_text).toBe(true);
    expect(DEFAULT_MEMBER_PERMS.groups.send_video).toBe(true);
    expect(DEFAULT_MEMBER_PERMS.groups.send_photo).toBe(true);
  });

  it("groups default denies change_info and pin_messages (Issue #276)", () => {
    expect(DEFAULT_MEMBER_PERMS.groups.change_info).toBe(false);
    expect(DEFAULT_MEMBER_PERMS.groups.pin_messages).toBe(false);
  });

  it("ignores ADMIN_PERMS injected into spaceUserPerms for plain members (Issue #276)", () => {
    const r = resolveMemberRights({
      spaceKind: "groups",
      memberRow: { role: "member", roleSlug: null, tag: null },
      spaceUserPerms: { add_admins: true, ban_users: true, delete_messages: true, pin_messages: true, change_info: true },
      roleRow: null,
    });
    expect(r.can("add_admins")).toBe(false);
    expect(r.can("ban_users")).toBe(false);
    expect(r.can("delete_messages")).toBe(false);
    expect(r.can("pin_messages")).toBe(false);
    expect(r.can("change_info")).toBe(false);
  });

  it("channels default is minimal (reactions + invite only)", () => {
    expect(DEFAULT_MEMBER_PERMS.channels.add_reactions).toBe(true);
    expect(DEFAULT_MEMBER_PERMS.channels.invite_users).toBe(true);
    expect((DEFAULT_MEMBER_PERMS.channels as any).send_text).toBeFalsy();
    expect((DEFAULT_MEMBER_PERMS.channels as any).send_photo).toBeFalsy();
  });
});

// ─────────────────────────────────────────────────────────────
// Edge: role rows with unknown token strings are silently ignored
// ─────────────────────────────────────────────────────────────
describe("normalizePermissionList edge cases", () => {
  it("ignores numeric/null entries in array", () => {
    const out = normalizePermissionList(["ban_users", null, 42, "", "  "] as any);
    expect(out).toContain("ban_users");
    expect(out.length).toBe(1);
  });

  it("all ADMIN_PERMS round-trip through normalizer", () => {
    const out = normalizePermissionList([...ADMIN_PERMS]);
    for (const p of ADMIN_PERMS) expect(out).toContain(p);
    expect(out.length).toBe(ADMIN_PERMS.length);
  });

  it("all MEMBER_PERMS round-trip through normalizer", () => {
    const out = normalizePermissionList([...MEMBER_PERMS]);
    for (const p of MEMBER_PERMS) expect(out).toContain(p);
    expect(out.length).toBe(MEMBER_PERMS.length);
  });
});
