// ── Space permissions (Telegram-parity role/rights engine) ──────────────
// Single source of truth for the permission vocabulary + the resolution
// rules the room/group/channel surfaces enforce.
//
// Admin rights (owner implicit — never grantable):
//   change_info      edit space name/description/avatar/visibility
//   delete_messages  delete ANY member's message (moderation)
//   ban_users        ban/unban members
//   invite_users     mint invite codes / direct-add members
//   pin_messages     pin/unpin room messages
//   add_admins       promote/demote admins (owner + roles with the token)
//   edit_tags        set/remove member tags
//   manage_story     post/delete space stories (channel story gate)
//   manage_welcome   edit the welcome message
//   manage_live      start/stop the live stage
//   anonymous        broadcast anonymously in channels
//
// Member rights (space defaults in userPerms + per-message enforcement):
//   send_text send_photo send_video send_sticker send_gif
//   send_music send_file send_voice embed_link create_poll
//   add_reactions invite_users pin_messages change_info
//
// Implementation notes:
// - Pure functions only — zero DB here. Routes pass small plain objects
//   (member row + role row + space row), so this unit is trivially
//   testable without a Postgres connection.
// - Storage basis: social_group_members/social_channel_members carry
//   role ("owner"|"admin"|"member"/"subscriber") + roleSlug (custom role
//   → social_space_roles.permissions); spaces carry userPerms overrides.

export const ADMIN_PERMS = [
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
];

export const MEMBER_PERMS = [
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
  "invite_users",
  "pin_messages",
  "change_info",
];

/** Telegram channel parity: subscribers get reactions/invites by default;
 * groups give members everything. */
export const DEFAULT_MEMBER_PERMS = {
  groups: Object.fromEntries(
    MEMBER_PERMS.map((p) => [p, p !== "pin_messages" && p !== "change_info"]),
  ),
  channels: {
    add_reactions: true,
    invite_users: true,
  },
};

/** What a plain "admin" gets when no custom role is attached. */
export const DEFAULT_ADMIN_PERMS = Object.fromEntries(
  ADMIN_PERMS.map((p) => [p, true]),
);

/** Room media kinds → the member permission that gates them. Also the
 * SSOT for POST /messages/room/:room kind validation + kind→mime cap. */
export const MEDIA_KIND_PERMS = {
  photo: { perm: "send_photo", mimes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"], maxBytes: 8 * 1024 * 1024 },
  video: { perm: "send_video", mimes: ["video/mp4", "video/webm", "video/quicktime"], maxBytes: 64 * 1024 * 1024 },
  sticker: { perm: "send_sticker", mimes: ["image/webp", "image/png", "image/gif"], maxBytes: 2 * 1024 * 1024, durationless: true },
  gif: { perm: "send_gif", mimes: ["image/gif"], maxBytes: 16 * 1024 * 1024, durationless: true },
  music: { perm: "send_music", mimes: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/ogg", "audio/wav", "audio/aac"], maxBytes: 30 * 1024 * 1024 },
  file: { perm: "send_file", mimes: ["application/pdf", "application/zip", "application/octet-stream", "text/plain"], maxBytes: 64 * 1024 * 1024 },
  voice: { perm: "send_voice", mimes: ["audio/ogg", "audio/mp4", "audio/aac", "audio/mpeg", "audio/mp3"], maxBytes: 8 * 1024 * 1024 },
  link: { perm: "embed_link" },
};

const FALSY_STRINGS = new Set(["false", "0", "no", "off"]);

/** Boolean-ish JSONB values: false/0/"false" = off; true/1/"true" = on. */
function boolish(value) {
  if (value === false || value === 0) return false;
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    if (FALSY_STRINGS.has(value.toLowerCase())) return false;
    return true;
  }
  return null;
}

/** Positive set semantics: a permission map explicitly lists granted
 * tokens (role rows) BUT membership maps are sparse-override style
 * (userPerms: missing token = its kind default). Resolve with the kind
 * defaults as the base, then apply the override map. */
const BLOCKED_USER_OVERRIDE_PERMS = new Set(["pin_messages", "change_info"]);

function mergeUserPerms(spaceKind, userPerms) {
  const base = { ...(DEFAULT_MEMBER_PERMS[spaceKind] ?? DEFAULT_MEMBER_PERMS.groups) };
  if (!userPerms || typeof userPerms !== "object") return base;
  for (const [token, rawValue] of Object.entries(userPerms)) {
    if (!MEMBER_PERMS.includes(token) || BLOCKED_USER_OVERRIDE_PERMS.has(token)) continue;
    const value = boolish(rawValue);
    if (value === null) continue;
    base[token] = value;
  }
  return base;
}

/** Expand a role row (or default admin set) into an admin-perm map. */
function rolePermissions(roleRow) {
  const out = Object.fromEntries(ADMIN_PERMS.map((p) => [p, false]));
  const list = Array.isArray(roleRow?.permissions) ? roleRow.permissions : [];
  for (const token of list) {
    if (out[token] === false) out[token] = true;
  }
  return out;
}

/**
 * Effective rights for one space member.
 * @param {object} ctx { spaceKind: "groups"|"channels", memberRow, roleRow }
 * @returns {{ isMember: boolean, isAdmin: boolean, isOwner: boolean, adminPerms: object, memberPerms: object, can: (p: string) => boolean }}
 */
export function resolveMemberRights(ctx) {
  const { spaceKind, memberRow, roleRow } = ctx ?? {};
  const role = memberRow?.role ?? null;
  if (!role) {
    return { isMember: false, isAdmin: false, isOwner: false, adminPerms: {}, memberPerms: {}, can: () => false };
  }
  const memberPerms = mergeUserPerms(spaceKind, ctx?.spaceUserPerms);
  if (role === "owner") {
    const perms = { ...rolePermissions({ permissions: ADMIN_PERMS }) };
    return {
      isMember: true,
      isAdmin: true,
      isOwner: true,
      adminPerms: perms,
      memberPerms: { ...memberPerms, ...Object.fromEntries(MEMBER_PERMS.map((p) => [p, true])) },
      can: (p) => perms[p] === true || memberPerms[p] === true,
    };
  }
  if (role === "admin") {
    const perms =
      roleRow && Array.isArray(roleRow.permissions)
        ? rolePermissions(roleRow)
        : { ...DEFAULT_ADMIN_PERMS };
    for (const [token, value] of Object.entries(memberPerms)) {
      if (perms[token] !== true) perms[token] = value;
    }
    // Members side: admins can post every kind. The channel default member
    // map is sparse (reactions + invites only), so merging it alone would
    // deny send_photo and friends to the very people allowed to broadcast
    // there (see postingDeniedFor in social.routes.js). Never force the
    // admin-only member tokens pin_messages/change_info here: default admins
    // have them via adminPerms, and custom roles keep them only when granted.
    const POSTING_MEMBER_PERMS = MEMBER_PERMS.filter(
      (p) => p !== "pin_messages" && p !== "change_info",
    );
    const dm = {
      ...memberPerms,
      ...Object.fromEntries(POSTING_MEMBER_PERMS.map((p) => [p, true])),
    };
    return {
      isMember: true,
      isAdmin: true,
      isOwner: false,
      adminPerms: perms,
      memberPerms: dm,
      can: (p) => perms[p] === true || dm[p] === true,
    };
  }
  return {
    isMember: true,
    isAdmin: false,
    isOwner: false,
    adminPerms: {},
    memberPerms,
    can: (p) => memberPerms[p] === true,
  };
}

/** Pure slow-mode helper: seconds until the member may send again. */
export function slowModeRemaining(lastAtIso, slowModeSeconds, now = Date.now()) {
  if (!slowModeSeconds || slowModeSeconds <= 0) return 0;
  if (!lastAtIso) return 0;
  const t = typeof lastAtIso === "number" ? lastAtIso : Date.parse(lastAtIso);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.ceil((t + slowModeSeconds * 1000 - now) / 1000));
}

/** Token list normalizer for role writes (dedupe + vocabulary check). */
export function normalizePermissionList(input) {
  const list = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(",")
      : [];
  const seen = new Set();
  for (const raw of list) {
    const token = String(raw ?? "").trim();
    if (ADMIN_PERMS.includes(token) || MEMBER_PERMS.includes(token)) seen.add(token);
  }
  return [...seen];
}
