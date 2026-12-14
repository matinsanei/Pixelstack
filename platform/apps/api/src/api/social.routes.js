/**
 * Social graph API — /api/hub/social
 *
 * Reads  → gRPC → social-rust (hot path, horizontal scale, zero locks).
 * Writes → Drizzle on the SAME Postgres social-rust reads (freshness is
 *          instant; the denormalized counters are updated atomically in
 *          one transaction per mutation).
 *
 * Auth: writes require ANY valid session (web, hub, shop) + claimed
 * username. Social identity is platform-wide (userId → platformProfiles),
 * never shop-scoped — a web login posts as the web account, no hub hop.
 * Reads are public but accept an optional authenticated viewer for
 * has_voted/is_following — the username comes from the session, never from
 * the query string (a spoofed viewer only ever sees someone else's vote
 * highlights, but we don't ship the footgun).
 */
import express from "express";
import multer from "multer";
import crypto from "node:crypto";
import fsSync from "node:fs";
import { and, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { verifyTokenWithCache } from "../services/jwt-verification-cache.service.js";
import { isTokenRevoked } from "../services/secure-token-revocation.service.js";
import { UnauthorizedError } from "../utils/ApiError.js";
import { calcAge, ensurePlatformProfile } from "../services/platform-profile.service.js";
import { RateLimiter } from "../middleware/rate-limiter.middleware.js";
import { RequestContextStore } from "../core/request-context.js";
import { db } from "../config/drizzle.js";
import {
  mediaAssets,
  platformProfiles,
  socialChannelMembers,
  socialChannels,
  socialComments,
  socialCommentVotes,
  socialFollows,
  socialGroupMembers,
  socialGroups,
  socialMessageReactions,
  socialMessageSaves,
  socialGroupRooms,
  socialMessages,
  socialMutes,
  socialBlocks,
  socialPins,
  socialPostMedia,
  socialPosts,
  socialRoomMessages,
  socialRoomPins,
  socialRoomReactions,
  socialSaves,
  socialSpaceBans,
  socialSpaceRoles,
  socialStories,
  socialStoryViews,
  socialVotes,
  users,
  userShops,
} from "../db/schema.js";
import {
  buildDmMsg,
  buildRoomMsg,
  createdAtMsOf,
  fanRoomFrame,
  publishDmToRecipient,
  pushDmUnlessOnline,
} from "../services/realtime-bus.service.js";
import { mintTurnCreds } from "../services/turn-creds.service.js";
import {
  mintSpaceInvite,
  verifySpaceInvite,
} from "../services/space-invites.service.js";
import { isValidReactionEmoji } from "../services/reaction-emoji.js";
import { mintRealtimeTicket } from "../services/realtime-ticket.service.js";
import { logger } from "../utils/logger.js";
import { redisClient } from "../services/cache.service.js";
import {
  RT_INBOX_TTL_S,
  RT_THREAD_TTL_S,
  invalidateRoomCaches,
  invalidateThreadCaches,
  socialInboxKey,
  socialRoomKey,
  socialThreadKey,
  typingKey as rtTypingKey,
} from "../services/realtime-keys.service.js";
import { trackSocialEvent, isClientEventType } from "../services/social-events.service.js";
import { pushToProfile, vapidPublicKey } from "../services/push.service.js";
import {
  ADMIN_PERMS,
  MEDIA_KIND_PERMS,
  MEMBER_PERMS,
  slowModeRemaining,
  resolveMemberRights,
  normalizePermissionList,
} from "../services/space-permissions.service.js";
import {
  AVATAR_MAX_BYTES,
  COVER_MAX_BYTES,
  MAX_FILES,
  MAX_VIDEO_BYTES,
  attachStagedMedia,
  attachStagedStoryMedia,
  storeAvatarUpload,
  storeCoverUpload,
  storeMessageAudio,
  storeMessageFile,
  storeMessagePhoto,
  storeSocialUpload,
  storeSocialVideo,
  validateVideoFile,
} from "../services/social-media.service.js";
import { deleteAsset } from "../services/media-store.service.js";
import { cacheService } from "../services/cache.service.js";
import { presignMediaPair, presignMediaUrl } from "../services/media-presign.service.js";
import { purgeMediaUrls } from "../services/social-media-purge.service.js";
import * as grpc from "../services/social-grpc.service.js";
import { safely } from "../utils/safely.js";

const router = express.Router();

const HUB_SCOPE = "hub";

// Re-scope every request to the hub tenant (same as hub-account.routes).
router.use((req, _res, next) => {
  const current = RequestContextStore.get();
  if (current.shopId === HUB_SCOPE) return next();
  RequestContextStore.run({ ...current, shopId: HUB_SCOPE }, () => next());
});

// ── helpers ─────────────────────────────────────────────────────────────

function extractSocialToken(req) {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) return h.split(" ")[1] ?? "";
  return req.cookies?.accessToken || "";
}

async function verifySocialSession(req) {
  const token = extractSocialToken(req);
  if (!token) return null;
  const secrets = {
    access: process.env.JWT_ACCESS_SECRET,
    refresh: process.env.JWT_REFRESH_SECRET,
  };
  if (!secrets.access || !secrets.refresh) {
    throw new Error("Server configuration error: JWT secrets missing.");
  }
  const payload = verifyTokenWithCache(token, false, secrets);
  if (payload?.jti && (await isTokenRevoked(payload.jti))) return "revoked";
  return payload;
}

// Required auth for writes: ANY valid session (web, hub, shop). Same
// signature/expiry/revocation checks as authMiddleware, but WITHOUT the
// shop-binding check — social identity is the platform profile, not the
// tenant that minted the token.
async function socialAuth(req, _res, next) {
  try {
    const payload = await verifySocialSession(req);
    if (!payload) {
      return next(new UnauthorizedError("Authentication token is required."));
    }
    if (payload === "revoked") {
      return next(new UnauthorizedError("Session has been revoked. Please sign in again."));
    }
    req.user = payload;
    req.userId = payload.userId;
    return next();
  } catch (error) {
    if (error instanceof Error && /token has expired/i.test(error.message)) {
      return next(new UnauthorizedError("Token has expired"));
    }
    return next(error);
  }
}

// Optional auth for reads: populate req.user when a valid session is
// presented so has_voted/is_following personalize; otherwise continue
// anonymous. Never 401s.
async function socialAuthOptional(req, _res, next) {
  try {
    const payload = await verifySocialSession(req);
    if (payload && payload !== "revoked") {
      req.user = payload;
      req.userId = payload.userId;
    }
  } catch {
    /* anonymous */
  }
  return next();
}

/** Viewer username from the authenticated session (never query string). */
async function viewerUsernameOf(req) {
  if (!req.user?.userId) return null;
  const rows = await db
    .select({ username: platformProfiles.username })
    .from(platformProfiles)
    .where(eq(platformProfiles.userId, req.user.userId))
    .limit(1);
  return rows[0]?.username ?? null;
}

/**
 * Raw `Authorization` header value, forwarded verbatim to social-rust.
 * The gRPC side now verifies the JWT (HS256, shared JWT_ACCESS_SECRET) and
 * keys every personalized/DM read on it — without this header the Rust side
 * treats the call as anonymous and private reads 401.
 */
function reqAuth(req) {
  const a = req.headers?.authorization;
  return typeof a === "string" && a ? a : undefined;
}

/** The caller's platform profile row (id + username). 409 if not claimed. */
async function ownProfileOr409(req, res) {
  const rows = await db
    .select()
    .from(platformProfiles)
    .where(eq(platformProfiles.userId, req.user?.userId))
    .limit(1);
  const profile = rows[0];
  if (!profile) {
    res
      .status(409)
      .json({ success: false, error: "Claim a username before posting." });
    return null;
  }
  return profile;
}

/**
 * Follow-list target: `?username=` views another user's list (public-ish,
 * still requires a session); no param = own list. 404 on unknown handle.
 */
async function targetProfileOrOwn(req, res) {
  const raw =
    typeof req.query.username === "string"
      ? req.query.username.trim().toLowerCase()
      : "";
  if (raw) {
    const rows = await db
      .select()
      .from(platformProfiles)
      .where(eq(platformProfiles.username, raw))
      .limit(1);
    const row = rows[0];
    if (!row) {
      res.status(404).json({ success: false, error: "No such user." });
      return null;
    }
    return row;
  }
  return ownProfileOr409(req, res);
}

/** Optional auth for reads: resolve viewer if signed in, else anonymous. */
async function optionalViewer(req) {
  try {
    return await viewerUsernameOf(req);
  } catch {
    return null;
  }
}

// ── shape mappers (snake_case DB → camelCase API) ───────────────────────

function mapGroup(g) {
  return {
    id: g.id,
    slug: g.slug,
    name: g.name,
    description: g.description || "",
    avatarUrl: g.avatarUrl || "",
    memberCount: g.memberCount,
    visibility: g.visibility || "public",
    createdAt: g.createdAt?.toISOString?.() ?? g.createdAt,
  };
}

function mapChannel(c) {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description || "",
    avatarUrl: c.avatarUrl || "",
    subscriberCount: c.subscriberCount,
    visibility: c.visibility || "public",
    createdAt: c.createdAt?.toISOString?.() ?? c.createdAt,
  };
}

function mapMedia(m) {
  return { id: m.id, url: m.url, thumbUrl: m.thumbUrl || m.url, mime: m.mime || "", spoiler: !!m.spoiler };
}

/**
 * Presigned media pair for message rows. Conversation media lives in the
 * PRIVATE bucket (no anonymous reads) — every outbound mapper sees
 * short-lived signed URLs. Public-bucket URLs pass through unchanged.
 */
async function signedMedia(r) {
  const { url, thumbUrl } = await presignMediaPair(r.url || "", r.thumbUrl || "");
  return { url, thumbUrl: thumbUrl || url };
}

// ── space roles ───────────────────────────────────────────────────────
// Single source for moderator checks. Returns the caller's role string or
// null (not a member). Groups: owner/admin/member. Channels:
// owner/admin/subscriber (role column added in 0053, legacy rows backfilled).
async function groupRoleOf(profileId, groupId) {
  const rows = await db
    .select({ role: socialGroupMembers.role })
    .from(socialGroupMembers)
    .where(
      and(
        eq(socialGroupMembers.groupId, groupId),
        eq(socialGroupMembers.profileId, profileId),
      ),
    )
    .limit(1);
  return rows[0]?.role ?? null;
}

async function channelRoleOf(profileId, channelId) {
  const rows = await db
    .select({ role: socialChannelMembers.role })
    .from(socialChannelMembers)
    .where(
      and(
        eq(socialChannelMembers.channelId, channelId),
        eq(socialChannelMembers.profileId, profileId),
      ),
    )
    .limit(1);
  return rows[0]?.role ?? null;
}

const canManageSpace = (role) => role === "owner" || role === "admin";

// ── permission helpers (roles + rights + bans) ────────────────────────
// resolveSpaceRights: memberRow (role/roleSlug/tag) + the space's
// userPerms → the Telegram-parity rights object from the permissions
// service. roleSlug dangles safely (custom role deleted or reassigned →
// the default admin set applies — no FK drama, no 500s).
async function resolveSpaceRights(spaceKind, spaceId, userPerms, memberRow) {
  let roleRow = null;
  if (memberRow.roleSlug) {
    roleRow =
      (
        await db
          .select({ id: socialSpaceRoles.id, name: socialSpaceRoles.name, permissions: socialSpaceRoles.permissions })
          .from(socialSpaceRoles)
          .where(
            and(
              eq(socialSpaceRoles.id, memberRow.roleSlug),
              spaceKind === "groups"
                ? eq(socialSpaceRoles.groupId, spaceId)
                : eq(socialSpaceRoles.channelId, spaceId),
            ),
          )
          .limit(1)
      )[0] ?? null;
  }
  return resolveMemberRights({ spaceKind, memberRow, spaceUserPerms: userPerms, roleRow });
}

/** Active (non-expired) ban row for a member in a space, or null. */
async function activeBanRow(spaceKind, spaceId, profileId) {
  const rows = await db
    .select({ until: socialSpaceBans.until, reason: socialSpaceBans.reason })
    .from(socialSpaceBans)
    .where(
      and(
        spaceKind === "groups"
          ? eq(socialSpaceBans.groupId, spaceId)
          : eq(socialSpaceBans.channelId, spaceId),
        eq(socialSpaceBans.profileId, profileId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (row.until && row.until.getTime() <= Date.now()) return null;
  return row;
}

/** Channel broadcast guard replacing the old hardcoded role check:
 * admins/owner always post; members never (Telegram parity). */
function postingDeniedFor(gate) {
  if (!gate.ok) return gate;
  if (gate.kind === "channel" && (gate.role !== "owner" && gate.role !== "admin")) {
    return { ok: false, status: 403, error: "Broadcast only — channel admins post here." };
  }
  return null;
}

/** Common surface loader for the /:kind/:slug family below. Returns
 * { kind (canonical), space, error } — error pre-shaped for res.status. */
async function loadSpaceKindMeta(rawKind, slug) {
  const kind = rawKind === "groups" ? "groups" : rawKind === "channels" ? "channels" : null;
  if (!kind) return { error: { status: 400, errorKind: true, message: "Unknown space kind." } };
  const rows = await db
    .select(
      kind === "groups"
        ? {
            id: socialGroups.id,
            slug: socialGroups.slug,
            name: socialGroups.name,
            visibility: socialGroups.visibility,
            userPerms: socialGroups.userPerms,
            slowModeSeconds: socialGroups.slowModeSeconds,
            welcomeMessage: socialGroups.welcomeMessage,
            liveActive: socialGroups.liveActive,
            liveTitle: socialGroups.liveTitle,
            liveStartedAt: socialGroups.liveStartedAt,
            liveBy: socialGroups.liveBy,
          }
        : {
            id: socialChannels.id,
            slug: socialChannels.slug,
            name: socialChannels.name,
            visibility: socialChannels.visibility,
            userPerms: socialChannels.userPerms,
            slowModeSeconds: socialChannels.slowModeSeconds,
            welcomeMessage: socialChannels.welcomeMessage,
            liveActive: socialChannels.liveActive,
            liveTitle: socialChannels.liveTitle,
            liveStartedAt: socialChannels.liveStartedAt,
            liveBy: socialChannels.liveBy,
          },
    )
    .from(kind === "groups" ? socialGroups : socialChannels)
    .where(eq((kind === "groups" ? socialGroups : socialChannels).slug, String(slug)))
    .limit(1);
  if (!rows[0]) {
    return {
      kind,
      error: {
        status: 404,
        errorKind: true,
        message: kind === "groups" ? "No such group." : "No such channel.",
      },
    };
  }
  return { kind, space: rows[0] };
}

/** Caller member row (role/roleSlug/tag) + resolved rights for a space. */
async function spaceCallerContext(kind, spaceId, profileOrUserId, userPerms) {
  if (!profileOrUserId) {
    return { memberRow: null, rights: resolveMemberRights({ memberRow: null }) };
  }
  let targetProfileId = profileOrUserId;
  // If caller passed users.id instead of platformProfiles.id, resolve it
  const profRow = await db
    .select({ id: platformProfiles.id })
    .from(platformProfiles)
    .where(or(eq(platformProfiles.id, profileOrUserId), eq(platformProfiles.userId, profileOrUserId)))
    .limit(1);
  if (profRow[0]) {
    targetProfileId = profRow[0].id;
  }
  const memberTable = kind === "groups" ? socialGroupMembers : socialChannelMembers;
  const members = await db
    .select({
      profileId: memberTable.profileId,
      role: memberTable.role,
      roleSlug: memberTable.roleSlug,
      tag: memberTable.tag,
    })
    .from(memberTable)
    .where(
      and(
        kind === "groups"
          ? eq(socialGroupMembers.groupId, spaceId)
          : eq(socialChannelMembers.channelId, spaceId),
        eq(memberTable.profileId, targetProfileId),
      ),
    )
    .limit(1);
  const memberRow = members[0] ?? null;
  return {
    memberRow,
    rights: memberRow
      ? await resolveSpaceRights(kind, spaceId, userPerms, memberRow)
      : resolveMemberRights({ memberRow: null }),
  };
}

/** Resolve the target member's username route param → profile row. */
async function profileByUsername(username) {
  const clean = String(username || "").trim().replace(/^@+/, "").toLowerCase();
  if (!clean) return null;
  const rows = await db
    .select({ id: platformProfiles.id, username: platformProfiles.username })
    .from(platformProfiles)
    .where(eq(platformProfiles.username, clean))
    .limit(1);
  return rows[0] ?? null;
}

function spaceMemberColumn(kind) {
  return kind === "groups"
    ? { table: socialGroupMembers, fk: socialGroupMembers.groupId, counter: socialGroups.memberCount, defaultRole: "member" }
    : { table: socialChannelMembers, fk: socialChannelMembers.channelId, counter: socialChannels.subscriberCount, defaultRole: "subscriber" };
}

// Unpredictable short slugs for PRIVATE spaces. Public spaces keep the
// user-chosen handle; private ones must never be enumerable (slug = the
// shareable thing that join/subscribe and room chats hang off). Alphabet
// avoids 0/O and l/1 lookalikes; 10 chars over 56^10 ≈ 1.5e17 keys — a
// collision retry loop makes the birthday risk irrelevant.
const PRIVATE_SLUG_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
function randomPrivateSlug(length = 10) {
  let out = "";
  for (const b of crypto.randomBytes(length)) out += PRIVATE_SLUG_ALPHABET[b % PRIVATE_SLUG_ALPHABET.length];
  return out;
}

/**
 * Read/write gate for a post inside a space (posts/:id/* write routes and
 * cache hydrations): false when the post lives under a private group/
 * channel the profile cannot see. Mirrors the Rust feed gate so votes,
 * saves and comments can't blind-write against a leaked post id.
 * @param {{groupSlug: string, channelSlug: string} | null} post
 * @param {string | undefined} viewer
 */
async function postSpaceVisible(post, viewer) {
  if (!post) return false;
  const slugs = [];
  if (post.groupSlug) slugs.push(["group", post.groupSlug]);
  if (post.channelSlug) slugs.push(["channel", post.channelSlug]);
  for (const [kind, slug] of slugs) {
    const isGroup = kind === "group";
    const spaceRows = await db
      .select({ id: isGroup ? socialGroups.id : socialChannels.id, visibility: isGroup ? socialGroups.visibility : socialChannels.visibility })
      .from(isGroup ? socialGroups : socialChannels)
      .where(eq((isGroup ? socialGroups : socialChannels).slug, slug))
      .limit(1);
    const space = spaceRows[0];
    if (!space || space.visibility !== "private") continue;
    if (!viewer) return false;
    const profileRows = await db
      .select({ id: platformProfiles.id })
      .from(platformProfiles)
      .where(eq(platformProfiles.username, viewer))
      .limit(1);
    if (!profileRows[0]) return false;
    const membership = isGroup
      ? await groupRoleOf(profileRows[0].id, space.id)
      : await channelRoleOf(profileRows[0].id, space.id);
    if (!membership) return false;
  }
  return true;
}

/**
 * Enrich gRPC-shaped posts with their BFF-side media (one indexed IN query
 * for the whole page — feeds stay single-round-trip-ish). Post media rides
 * the PRIVATE bucket now (no anonymous reads): every url/thumb is
 * presigned on the way out; public-legacy urls pass through untouched.
 */
async function withMedia(posts) {
  const ids = [...new Set((posts || []).map((p) => p?.id).filter(Boolean))];
  if (!ids.length) return posts;
  const rows = await db
    .select({
      id: socialPostMedia.id,
      postId: socialPostMedia.postId,
      url: socialPostMedia.url,
      thumbUrl: socialPostMedia.thumbUrl,
      mime: socialPostMedia.mime,
      spoiler: socialPostMedia.spoiler,
    })
    .from(socialPostMedia)
    .where(inArray(socialPostMedia.postId, ids));
  const byPost = new Map();
  // Presign reads in parallel (all rows first — one page, one cache walk);
  // failures keep the canonical url (MinIO 403 for anonymous, logged loudly).
  const signed = await Promise.all(
    rows.map(async (r) => {
      const url = await presignMediaUrl(r.url);
      const thumbUrl = await presignMediaUrl(r.thumbUrl);
      return { ...r, url, thumbUrl: thumbUrl || url };
    }),
  );
  for (const r of signed) {
    if (!byPost.has(r.postId)) byPost.set(r.postId, []);
    byPost.get(r.postId).push(mapMedia(r));
  }
  return posts.map((p) => ({ ...p, media: byPost.get(p.id) ?? [] }));
}

/**
 * Platform verification badges, everywhere a username is rendered:
 * feed rows, comments, conversation partners. One indexed IN query per
 * page; untouched rows degrade to false (gray icon absent) — a grant/
 * revoke propagates at the natural cache TTL of each surface.
 * `pick` extracts the username key from each row.
 */
async function withVerified(rows, pick, flagField) {
  const handles = [
    ...new Set(
      (rows || [])
        .map((r) => String(pick(r) || "").trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (!handles.length) return rows;
  let verified = new Set();
  try {
    const profRows = await db
      .select({ username: platformProfiles.username, isVerified: platformProfiles.isVerified })
      .from(platformProfiles)
      .where(inArray(platformProfiles.username, handles));
    verified = new Set(profRows.filter((r) => r.isVerified).map((r) => r.username));
  } catch {
    /* advisory: absent badge is benign */
  }
  return rows.map((r) => ({ ...r, [flagField]: verified.has(String(pick(r) || "").trim().toLowerCase()) }));
}


/**
 * Enrich gRPC feed results with pluginStack from Drizzle DB.
 * Called after withMedia so posts already have their media attached.
 */
async function withPluginStack(posts) {
  const ids = [...new Set((posts || []).map((p) => p?.id).filter(Boolean))];
  if (!ids.length) return posts;
  const rows = await db
    .select({ id: socialPosts.id, pluginStack: socialPosts.pluginStack })
    .from(socialPosts)
    .where(inArray(socialPosts.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r.pluginStack]));
  return posts.map((p) => {
    const ps = byId.get(p.id);
    return ps ? { ...p, pluginStack: ps } : p;
  });
}

// Rate limiters (per-user, atomic Lua — see RateLimiter).
const postLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: "You are posting too fast. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:post:${req.user?.userId || req.ip}`,
});
const voteLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many votes. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:vote:${req.user?.userId || req.ip}`,
});
const followLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many follow changes. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:follow:${req.user?.userId || req.ip}`,
});
const saveLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many saves. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:save:${req.user?.userId || req.ip}`,
});
const eventLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: "Too many events. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:events:${req.user?.userId || req.ip}`,
});
const mediaLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many uploads. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:media:${req.user?.userId || req.ip}`,
});
const typingLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  // Per conversation, not per user: the client already throttles to one
  // ping per 4s per thread; 30/min per (user, partner) leaves free headroom
  // for two devices while capping the /typing hot path that used to
  // dominate request logs.
  max: 30,
  // Heartbeat — never 429 (client would retry and double our throttled
  // traffic). Excess pings are absorbed as a silent success.
  silentOk: true,
  keyGenerator: (req) =>
    `ratelimit:hub:social:typing:${req.user?.userId || req.ip}:${
      req.params?.username || "_"
    }`,
});
// DMs get their own bucket: chat is realtime and bursty. 300/min per user
// is effectively unlimited for humans (5 msgs/sec sustained) while still
// stopping runaway loops/scripts from flooding the DB. Feed posts stay on
// the strict postLimiter.
const dmLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  message: "You are messaging too fast. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:social:dm:${req.user?.userId || req.ip}`,
});
// 10/min per user: one ticket per dial; backoff caps legit clients at a
// couple per minute, and the cap stops ticket-minting abuse loops.
const realtimeTicketLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many realtime tickets. Slow down.",
  keyGenerator: (req) =>
    `ratelimit:hub:social:ticket:${req.user?.userId || req.ip}`,
});
// Chat reads are served from ≤15s Redis caches; 60/min caps the fast-poll
// fallback without starving real usage (a 2.5s poll loop is 24/min).
const threadReadLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many thread reads. Slow down.",
  keyGenerator: (req) =>
    `ratelimit:hub:social:read:${req.user?.userId || req.ip}`,
});

// Ephemeral typing presence: SETEX 5s per pair (order-independent key).
// Piggybacks the existing thread poll — no new transport, no sockets.
// Shared with the Rust realtime service (same builder in
// realtime-keys.service.js): WS typing lights up REST polls and vice versa.
const TYPING_TTL_S = 5;
function typingKey(a, b) {
  return rtTypingKey(a, b);
}

// ── reads (gRPC → social-rust) ──────────────────────────────────────────

// Anonymous feed pages are identical for every signed-out visitor (no
// has_voted/is_following personalization), so they are safe to share.
// Short TTL (20s) + stampede lock: absorbs scraper/scroll bursts without
// ever serving visibly stale content. Authenticated pages bypass the cache
// entirely — viewer-private vote highlights must never leak across users.
const ANON_FEED_TTL_S = 20;
function anonFeedKey({ sort, cursor, limit, author, group }) {
  const safe = (v, max) => String(v || "").slice(0, max).replace(/[\s:=]/g, "_");
  return `social:feed:anon:${sort}:l${limit}:a${safe(author, 64)}:g${safe(group, 64)}:c${safe(cursor, 256)}`;
}

// ── EXPLORE SMART SUGGESTION ALGORITHM ──────────────────────────────
// Ultra-lightweight Gravity-Decay + Visual-First + Author-Diversity scoring.
// Sub-millisecond execution directly on PostgreSQL with zero extra RAM overhead.
router.get("/explore", socialAuthOptional, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 36, 72);

    const exploreQuery = sql`
      WITH scored_posts AS (
        SELECT 
          p.id,
          p.author_id,
          prof.username AS "authorUsername",
          prof.display_name AS "authorDisplayName",
          prof.avatar_url AS "authorAvatarUrl",
          p.body,
          p.group_slug AS "groupSlug",
          p.channel_slug AS "channelSlug",
          p.plugin_id AS "pluginId",
          p.vote_count AS "voteCount",
          p.comment_count AS "commentCount",
          p.created_at AS "createdAt",
          (
            (p.vote_count * 2.0 + p.comment_count * 3.0 + 15.0) /
            POWER(GREATEST(EXTRACT(EPOCH FROM (NOW() - p.created_at)) / 3600.0, 0.1) + 2.0, 1.4)
          ) AS gravity_score,
          ROW_NUMBER() OVER(PARTITION BY p.author_id ORDER BY p.created_at DESC) as author_rank
        FROM social_posts p
        JOIN platform_profiles prof ON prof.id = p.author_id
        WHERE EXISTS (
          SELECT 1 FROM social_post_media m WHERE m.post_id = p.id
        )
        AND (p.group_slug IS NULL OR NOT EXISTS (
          SELECT 1 FROM social_groups g WHERE g.slug = p.group_slug AND g.visibility = 'private'
        ))
        AND (p.channel_slug IS NULL OR NOT EXISTS (
          SELECT 1 FROM social_channels c WHERE c.slug = p.channel_slug AND c.visibility = 'private'
        ))
      )
      SELECT 
        id,
        "authorUsername",
        "authorDisplayName",
        "authorAvatarUrl",
        body,
        "groupSlug",
        "channelSlug",
        "pluginId",
        "voteCount",
        "commentCount",
        "createdAt"
      FROM scored_posts
      WHERE author_rank <= 2
      ORDER BY gravity_score DESC
      LIMIT ${limit}
    `;

    const rawRows = await db.execute(exploreQuery);
    let posts = rawRows.rows || [];

    if (posts.length > 0) {
      posts = await withMedia(posts);
      posts = await withPluginStack(posts);
      posts = await withVerified(posts, (p) => p.authorUsername, "authorVerified");
    }

    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    return res.json({ success: true, posts });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/feed?sort=hot|new&cursor=&limit=&author=&group=
router.get("/feed", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const sort = req.query.sort === "hot" ? "hot" : "new";
    const limit = req.query.limit ? Number(req.query.limit) : 20;
    const cursor =
      typeof req.query.cursor === "string" ? req.query.cursor : undefined;
    const author =
      typeof req.query.author === "string" ? req.query.author : undefined;
    const group =
      typeof req.query.group === "string" ? req.query.group : undefined;

    // Fast path: shared anonymous cache (skips gRPC + both DB round-trips).
    if (!viewer) {
      const key = anonFeedKey({ sort, cursor, limit, author, group });
      const cached = await cacheService.getOrSet(
        key,
        async () => {
          const fresh = await grpc.getFeed({
            cursor,
            limit,
            sort,
            authorUsername: author,
            groupSlug: group,
          });
          if (Array.isArray(fresh?.posts)) {
            fresh.posts = await withMedia(fresh.posts);
            fresh.posts = await withPluginStack(fresh.posts);
            fresh.posts = await withVerified(
              fresh.posts,
              (p) => p.authorUsername,
              "authorVerified",
            );
          }
          return fresh;
        },
        ANON_FEED_TTL_S,
      );
      res.set(
        "Cache-Control",
        `public, max-age=15, stale-while-revalidate=30`,
      );
      return res.json({ success: true, ...cached });
    }

    const result = await grpc.getFeed(
      {
        cursor,
        limit,
        sort,
        viewerUsername: viewer ?? undefined,
        authorUsername: author,
        groupSlug: group,
      },
      reqAuth(req),
    );
    if (Array.isArray(result?.posts)) {
      result.posts = await withMedia(result.posts);
      result.posts = await withPluginStack(result.posts);
      result.posts = await withVerified(
        result.posts,
        (p) => p.authorUsername,
        "authorVerified",
      );
    }
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/posts/:id
router.get("/posts/:id", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const post = await grpc.getPost(
      String(req.params.id),
      viewer ?? undefined,
      reqAuth(req),
    );
    let [enriched] = await withMedia([post]);
    [enriched] = await withVerified([enriched ?? post], (p) => p?.authorUsername, "authorVerified");
    return res.json({ success: true, post: enriched ?? post });
  } catch (error) {
    if (error?.grpcCode === 5) {
      return res.status(404).json({ success: false, error: "Post not found." });
    }
    return next(error);
  }
});

// GET /api/hub/social/posts/:id/comments?cursor=&limit=
router.get("/posts/:id/comments", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const result = await grpc.listComments(
      {
        postId: String(req.params.id),
        cursor: typeof req.query.cursor === "string" ? req.query.cursor : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        viewerUsername: viewer ?? undefined,
      },
      reqAuth(req),
    );
    if (Array.isArray(result?.comments)) {
      result.comments = await withVerified(
        result.comments,
        (c) => c.authorUsername,
        "authorVerified",
      );
    }
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/profiles/:username
router.get("/profiles/:username", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const profile = await grpc.getProfile(
      String(req.params.username),
      viewer ?? undefined,
      reqAuth(req),
    );
    // Age + cover + verified + space-role enrichment (Node-side, one indexed
    // lookup): the gRPC profile contract is untouched, so social-rust needs
    // no proto change. The raw birth date never leaves — only whole-years.
    try {
      const handle = String(profile?.username || req.params.username || "").trim().toLowerCase();
      if (handle) {
        const rows = await db
          .select({
            id: platformProfiles.id,
            birthDate: platformProfiles.birthDate,
            coverUrl: platformProfiles.coverUrl,
            isVerified: platformProfiles.isVerified,
            lastSeenAt: platformProfiles.lastSeenAt,
            lastSeenPolicy: platformProfiles.lastSeenPolicy,
          })
          .from(platformProfiles)
          .where(eq(platformProfiles.username, handle))
          .limit(1);
        profile.age = calcAge(rows[0]?.birthDate ?? null);
        profile.coverUrl = rows[0]?.coverUrl || null;
        profile.verified = !!rows[0]?.isVerified;
        // Owner/admin badges across spaces (Telegram-parity role ticks).
        // Bounded: 8 most recent, members-only spaces (owner/admin require
        // the membership rows to exist anyway).
        profile.roles = [];
        if (rows[0]) {
          const isMe = viewer && viewer === handle;
          const policy = rows[0].lastSeenPolicy || "everybody";
          let lastSeenVisible = policy !== "nobody";
          if (!isMe && policy === "contacts" && viewer) {
            const vRows = await db
              .select({ id: platformProfiles.id })
              .from(platformProfiles)
              .where(eq(platformProfiles.username, viewer))
              .limit(1);
            if (vRows[0]) {
              const follows = await db
                .select({ n: sql`1` })
                .from(socialFollows)
                .where(
                  or(
                    and(eq(socialFollows.followerId, vRows[0].id), eq(socialFollows.followeeId, rows[0].id)),
                    and(eq(socialFollows.followerId, rows[0].id), eq(socialFollows.followeeId, vRows[0].id)),
                  ),
                )
                .limit(1);
              lastSeenVisible = !!follows[0];
            } else {
              lastSeenVisible = false;
            }
          }
          if (!viewer) lastSeenVisible = false;
          let lastSeen = null;
          let isOnline = false;
          if (isMe || lastSeenVisible) {
            lastSeen = rows[0].lastSeenAt?.toISOString?.() ?? null;
            try {
              isOnline = !!(await redisClient.get(`rt:online:${rows[0].id}`));
            } catch {
              /* presence read is best-effort */
            }
          }
          profile.lastSeen = lastSeen;
          profile.online = isOnline;
          const [ownedGroups, ownedChannels] = await Promise.all([
            db
              .select({ kind: sql`'g'`, slug: socialGroups.slug, name: socialGroups.name, role: socialGroupMembers.role })
              .from(socialGroupMembers)
              .innerJoin(socialGroups, eq(socialGroups.id, socialGroupMembers.groupId))
              .where(
                and(
                  eq(socialGroupMembers.profileId, rows[0].id),
                  inArray(socialGroupMembers.role, ["owner", "admin"]),
                  ne(socialGroups.visibility, "private")
                )
              )
              .limit(8),
            db
              .select({ kind: sql`'c'`, slug: socialChannels.slug, name: socialChannels.name, role: socialChannelMembers.role })
              .from(socialChannelMembers)
              .innerJoin(socialChannels, eq(socialChannels.id, socialChannelMembers.channelId))
              .where(
                and(
                  eq(socialChannelMembers.profileId, rows[0].id),
                  inArray(socialChannelMembers.role, ["owner", "admin"]),
                  ne(socialChannels.visibility, "private")
                )
              )
              .limit(8),
          ]);
          profile.roles = [...ownedGroups, ...ownedChannels].slice(0, 8);

          try {
            const shopRows = await db
              .select({
                id: userShops.id,
                shopName: userShops.shopName,
                slug: userShops.slug,
                category: userShops.category,
                description: userShops.description,
                isShopEnabled: userShops.isShopEnabled,
                isCmsEnabled: userShops.isCmsEnabled,
                status: userShops.status,
              })
              .from(userShops)
              .innerJoin(platformProfiles, eq(platformProfiles.userId, userShops.userId))
              .where(eq(platformProfiles.id, rows[0].id))
              .limit(1);

            if (shopRows[0] && shopRows[0].isShopEnabled && shopRows[0].status === "approved") {
              profile.vendorStatus = "approved";
              profile.shop = shopRows[0];
            } else if (shopRows[0]) {
              profile.vendorStatus = shopRows[0].status || "pending";
              profile.shop = shopRows[0];
            }
          } catch (shopErr) {
            logger.warn?.("[profile:enrich:shopErr]", shopErr);
          }
        }
      } else {
        profile.age = null;
        profile.coverUrl = null;
        profile.verified = false;
        profile.roles = [];
      }
    } catch (err) {
      logger.error?.("[profile:enrich:error]", err);
      if (profile.age === undefined) profile.age = null;
      if (profile.coverUrl === undefined) profile.coverUrl = null;
      if (profile.verified === undefined) profile.verified = false;
      if (profile.roles === undefined) profile.roles = [];
      if (profile.lastSeen === undefined) profile.lastSeen = null;
      if (profile.online === undefined) profile.online = false;
    }
    return res.json({ success: true, profile });
  } catch (error) {
    if (error?.grpcCode === 5) {
      return res.status(404).json({ success: false, error: "No such user." });
    }
    return next(error);
  }
});

// GET /api/hub/social/who-to-follow?limit=5  (auth required — needs viewer)
router.get("/who-to-follow", socialAuth, async (req, res, next) => {
  try {
    const viewer = await viewerUsernameOf(req);
    if (!viewer) {
      return res.json({ success: true, profiles: [] });
    }
    const profiles = await grpc.listWhoToFollow(
      viewer,
      req.query.limit ? Number(req.query.limit) : 5,
      reqAuth(req),
    );
    return res.json({ success: true, profiles });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/search?q=&limit=12
router.get("/search", socialAuthOptional, async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (!q) return res.json({ success: true, profiles: [] });
    const viewer = await optionalViewer(req);
    const profiles = await grpc.searchProfiles(
      q,
      viewer ?? undefined,
      req.query.limit ? Number(req.query.limit) : 12,
      reqAuth(req),
    );
    return res.json({ success: true, profiles });
  } catch (error) {
    return next(error);
  }
});

// ── writes (Drizzle, same Postgres) ─────────────────────────────────────

// POST /api/hub/social/media — multipart images[] (max 4×8MB). Stages uploads
// (post_id NULL); post-create attaches them. Thumbnails derived at write.
const socialUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: MAX_FILES },
});

// Message media (voice 30MB for songs, files 8MB, photos 8MB): one shared
// passthrough multer — the kind-route validators do the real policing.
const messageMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024, files: 1 },
});

// POST /api/hub/social/media/video — single video upload (≤64MB). Stages a
// socialPostMedia row (post_id/story_id NULL); post/story-create attaches it.
const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES, files: 1 },
});

router.post("/media/video", socialAuth, mediaLimiter.middleware(), (req, res, next) => {
  videoUpload.single("file")(req, res, async (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ success: false, error: "Video must be under 64MB." });
      }
      return next(err);
    }
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const f = req.file;
      if (!f) return res.status(400).json({ success: false, error: "No file uploaded." });
      const item = await storeSocialVideo(f.buffer, f.originalname, f.mimetype, profile.id);
      return res.status(201).json({ success: true, item });
    } catch (error) {
      if (error?.message?.includes("Only MP4") || error?.message?.includes("64MB") || error?.message?.includes("Empty")) {
        return res.status(400).json({ success: false, error: error.message });
      }
      return next(error);
    }
  });
});

router.post("/media", socialAuth, mediaLimiter.middleware(), (req, res, next) => {
  socialUpload.array("files", MAX_FILES)(req, res, async (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ success: false, error: "Each image must be under 8MB." });
      }
      if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
        return res.status(400).json({ success: false, error: `Max ${MAX_FILES} images per post.` });
      }
      return next(err);
    }
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const files = req.files || [];
      if (!files.length) {
        return res.status(400).json({ success: false, error: "No files uploaded." });
      }
      const items = [];
      for (const f of files) {
        try {
          items.push(await storeSocialUpload(f.buffer, f.originalname, f.mimetype, profile.id));
        } catch (error) {
          logger.warn(`[SocialUpload] Failed (${f.originalname}): ${error?.message}`);
          items.push({ error: error?.message || "Upload failed", name: f.originalname });
        }
      }
      return res.status(201).json({ success: true, items });
    } catch (error) {
      return next(error);
    }
  });
});

// GET /api/hub/social/saved/ids — viewer's saved post ids (client merges
// into feed cards; keeps the gRPC feed contract untouched).
router.get("/saved/ids", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const rows = await db
      .select({ postId: socialSaves.postId })
      .from(socialSaves)
      .where(eq(socialSaves.profileId, profile.id))
      .limit(1000);
    return res.json({ success: true, ids: rows.map((r) => r.postId) });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/saved/posts?limit&offset — hydrated saved-post wall
// (newest save first). Per-post gRPC hydration keeps the feed contract
// (withMedia/withOptimistic-plugin/verified parity).
router.get("/saved/posts", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 20));
    const offset = Math.max(0, Math.min(5000, Number(req.query.offset) || 0));
    const rows = await db
      .select({ postId: socialSaves.postId })
      .from(socialSaves)
      .where(eq(socialSaves.profileId, profile.id))
      .orderBy(desc(socialSaves.createdAt))
      .offset(offset)
      .limit(limit + 1);
    const hasMore = rows.length > limit;
    const ids = rows.slice(0, limit).map((r) => r.postId);
    const viewer = await optionalViewer(req);
    const posts = [];
    for (const id of ids) {
      try {
        const post = await grpc.getPost(id, viewer ?? undefined, reqAuth(req));
        if (post) posts.push(post);
      } catch {
        /* refollow dangling saves (post deleted → purged) */
      }
    }
    const hydrated = await withPluginStack(await withMedia(posts));
    const hydratedVerified = await withVerified(
      hydrated,
      (p) => p.authorUsername,
      "authorVerified",
    );
    return res.json({ success: true, hasMore, posts: hydratedVerified });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/events — client beacon batch (impression/dwell/share
// ONLY; interaction events are captured server-side and rejected here so
// history stays honest). Auth optional: anonymous impressions are signal too.
router.post(
  "/events",
  socialAuthOptional,
  eventLimiter.middleware(),
  async (req, res, next) => {
    try {
      const batch = Array.isArray(req.body?.events) ? req.body.events.slice(0, 50) : [];
      let profileId = null;
      if (req.user?.userId) {
        const rows = await db
          .select({ id: platformProfiles.id })
          .from(platformProfiles)
          .where(eq(platformProfiles.userId, req.user.userId))
          .limit(1);
        profileId = rows[0]?.id ?? null;
      }
      let accepted = 0;
      for (const e of batch) {
        const type = String(e?.type || "");
        if (!isClientEventType(type)) continue;
        const postId = typeof e?.postId === "string" && e.postId ? e.postId : null;
        const dwellMs =
          type === "dwell" && Number.isFinite(Number(e?.dwellMs))
            ? Math.max(0, Math.min(3600000, Math.floor(Number(e.dwellMs))))
            : null;
        safely(trackSocialEvent({ profileId, eventType: type, postId, dwellMs }));
        accepted += 1;
      }
      return res.json({ success: true, accepted });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/push/vapid-key — public key for client subscribe().
router.get("/push/vapid-key", async (_req, res) => {
  const key = vapidPublicKey();
  if (!key) return res.status(503).json({ success: false, error: "Push not configured." });
  return res.json({ success: true, publicKey: key });
});

// POST /api/hub/social/push/subscribe { endpoint, keys: { p256dh, auth }, userAgent? }
router.post("/push/subscribe", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const endpoint = String(req.body?.endpoint || "");
    const p256dh = String(req.body?.keys?.p256dh || "");
    const auth = String(req.body?.keys?.auth || "");
    if (!endpoint.startsWith("https://") || !p256dh || !auth) {
      return res.status(400).json({ success: false, error: "Invalid subscription." });
    }
    await db
      .insert(pushSubscriptions)
      .values({
        profileId: profile.id,
        endpoint,
        p256dh,
        auth,
        userAgent: String(req.body?.userAgent || "").slice(0, 500) || null,
      })
      .onConflictDoUpdate({
        target: [pushSubscriptions.profileId, pushSubscriptions.endpoint],
        set: { p256dh, auth, createdAt: new Date() },
      });
    return res.json({ success: true, subscribed: true });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/push/subscribe { endpoint } — explicit opt-out.
router.delete("/push/subscribe", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const endpoint = String(req.body?.endpoint || "");
    if (endpoint) {
      await db
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.profileId, profile.id),
            eq(pushSubscriptions.endpoint, endpoint),
          ),
        );
    }
    return res.json({ success: true, subscribed: false });
  } catch (error) {
    return next(error);
  }
});

// ── AI plugin references (pluginStack) ─────────────────────────────────
// A post may attach feed plugins (Artemis mini-CMS). The plugin id is
// registered CMS-side by the bridge — it is NOT freely sendable. Every
// attached slug must exist, be published, and be OWNED by the author.
// Server-to-server probe against artemis-api; fail-closed when unconfigured.
// Service key: artemis rotates its x-api-key every ROTATION_HOURS and
// publishes the live one to a shared volume file. Read like the web BFF
// does (fs, mtime-cached) — a static env copy would go stale on rotation.
const artemisKeyCache = { key: null, mtime: 0 };

function artemisServiceKey() {
  const keyFile = process.env.ARTEMIS_API_KEY_FILE || "/run/artemis/rotation/web-api-key";
  try {
    const st = fsSync.statSync(keyFile);
    if (st.mtimeMs !== artemisKeyCache.mtime || !artemisKeyCache.key) {
      artemisKeyCache.key = fsSync.readFileSync(keyFile, "utf8").trim() || null;
      artemisKeyCache.mtime = st.mtimeMs;
    }
    if (artemisKeyCache.key) return artemisKeyCache.key;
  } catch {
    /* file not mounted (dev) — env fallback below */
  }
  return process.env.ARTEMIS_API_KEY || null;
}

function artemisPluginConfigured() {
  return Boolean(process.env.ARTEMIS_API_URL && artemisServiceKey());
}

async function artemisPluginOwnership(slug) {
  try {
    const res = await fetch(
      `${process.env.ARTEMIS_API_URL}/api/feed/plugins/ownership?slug=${encodeURIComponent(slug)}`,
      {
        headers: { "x-api-key": artemisServiceKey() },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) {
      logger.warn(
        { slug, status: res.status },
        "artemis ownership probe rejected (treated as not-owned)",
      );
      return null;
    }
    const data = await res.json().catch(() => null);
    return data?.plugin ?? null;
  } catch (error) {
    logger.warn({ slug, error: error?.message }, "artemis ownership probe failed");
    return null;
  }
}

async function validatePluginStackOwnership(entries, userId) {
  if (!entries) return null;
  if (!artemisPluginConfigured()) {
    return { status: 503, error: "AI plugin publishing is not enabled on this backend yet." };
  }
  const emailRows = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const email = (emailRows[0]?.email || "").toLowerCase();
  if (!email) return { status: 403, error: "Cannot resolve author identity." };
  for (const entry of entries) {
    const row = await artemisPluginOwnership(entry.plugin_slug);
    if (!row) {
      return {
        status: 403,
        error: `"${entry.plugin_slug}" could not be verified against the plugin registry (probe failed or not deployed). Redeploy the plugin, then try again.`,
      };
    }
    if (row.status !== "published") {
      return {
        status: 403,
        error: `"${entry.plugin_slug}" exists but its status is "${row.status}" — finish the publish flow in the composer first.`,
      };
    }
    const slugOwner = String(row.owner || "").toLowerCase();
    if (slugOwner !== email) {
      logger.warn(
        { slug: entry.plugin_slug, artemisOwner: slugOwner, expectedOwner: email },
        "pluginStack ownership mismatch",
      );
      return {
        status: 403,
        error: `"${entry.plugin_slug}" is published, but registered under a different account (SSO identity mismatch).`,
      };
    }
    // Serve the truth from the CMS, not the client's claim.
    entry.version = Number(row.live_version) || entry.version;
  }
  return null;
}

// POST /api/hub/social/posts { body, group?, pluginId?, pluginStack? }
router.post(
  "/posts",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const body = String(req.body?.body || "").trim();
      if (!body) return res.status(400).json({ success: false, error: "Body is required." });
      if (body.length > 2000) {
        return res.status(400).json({ success: false, error: "Max 2000 characters." });
      }
      const group =
        typeof req.body?.group === "string" && req.body.group.trim()
          ? req.body.group.trim().slice(0, 60)
          : null;
      const pluginId =
        typeof req.body?.pluginId === "string" && req.body.pluginId.trim()
          ? req.body.pluginId.trim().slice(0, 80)
          : null;
      // Multi-plugin stack (feed CMS). Validate shape minimally — full
      // validation is the AI composer's job on the way in.
      const pluginStack = Array.isArray(req.body?.pluginStack) && req.body.pluginStack.length > 0
        ? req.body.pluginStack.slice(0, 10).map((s) => ({
            plugin_slug: String(s.plugin_slug || "").slice(0, 80),
            version: Number(s.version) || 1,
            props: typeof s.props === "object" && s.props !== null ? s.props : {},
            hero: s.hero === true,
          }))
        : null;

      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      if (group) {
        const [grp] = await db
          .select()
          .from(socialGroups)
          .where(eq(socialGroups.slug, group))
          .limit(1);
        if (!grp) {
          return res.status(404).json({ success: false, error: "No such group." });
        }
        if (await activeBanRow("groups", grp.id, profile.id)) {
          return res.status(403).json({ success: false, error: "You are banned from this group." });
        }
        const role = await groupRoleOf(profile.id, grp.id);
        if (!role) {
          return res.status(403).json({ success: false, error: "Group membership required to post." });
        }
      }
      const stackError = await validatePluginStackOwnership(pluginStack, req.user.userId);
      if (stackError) {
        return res.status(stackError.status).json({ success: false, error: stackError.error });
      }
      const mediaIds = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];

      const { row, media } = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(socialPosts)
          .values({
            authorId: profile.id,
            body,
            groupSlug: group,
            pluginId,
            pluginStack,
          })
          .returning();
        const post = rows[0];
        const attachedIds = await attachStagedMedia(tx, mediaIds, post.id, profile.id);
        let media = [];
        if (attachedIds.length) {
          const rawMedia = await tx
            .select({
              id: socialPostMedia.id,
              url: socialPostMedia.url,
              thumbUrl: socialPostMedia.thumbUrl,
              mime: socialPostMedia.mime,
              spoiler: socialPostMedia.spoiler,
            })
            .from(socialPostMedia)
            .where(inArray(socialPostMedia.id, attachedIds));
          media = await Promise.all(
            rawMedia.map(async (r) => {
              const url = await presignMediaUrl(r.url);
              const thumbUrl = await presignMediaUrl(r.thumbUrl);
              return { ...r, url, thumbUrl: thumbUrl || url };
            }),
          );
        }
        return { row: post, media };
      });

      safely(trackSocialEvent({ profileId: profile.id, eventType: "post", postId: row.id }));
      return res.status(201).json({
        success: true,
        post: {
          id: row.id,
          authorUsername: profile.username,
          authorDisplayName: profile.displayName || "",
          authorAvatarUrl: profile.avatarUrl || "",
          body: row.body,
          groupSlug: row.groupSlug || "",
          pluginId: row.pluginId || "",
          pluginStack: row.pluginStack || null,
          voteCount: row.voteCount,
          commentCount: row.commentCount,
          hasVoted: false,
          media: media.map(mapMedia),
          createdAt: row.createdAt.toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/posts/:id/vote — toggle. Atomic counter inside tx.
router.post(
  "/posts/:id/vote",
  socialAuth,
  voteLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const postId = String(req.params.id);
      {
        const postRows = await db
          .select({ groupSlug: socialPosts.groupSlug, channelSlug: socialPosts.channelSlug })
          .from(socialPosts)
          .where(eq(socialPosts.id, postId))
          .limit(1);
        if (!(await postSpaceVisible(postRows[0], profile.username))) {
          return res.status(404).json({ success: false, error: "Post not found." });
        }
      }

      const result = await db.transaction(async (tx) => {
        // Lock the post row so concurrent toggles serialize on the counter
        // (PgBouncer transaction mode: lock+write must share one tx).
        const locked = await tx
          .select({ id: socialPosts.id })
          .from(socialPosts)
          .where(eq(socialPosts.id, postId))
          .for("update");
        if (!locked[0]) return null;

        const existing = await tx
          .select()
          .from(socialVotes)
          .where(and(eq(socialVotes.postId, postId), eq(socialVotes.voterId, profile.id)))
          .limit(1);

        let voted;
        if (existing[0]) {
          await tx
            .delete(socialVotes)
            .where(and(eq(socialVotes.postId, postId), eq(socialVotes.voterId, profile.id)));
          await tx
            .update(socialPosts)
            .set({ voteCount: sql`GREATEST(${socialPosts.voteCount} - 1, 0)` })
            .where(eq(socialPosts.id, postId));
          voted = false;
        } else {
          await tx.insert(socialVotes).values({ postId, voterId: profile.id });
          await tx
            .update(socialPosts)
            .set({ voteCount: sql`${socialPosts.voteCount} + 1` })
            .where(eq(socialPosts.id, postId));
          voted = true;
        }

        const after = await tx
          .select({ voteCount: socialPosts.voteCount })
          .from(socialPosts)
          .where(eq(socialPosts.id, postId));
        return { voted, voteCount: after[0]?.voteCount ?? 0 };
      });

      if (!result) {
        return res.status(404).json({ success: false, error: "Post not found." });
      }
      safely(trackSocialEvent({
        profileId: profile.id,
        eventType: result.voted ? "vote" : "unvote",
        postId,
      }));
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/posts/:id/save — toggle. No counter (saves are
// viewer-private); existence check only, so no row lock needed.
router.post(
  "/posts/:id/save",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const postId = String(req.params.id);

      const post = await db
        .select({ id: socialPosts.id, groupSlug: socialPosts.groupSlug, channelSlug: socialPosts.channelSlug })
        .from(socialPosts)
        .where(eq(socialPosts.id, postId))
        .limit(1);
      if (!post[0] || !(await postSpaceVisible(post[0], profile.username))) {
        return res.status(404).json({ success: false, error: "Post not found." });
      }

      const existing = await db
        .select()
        .from(socialSaves)
        .where(and(eq(socialSaves.postId, postId), eq(socialSaves.profileId, profile.id)))
        .limit(1);

      let saved;
      if (existing[0]) {
        await db
          .delete(socialSaves)
          .where(and(eq(socialSaves.postId, postId), eq(socialSaves.profileId, profile.id)));
        saved = false;
      } else {
        await db.insert(socialSaves).values({ postId, profileId: profile.id });
        saved = true;
      }
      safely(trackSocialEvent({
        profileId: profile.id,
        eventType: saved ? "save" : "unsave",
        postId,
      }));
      return res.json({ success: true, saved });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/posts/:id — author only (cascade cleans votes/comments).
router.delete(
  "/posts/:id",
  socialAuth,
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const deleted = await db
        .delete(socialPosts)
        .where(and(eq(socialPosts.id, String(req.params.id)), eq(socialPosts.authorId, profile.id)))
        .returning({ id: socialPosts.id });
      if (!deleted[0]) {
        return res.status(404).json({ success: false, error: "Post not found or not yours." });
      }
      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
);

// PATCH /api/hub/social/posts/:id { body } — author only.
router.patch(
  "/posts/:id",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const rawBody = String(req.body?.body ?? "").trim();
      if (!rawBody || rawBody.length > 2000) {
        return res.status(400).json({ success: false, error: "Body (1-2000 chars) is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const updated = await db
        .update(socialPosts)
        .set({ body: rawBody })
        .where(
          and(
            eq(socialPosts.id, String(req.params.id)),
            eq(socialPosts.authorId, profile.id),
          ),
        )
        .returning({ id: socialPosts.id, body: socialPosts.body });
      if (!updated[0]) {
        return res.status(404).json({ success: false, error: "Post not found or not yours." });
      }
      return res.json({ success: true, post: updated[0] });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/posts/:id/comments { body }
router.post(
  "/posts/:id/comments",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const body = String(req.body?.body || "").trim();
      if (!body) return res.status(400).json({ success: false, error: "Body is required." });
      if (body.length > 1000) {
        return res.status(400).json({ success: false, error: "Max 1000 characters." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const postId = String(req.params.id);
      {
        const postRows = await db
          .select({ groupSlug: socialPosts.groupSlug, channelSlug: socialPosts.channelSlug })
          .from(socialPosts)
          .where(eq(socialPosts.id, postId))
          .limit(1);
        if (!(await postSpaceVisible(postRows[0], profile.username))) {
          return res.status(404).json({ success: false, error: "Post not found." });
        }
      }

      const result = await db.transaction(async (tx) => {
        const locked = await tx
          .select({ id: socialPosts.id, authorId: socialPosts.authorId })
          .from(socialPosts)
          .where(eq(socialPosts.id, postId))
          .for("update");
        if (!locked[0]) return null;

        const rows = await tx
          .insert(socialComments)
          .values({ postId, authorId: profile.id, body })
          .returning();
        await tx
          .update(socialPosts)
          .set({ commentCount: sql`${socialPosts.commentCount} + 1` })
          .where(eq(socialPosts.id, postId));
        return { comment: rows[0], postAuthorId: locked[0].authorId };
      });

      if (!result) {
        return res.status(404).json({ success: false, error: "Post not found." });
      }
      const { comment: created, postAuthorId } = result;
      safely(trackSocialEvent({ profileId: profile.id, eventType: "comment", postId }));
      if (postAuthorId && postAuthorId !== profile.id) {
        safely(pushToProfile(postAuthorId, {
          title: `${profile.displayName || profile.username} replied to your post`,
          body: body.slice(0, 140),
          url: `/post/${postId}`,
        }));
      }
      return res.status(201).json({
        success: true,
        comment: {
          id: created.id,
          postId,
          authorUsername: profile.username,
          authorDisplayName: profile.displayName || "",
          authorAvatarUrl: profile.avatarUrl || "",
          body: created.body,
          voteCount: created.voteCount,
          hasVoted: false,
          createdAt: created.createdAt.toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/comments/:id/vote — toggle, same pattern as posts.
router.post(
  "/comments/:id/vote",
  socialAuth,
  voteLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const commentId = String(req.params.id);

      const result = await db.transaction(async (tx) => {
        const locked = await tx
          .select({ id: socialComments.id })
          .from(socialComments)
          .where(eq(socialComments.id, commentId))
          .for("update");
        if (!locked[0]) return null;

        const existing = await tx
          .select()
          .from(socialCommentVotes)
          .where(
            and(
              eq(socialCommentVotes.commentId, commentId),
              eq(socialCommentVotes.voterId, profile.id),
            ),
          )
          .limit(1);

        let voted;
        if (existing[0]) {
          await tx
            .delete(socialCommentVotes)
            .where(
              and(
                eq(socialCommentVotes.commentId, commentId),
                eq(socialCommentVotes.voterId, profile.id),
              ),
            );
          await tx
            .update(socialComments)
            .set({ voteCount: sql`GREATEST(${socialComments.voteCount} - 1, 0)` })
            .where(eq(socialComments.id, commentId));
          voted = false;
        } else {
          await tx
            .insert(socialCommentVotes)
            .values({ commentId, voterId: profile.id });
          await tx
            .update(socialComments)
            .set({ voteCount: sql`${socialComments.voteCount} + 1` })
            .where(eq(socialComments.id, commentId));
          voted = true;
        }

        const after = await tx
          .select({ voteCount: socialComments.voteCount })
          .from(socialComments)
          .where(eq(socialComments.id, commentId));
        return { voted, voteCount: after[0]?.voteCount ?? 0 };
      });

      if (!result) {
        return res.status(404).json({ success: false, error: "Comment not found." });
      }
      safely(trackSocialEvent({
        profileId: profile.id,
        eventType: result.voted ? "comment_vote" : "comment_unvote",
        meta: { commentId },
      }));
      return res.json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/follows { username }
router.post(
  "/follows",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const targetUsername = String(req.body?.username || "").trim().toLowerCase();
      if (!targetUsername) {
        return res.status(400).json({ success: false, error: "username is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      if (profile.username === targetUsername) {
        return res.status(400).json({ success: false, error: "You cannot follow yourself." });
      }

      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, targetUsername))
        .limit(1);
      const target = targets[0];
      if (!target) {
        return res.status(404).json({ success: false, error: "No such user." });
      }

      await db
        .insert(socialFollows)
        .values({ followerId: profile.id, followeeId: target.id })
        .onConflictDoNothing();
      safely(trackSocialEvent({ profileId: profile.id, eventType: "follow" }));
      safely(pushToProfile(target.id, {
        title: `${profile.displayName || profile.username} started following you`,
        body: "",
        url: `/u/${profile.username}`,
      }));
      return res.json({ success: true, following: true });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/follows/following?username= — people followed
// (own list by default; ?username= views someone else's).
router.get("/follows/following", socialAuth, async (req, res, next) => {
  try {
    const profile = await targetProfileOrOwn(req, res);
    if (!profile) return;
    const rows = await db
      .select({
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        bio: platformProfiles.bio,
        birthDate: platformProfiles.birthDate,
      })
      .from(socialFollows)
      .innerJoin(platformProfiles, eq(socialFollows.followeeId, platformProfiles.id))
      .where(eq(socialFollows.followerId, profile.id))
      .orderBy(desc(socialFollows.createdAt))
      .limit(100);
    return res.json({
      success: true,
      profiles: rows.map((r) => ({
        username: r.username,
        displayName: r.displayName || r.username,
        avatarUrl: r.avatarUrl || null,
        bio: r.bio || null,
        age: calcAge(r.birthDate ?? null),
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/follows/followers?username= — people following
// (own list by default; ?username= views someone else's).
router.get("/follows/followers", socialAuth, async (req, res, next) => {
  try {
    const profile = await targetProfileOrOwn(req, res);
    if (!profile) return;
    const rows = await db
      .select({
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        bio: platformProfiles.bio,
        birthDate: platformProfiles.birthDate,
      })
      .from(socialFollows)
      .innerJoin(platformProfiles, eq(socialFollows.followerId, platformProfiles.id))
      .where(eq(socialFollows.followeeId, profile.id))
      .orderBy(desc(socialFollows.createdAt))
      .limit(100);
    return res.json({
      success: true,
      profiles: rows.map((r) => ({
        username: r.username,
        displayName: r.displayName || r.username,
        avatarUrl: r.avatarUrl || null,
        bio: r.bio || null,
        age: calcAge(r.birthDate ?? null),
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/follows/:username
router.delete(
  "/follows/:username",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const targetUsername = String(req.params.username || "").trim().toLowerCase();
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;

      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, targetUsername))
        .limit(1);
      const target = targets[0];
      if (!target) {
        return res.status(404).json({ success: false, error: "No such user." });
      }

      await db
        .delete(socialFollows)
        .where(
          and(
            eq(socialFollows.followerId, profile.id),
            eq(socialFollows.followeeId, target.id),
          ),
        );
      safely(trackSocialEvent({ profileId: profile.id, eventType: "unfollow" }));
      return res.json({ success: true, following: false });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/me — own profile card (username claim state + counts).
router.get("/me", socialAuth, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(platformProfiles)
      .where(eq(platformProfiles.userId, req.user?.userId))
      .limit(1);
    let profile = rows[0];
    if (!profile) {
      // Signed in but never claimed: handle selection is MANDATORY and
      // happens explicitly in the /complete-profile UI — ensurePlatformProfile
      // is read-only on purpose (no silent auto-assignment of handles).
      // A null profile tells the frontend gate to route to claim UI.
      // A failed lookup keeps the old null behavior — never 500s /me.
      try {
        const ensured = await ensurePlatformProfile(req.user?.userId);
        if (ensured) {
          const fresh = await db
            .select()
            .from(platformProfiles)
            .where(eq(platformProfiles.userId, req.user?.userId))
            .limit(1);
          profile = fresh[0];
        }
      } catch {
        /* fall through to profile: null */
      }
      if (!profile) return res.json({ success: true, profile: null });
    }

    const counts = await db
      .select({
        followers: sql`(SELECT COUNT(*) FROM social_follows WHERE followee_id = ${profile.id})`,
        following: sql`(SELECT COUNT(*) FROM social_follows WHERE follower_id = ${profile.id})`,
        posts: sql`(SELECT COUNT(*) FROM social_posts WHERE author_id = ${profile.id})`,
      })
      .from(platformProfiles)
      .where(eq(platformProfiles.id, profile.id));

    return res.json({
      success: true,
      profile: {
        id: profile.id,
        username: profile.username,
        displayName: profile.displayName || "",
        avatarUrl: profile.avatarUrl || "",
        bio: profile.bio || "",
        birthDate: profile.birthDate || null,
        age: calcAge(profile.birthDate ?? null),
        usernameChangedAt: profile.usernameChangedAt?.toISOString?.() ?? null,
        followers: Number(counts[0]?.followers ?? 0),
        following: Number(counts[0]?.following ?? 0),
        postCount: Number(counts[0]?.posts ?? 0),
        createdAt: profile.createdAt?.toISOString?.() ?? null,
        // Telegram-style last-seen privacy (migration 0064).
        lastSeenPolicy: profile.lastSeenPolicy || "everybody",
        lastSeenAt: profile.lastSeenAt?.toISOString?.() ?? null,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/hub/social/me/privacy { lastSeenPolicy } — Telegram-style
// last-seen visibility. "everybody" | "contacts" (mutual-follow gate) |
// "nobody". The Rust hub keeps writing last_seen_at regardless; the
// policy is applied only on read.
router.patch("/me/privacy", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const allowed = new Set(["everybody", "contacts", "nobody"]);
    if (!allowed.has(String(req.body?.lastSeenPolicy))) {
      return res.status(400).json({
        success: false,
        error: "lastSeenPolicy must be everybody, contacts or nobody.",
      });
    }
    const rows = await db
      .update(platformProfiles)
      .set({ lastSeenPolicy: String(req.body.lastSeenPolicy) })
      .where(eq(platformProfiles.id, profile.id))
      .returning({ policy: platformProfiles.lastSeenPolicy });
    return res.json({ success: true, lastSeenPolicy: rows[0]?.policy || "everybody" });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/hub/social/me { bio?, displayName?, birthDate? } — edit my card.
// Bio: trimmed, max 280 chars, empty clears. Display name: max 120.
// Birth date: "YYYY-MM-DD", must be a past date (year >= 1900); empty
// clears. Response carries birthDate (owner-only) + derived age.
router.patch("/me", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const patch = {};
    if (req.body?.bio !== undefined) {
      const bio = String(req.body.bio || "").trim().slice(0, 280);
      patch.bio = bio || null;
    }
    if (req.body?.displayName !== undefined) {
      patch.displayName = String(req.body.displayName || "").trim().slice(0, 120) || null;
    }
    if (req.body?.birthDate !== undefined) {
      const raw = String(req.body.birthDate || "").trim();
      if (!raw) {
        patch.birthDate = null;
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
          return res.status(400).json({ success: false, error: "Birth date must be YYYY-MM-DD.", code: "INVALID_BIRTH_DATE" });
        }
        const d = new Date(`${raw}T00:00:00Z`);
        const now = new Date();
        if (Number.isNaN(d.getTime()) || d >= now || d.getUTCFullYear() < 1900) {
          return res.status(400).json({ success: false, error: "Birth date must be a past date.", code: "INVALID_BIRTH_DATE" });
        }
        patch.birthDate = raw;
      }
    }
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, error: "Nothing to update (bio, displayName, birthDate)." });
    }
    const rows = await db
      .update(platformProfiles)
      .set(patch)
      .where(eq(platformProfiles.id, profile.id))
      .returning();
    const row = rows[0];
    return res.json({
      success: true,
      profile: {
        username: row.username,
        displayName: row.displayName || "",
        avatarUrl: row.avatarUrl || "",
        bio: row.bio || "",
        birthDate: row.birthDate || null,
        age: calcAge(row.birthDate ?? null),
        usernameChangedAt: row.usernameChangedAt?.toISOString?.() ?? null,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/me/avatar — multipart "avatar" (≤4MB). Square-crops
// to 512px webp, stores to the hub bucket and swaps the profile avatar in
// one step; the replaced object is deleted best-effort (same store only).
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
});

router.post("/me/avatar", socialAuth, mediaLimiter.middleware(), (req, res, next) => {
  avatarUpload.single("avatar")(req, res, async (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ success: false, error: "Image must be under 4MB." });
      }
      return next(err);
    }
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const f = req.file;
      if (!f) {
        return res.status(400).json({ success: false, error: "No file uploaded." });
      }
      const { url } = await storeAvatarUpload(f.buffer, f.originalname, f.mimetype, profile.avatarUrl);
      const rows = await db
        .update(platformProfiles)
        .set({ avatarUrl: url, updatedAt: new Date() })
        .where(eq(platformProfiles.id, profile.id))
        .returning();
      const row = rows[0];
      return res.json({
        success: true,
        profile: {
          username: row.username,
          displayName: row.displayName || "",
          avatarUrl: row.avatarUrl || "",
          bio: row.bio || "",
          birthDate: row.birthDate || null,
          age: calcAge(row.birthDate ?? null),
          usernameChangedAt: row.usernameChangedAt?.toISOString?.() ?? null,
        },
      });
    } catch (error) {
      if (error?.code === "INVALID_AVATAR") {
        return res.status(400).json({ success: false, error: error.message });
      }
      return next(error);
    }
  });
});

// POST /api/hub/social/spaces/avatar — multipart "avatar" (≤4MB). Same
// square-crop 512px webp pipeline as /me/avatar, but returns the URL only;
// callers PATCH channels/:slug | groups/:slug avatarUrl with it (owner/admin
// enforced there). No previous-url deletion: spaces may share nothing with
// profile buckets, best-effort cleanup happens on the next swap.
router.post("/spaces/avatar", socialAuth, mediaLimiter.middleware(), (req, res, next) => {
  avatarUpload.single("avatar")(req, res, async (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ success: false, error: "Image must be under 4MB." });
      }
      return next(err);
    }
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const f = req.file;
      if (!f) {
        return res.status(400).json({ success: false, error: "No file uploaded." });
      }
      const { url } = await storeAvatarUpload(f.buffer, f.originalname, f.mimetype, "");
      return res.json({ success: true, url });
    } catch (error) {
      if (error?.code === "INVALID_AVATAR") {
        return res.status(400).json({ success: false, error: error.message });
      }
      return next(error);
    }
  });
});

// POST /api/hub/social/me/cover — multipart "cover" (≤6MB). Banner-crops
// to 1200×400 webp and swaps the profile cover in one step.
const coverUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: COVER_MAX_BYTES, files: 1 },
});

router.post("/me/cover", socialAuth, mediaLimiter.middleware(), (req, res, next) => {
  coverUpload.single("cover")(req, res, async (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ success: false, error: "Image must be under 6MB." });
      }
      return next(err);
    }
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const f = req.file;
      if (!f) {
        return res.status(400).json({ success: false, error: "No file uploaded." });
      }
      const { url } = await storeCoverUpload(f.buffer, f.originalname, f.mimetype, profile.coverUrl);
      const rows = await db
        .update(platformProfiles)
        .set({ coverUrl: url, updatedAt: new Date() })
        .where(eq(platformProfiles.id, profile.id))
        .returning();
      const row = rows[0];
      return res.json({ success: true, profile: { username: row.username, coverUrl: row.coverUrl || "" } });
    } catch (error) {
      if (error?.code === "INVALID_COVER") {
        return res.status(400).json({ success: false, error: error.message });
      }
      return next(error);
    }
  });
});

// DELETE /api/hub/social/me/cover — back to the default gradient; the
// stored object is removed best-effort.
router.delete("/me/cover", socialAuth, mediaLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    if (profile.coverUrl) {
      try {
        const rows = await db
          .select({ id: mediaAssets.id })
          .from(mediaAssets)
          .where(and(eq(mediaAssets.url, profile.coverUrl), eq(mediaAssets.shopId, HUB_SCOPE)))
          .limit(1);
        if (rows[0]) await deleteAsset(HUB_SCOPE, rows[0].id);
      } catch (error) {
        logger.warn(`[Social] cover cleanup failed: ${error.message}`);
      }
    }
    await db
      .update(platformProfiles)
      .set({ coverUrl: null, updatedAt: new Date() })
      .where(eq(platformProfiles.id, profile.id));
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

// ══════════════════════════════════════════════════════════════════════
// GROUPS
// ══════════════════════════════════════════════════════════════════════

// GET /api/hub/social/groups — list all groups (public read).
router.get("/groups", async (_req, res, next) => {
  try {
    // Explore listing: public spaces only. Visibility column added in
    // migration 0061 — pre-0061 rows inherit the default ("public").
    const rows = await db
      .select()
      .from(socialGroups)
      .where(eq(socialGroups.visibility, "public"))
      .orderBy(desc(socialGroups.memberCount), socialGroups.name);
    return res.json({ success: true, groups: rows.map(mapGroup) });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/groups/:slug — one group + isMember for viewer.
router.get("/groups/:slug", socialAuthOptional, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(socialGroups)
      .where(eq(socialGroups.slug, String(req.params.slug)))
      .limit(1);
    const group = rows[0];
    if (!group) {
      return res.status(404).json({ success: false, error: "No such group." });
    }
    let isMember = false;
    let myRole = "";
    const viewer = await optionalViewer(req);
    if (viewer) {
      const profiles = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, viewer))
        .limit(1);
      if (profiles[0]) {
        const membership = await db
          .select({ role: socialGroupMembers.role })
          .from(socialGroupMembers)
          .where(
            and(
              eq(socialGroupMembers.groupId, group.id),
              eq(socialGroupMembers.profileId, profiles[0].id),
            ),
          )
          .limit(1);
        isMember = !!membership[0];
        myRole = membership[0]?.role ?? "";
      }
    }
    // Private spaces disclose nothing: name/description/avatar are the
    // payload of the page itself, so a non-member sees the same 404 as a
    // nonexistent slug (no existence oracle either).
    if (group.visibility === "private" && !isMember) {
      return res.status(404).json({ success: false, error: "No such group." });
    }
    return res.json({ success: true, group: { ...mapGroup(group), isMember, myRole } });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/groups/:slug/posts — posts in a group (new sort).
router.get("/groups/:slug/posts", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const result = await grpc.getFeed(
      {
        cursor: typeof req.query.cursor === "string" ? req.query.cursor : undefined,
        limit: req.query.limit ? Number(req.query.limit) : 20,
        sort: "new",
        viewerUsername: viewer ?? undefined,
        groupSlug: String(req.params.slug),
      },
      reqAuth(req),
    );
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/groups { name, slug?, description? } — create + join as owner.
router.post(
  "/groups",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const name = String(req.body?.name || "").trim();
      if (!name || name.length > 120) {
        return res.status(400).json({ success: false, error: "Name (1-120 chars) is required." });
      }
      let slug =
        (typeof req.body?.slug === "string" && req.body.slug.trim()
          ? req.body.slug.trim()
          : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
        ).slice(0, 60);
      if (!slug) {
        slug = `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      }
      const visibility = req.body?.visibility === "private" ? "private" : "public";
      // Private handles are never user-chosen: the slug is the shareable
      // link fragment, so it must be unguessable (and still short).
      if (visibility === "private") slug = randomPrivateSlug();
      const description =
        typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 500) : null;
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;

      // Random private slugs retry on the (astronomically unlikely)
      // collision; user-chosen public slugs surface 409 as before.
      let created = null;
      for (let attempt = 0; attempt < 5 && !created; attempt++) {
        try {
          created = await db.transaction(async (tx) => {
            const rows = await tx
              .insert(socialGroups)
              .values({ name, slug, description, createdBy: profile.id, memberCount: 1, visibility })
              .returning();
            const group = rows[0];
            await tx.insert(socialGroupMembers).values({
              groupId: group.id,
              profileId: profile.id,
              role: "owner",
            });
            return group;
          });
        } catch (error) {
          if (error?.code === "23505" && visibility === "private") {
            slug = randomPrivateSlug();
            continue;
          }
          throw error;
        }
      }

      return res.status(201).json({ success: true, group: { ...mapGroup(created), isMember: true, myRole: "owner" } });
    } catch (error) {
      if (error?.code === "23505") {
        return res.status(409).json({ success: false, error: "That slug is taken." });
      }
      return next(error);
    }
  },
);

// POST /api/hub/social/groups/:slug/join
router.post(
  "/groups/:slug/join",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      if (await activeBanRow("groups", group.id, profile.id)) {
        return res.status(403).json({ success: false, error: "You are banned from this group." });
      }
      // Private groups are invite/direct-add only — knowing the slug never
      // grants entry.
      if (group.visibility === "private") {
        return res.status(403).json({ success: false, error: "This group is private. You need an invite." });
      }

      const result = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(socialGroupMembers)
          .values({ groupId: group.id, profileId: profile.id, role: "member" })
          .onConflictDoNothing()
          .returning();
        if (inserted[0]) {
          await tx
            .update(socialGroups)
            .set({ memberCount: sql`${socialGroups.memberCount} + 1` })
            .where(eq(socialGroups.id, group.id));
        }
        return !!inserted[0];
      });
      return res.json({ success: true, joined: result });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/groups/:slug/leave
router.post(
  "/groups/:slug/leave",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });

      const result = await db.transaction(async (tx) => {
        const existing = await tx
          .select({ role: socialGroupMembers.role })
          .from(socialGroupMembers)
          .where(
            and(
              eq(socialGroupMembers.groupId, group.id),
              eq(socialGroupMembers.profileId, profile.id),
            ),
          )
          .limit(1);
        if (!existing[0]) return false;
        // Owner leaving promotes the oldest admin (else oldest member) —
        // a space must never be left ownerless (settings would brick).
        if (existing[0].role === "owner") {
          const heir = await tx
            .select({
              profileId: socialGroupMembers.profileId,
              role: socialGroupMembers.role,
            })
            .from(socialGroupMembers)
            .where(
              and(
                eq(socialGroupMembers.groupId, group.id),
                sql`${socialGroupMembers.profileId} <> ${profile.id}`,
              ),
            )
            .orderBy(
              sql`CASE ${socialGroupMembers.role} WHEN 'admin' THEN 0 ELSE 1 END`,
              socialGroupMembers.createdAt,
            )
            .limit(1);
          if (heir[0]) {
            await tx
              .update(socialGroupMembers)
              .set({ role: "owner" })
              .where(
                and(
                  eq(socialGroupMembers.groupId, group.id),
                  eq(socialGroupMembers.profileId, heir[0].profileId),
                ),
              );
          }
        }
        const deleted = await tx
          .delete(socialGroupMembers)
          .where(
            and(
              eq(socialGroupMembers.groupId, group.id),
              eq(socialGroupMembers.profileId, profile.id),
            ),
          )
          .returning();
        if (deleted[0]) {
          await tx
            .update(socialGroups)
            .set({ memberCount: sql`GREATEST(${socialGroups.memberCount} - 1, 0)` })
            .where(eq(socialGroups.id, group.id));
        }
        return !!deleted[0];
      });
      return res.json({ success: true, left: result });
    } catch (error) {
      return next(error);
    }
  },
);

// PATCH /api/hub/social/groups/:slug { name?, description?, avatarUrl? } —
// space settings. Owner/admin only. Null clears description/avatar.
router.patch(
  "/groups/:slug",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      const role = await groupRoleOf(profile.id, group.id);
      if (!canManageSpace(role)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const patch = {};
      if (req.body?.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name || name.length > 120) {
          return res.status(400).json({ success: false, error: "Name (1-120 chars) is required." });
        }
        patch.name = name;
      }
      if (req.body?.description !== undefined) {
        const d = String(req.body.description ?? "").trim().slice(0, 500);
        patch.description = d || null;
      }
      if (req.body?.avatarUrl !== undefined) {
        const a = String(req.body.avatarUrl ?? "").trim().slice(0, 500);
        patch.avatarUrl = a || null;
      }
      if (req.body?.visibility !== undefined) {
        const v = String(req.body.visibility ?? "").trim();
        if (!["public", "private"].includes(v)) {
          return res.status(400).json({ success: false, error: "visibility must be public or private." });
        }
        patch.visibility = v;
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ success: false, error: "Nothing to update." });
      }
      const [updated] = await db
        .update(socialGroups)
        .set(patch)
        .where(eq(socialGroups.id, group.id))
        .returning();
      return res.json({ success: true, group: { ...mapGroup(updated), isMember: true, myRole: role } });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/groups/:slug — owner only. Posts keep their bodies
// but detach (group_slug NULL) so feeds never 404 on a deleted space.
router.delete(
  "/groups/:slug",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      const role = await groupRoleOf(profile.id, group.id);
      if (role !== "owner") {
        return res.status(403).json({ success: false, error: "Owner only." });
      }
      await db.transaction(async (tx) => {
        await tx
          .update(socialPosts)
          .set({ groupSlug: null })
          .where(eq(socialPosts.groupSlug, group.slug));
        await tx.delete(socialGroups).where(eq(socialGroups.id, group.id));
      });
      return res.json({ success: true, deleted: group.slug });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/groups/:slug/members?limit= — members-only roster,
// owners/admins first. Roles visible to fellow members (needed for UI badges).
router.get("/groups/:slug/members", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const groups = await db
      .select()
      .from(socialGroups)
      .where(eq(socialGroups.slug, String(req.params.slug)))
      .limit(1);
    const group = groups[0];
    if (!group) return res.status(404).json({ success: false, error: "No such group." });
    const selfRole = await groupRoleOf(profile.id, group.id);
    if (!selfRole) {
      return res.status(403).json({ success: false, error: "Members only." });
    }
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
    const rows = await db
      .select({
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        role: socialGroupMembers.role,
        joinedAt: socialGroupMembers.createdAt,
      })
      .from(socialGroupMembers)
      .innerJoin(platformProfiles, eq(platformProfiles.id, socialGroupMembers.profileId))
      .where(eq(socialGroupMembers.groupId, group.id))
      .orderBy(socialGroupMembers.createdAt)
      .limit(limit);
    const rank = { owner: 0, admin: 1, member: 2 };
    rows.sort((a, b) => (rank[a.role] ?? 9) - (rank[b.role] ?? 9));
    return res.json({
      success: true,
      members: rows.map((r) => ({
        username: r.username,
        displayName: r.displayName || "",
        avatarUrl: r.avatarUrl || "",
        role: r.role,
        joinedAt: r.joinedAt?.toISOString?.() ?? r.joinedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/groups/:slug/members/:username — kick.
// Owner/admin; never the owner, never self (self uses /leave).
router.delete(
  "/groups/:slug/members/:username",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      const selfRole = await groupRoleOf(profile.id, group.id);
      if (!canManageSpace(selfRole)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      if (!targets[0]) return res.status(404).json({ success: false, error: "No such user." });
      if (targets[0].id === profile.id) {
        return res.status(400).json({ success: false, error: "Use leave instead." });
      }
      const targetRole = await groupRoleOf(targets[0].id, group.id);
      if (!targetRole) return res.status(404).json({ success: false, error: "Not a member." });
      if (targetRole === "owner") {
        return res.status(403).json({ success: false, error: "Cannot remove the owner." });
      }
      if (targetRole === "admin" && selfRole !== "owner") {
        return res.status(403).json({ success: false, error: "Owner only." });
      }
      await db.transaction(async (tx) => {
        await tx
          .delete(socialGroupMembers)
          .where(
            and(
              eq(socialGroupMembers.groupId, group.id),
              eq(socialGroupMembers.profileId, targets[0].id),
            ),
          );
        await tx
          .update(socialGroups)
          .set({ memberCount: sql`GREATEST(${socialGroups.memberCount} - 1, 0)` })
          .where(eq(socialGroups.id, group.id));
      });
      return res.json({ success: true, kicked: String(req.params.username) });
    } catch (error) {
      return next(error);
    }
  },
);

// PATCH /api/hub/social/groups/:slug/members/:username { role: admin|member } —
// owner only. Ownership itself is never transferred here (delete + recreate
// instead — explicit, auditable, no accidental lockout).
router.patch(
  "/groups/:slug/members/:username",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const role = String(req.body?.role || "");
      if (role !== "admin" && role !== "member") {
        return res.status(400).json({ success: false, error: "Role must be admin or member." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      const selfRole = await groupRoleOf(profile.id, group.id);
      if (selfRole !== "owner") {
        return res.status(403).json({ success: false, error: "Owner only." });
      }
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      if (!targets[0] || targets[0].id === profile.id) {
        return res.status(404).json({ success: false, error: "Not a member." });
      }
      const targetRole = await groupRoleOf(targets[0].id, group.id);
      if (!targetRole || targetRole === "owner") {
        return res.status(404).json({ success: false, error: "Not a member." });
      }
      await db
        .update(socialGroupMembers)
        .set({ role })
        .where(
          and(
            eq(socialGroupMembers.groupId, group.id),
            eq(socialGroupMembers.profileId, targets[0].id),
          ),
        );
      return res.json({ success: true, username: String(req.params.username), role });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/groups/:slug/members { username } — owner/admin
// direct add. The private-group add path (no join-by-slug): invite links
// still work, this is the explicit "bring X in" action.
router.post(
  "/groups/:slug/members",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const username = String(req.body?.username || "").trim().replace(/^@/, "");
      if (!username || username.length > 60) {
        return res.status(400).json({ success: false, error: "Username is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      const selfRole = await groupRoleOf(profile.id, group.id);
      if (!canManageSpace(selfRole)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, username))
        .limit(1);
      if (!targets[0]) return res.status(404).json({ success: false, error: "No such user." });
      const added = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(socialGroupMembers)
          .values({ groupId: group.id, profileId: targets[0].id, role: "member" })
          .onConflictDoNothing()
          .returning();
        if (inserted[0]) {
          await tx
            .update(socialGroups)
            .set({ memberCount: sql`${socialGroups.memberCount} + 1` })
            .where(eq(socialGroups.id, group.id));
        }
        return !!inserted[0];
      });
      logger.info(`[space] member add ${username} -> g:${group.slug} by ${profile.username} (added=${added})`);
      return res.status(added ? 201 : 200).json({ success: true, added, username });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/groups/:slug/invites { ttlSecs? } — owner/admin mints
// a stateless join code (default 7d, max 30d). No DB row, nothing to revoke
// per-code (rotate the secret to kill all).
router.post(
  "/groups/:slug/invites",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, String(req.params.slug)))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      const selfRole = await groupRoleOf(profile.id, group.id);
      if (!canManageSpace(selfRole)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const { code, expiresAt } = mintSpaceInvite("g", group.slug, req.body?.ttlSecs);
      return res.status(201).json({ success: true, code, expiresAt });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/groups/join-by-code { code } — redeem a group invite.
router.post(
  "/groups/join-by-code",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      let invite;
      try {
        invite = verifySpaceInvite(req.body?.code);
      } catch {
        return res.status(400).json({ success: false, error: "Invalid or expired invite." });
      }
      if (invite.kind !== "g") {
        return res.status(400).json({ success: false, error: "Invalid or expired invite." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const groups = await db
        .select()
        .from(socialGroups)
        .where(eq(socialGroups.slug, invite.slug))
        .limit(1);
      const group = groups[0];
      if (!group) return res.status(404).json({ success: false, error: "No such group." });
      if (await activeBanRow("groups", group.id, profile.id)) {
        return res.status(403).json({ success: false, error: "You are banned from this group." });
      }
      const result = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(socialGroupMembers)
          .values({ groupId: group.id, profileId: profile.id, role: "member" })
          .onConflictDoNothing()
          .returning();
        if (inserted[0]) {
          await tx
            .update(socialGroups)
            .set({ memberCount: sql`${socialGroups.memberCount} + 1` })
            .where(eq(socialGroups.id, group.id));
        }
        return !!inserted[0];
      });
      return res.json({ success: true, joined: result, slug: group.slug });
    } catch (error) {
      return next(error);
    }
  },
);

// ══════════════════════════════════════════════════════════════════════
// ─── Discord-style discussion rooms (backend only; UI later) ────────────
// Room refs use `r:{uuid}` in social_room_messages (same thread/read/
// reaction plumbing as g:/c:). Membership = parent group membership.
// The invite surface (si.g.… join-by-code / direct join) is the single
// way in — no per-room membership exists.

const GROUP_ROOM_SLUG_RE = /^[a-z0-9-]{1,60}$/;

async function groupRoomAdmin(profile, slug) {
  const cleanSlug = String(slug || "").toLowerCase().trim();
  let groupRows = await db
    .select({ id: socialGroups.id, visibility: socialGroups.visibility, createdBy: socialGroups.createdBy })
    .from(socialGroups)
    .where(eq(socialGroups.slug, cleanSlug))
    .limit(1);

  const channelRows = await db
    .select({ id: socialChannels.id, name: socialChannels.name, createdBy: socialChannels.createdBy })
    .from(socialChannels)
    .where(eq(socialChannels.slug, cleanSlug))
    .limit(1);

  let isChannelAdmin = false;
  if (channelRows[0]) {
    const channelMember = await db
      .select({ role: socialChannelMembers.role })
      .from(socialChannelMembers)
      .where(and(eq(socialChannelMembers.channelId, channelRows[0].id), eq(socialChannelMembers.profileId, profile.id)))
      .limit(1);
    isChannelAdmin = String(channelRows[0].createdBy) === String(profile.id) || channelMember[0]?.role === "owner" || channelMember[0]?.role === "admin";
  }

  if (!groupRows[0]) {
    if (channelRows[0]) {
      if (!isChannelAdmin) return { status: 403, error: "Moderators only." };

      const [newGroup] = await db
        .insert(socialGroups)
        .values({
          slug: cleanSlug,
          name: channelRows[0].name,
          createdBy: profile.id,
          memberCount: 1,
        })
        .onConflictDoNothing()
        .returning();

      if (newGroup) {
        await db
          .insert(socialGroupMembers)
          .values({
            groupId: newGroup.id,
            profileId: profile.id,
            role: "owner",
          })
          .onConflictDoNothing();
        return { groupId: newGroup.id };
      }

      groupRows = await db
        .select({ id: socialGroups.id, visibility: socialGroups.visibility, createdBy: socialGroups.createdBy })
        .from(socialGroups)
        .where(eq(socialGroups.slug, cleanSlug))
        .limit(1);
    }
  }

  if (!groupRows[0]) return { status: 404, error: "No such group or channel." };
  const isCreator = String(groupRows[0].createdBy) === String(profile.id);
  const memberRows = await db
    .select({ role: socialGroupMembers.role })
    .from(socialGroupMembers)
    .where(and(eq(socialGroupMembers.groupId, groupRows[0].id), eq(socialGroupMembers.profileId, profile.id)))
    .limit(1);
  const role = memberRows[0]?.role;
  if (!isCreator && role !== "owner" && role !== "admin" && !isChannelAdmin) {
    return { status: 403, error: "Moderators only." };
  }
  return { groupId: groupRows[0].id };
}

// GET /api/hub/social/groups/:slug/rooms — full room list; members only.
router.get("/groups/:slug/rooms", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const slug = String(req.params.slug || "").toLowerCase();
    const groupRows = await db
      .select({ id: socialGroups.id })
      .from(socialGroups)
      .where(eq(socialGroups.slug, slug))
      .limit(1);
    if (!groupRows[0]) return res.status(404).json({ success: false, error: "No such group." });
    const member = await db
      .select({ n: sql`1` })
      .from(socialGroupMembers)
      .where(and(eq(socialGroupMembers.groupId, groupRows[0].id), eq(socialGroupMembers.profileId, profile.id)))
      .limit(1);
    if (!member[0]) return res.status(403).json({ success: false, error: "Members only." });
    const roomRows = await db
      .select()
      .from(socialGroupRooms)
      .where(eq(socialGroupRooms.groupId, groupRows[0].id))
      .orderBy(socialGroupRooms.createdAt);
    return res.json({
      success: true,
      rooms: roomRows.map((r) => ({
        id: r.id,
        room: `r:${r.id}`,
        slug: r.slug,
        name: r.name,
        createdAt: r.createdAt?.toISOString?.() ?? null,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/groups/:slug/rooms { name, slug? } — owner/admin.
router.post("/groups/:slug/rooms", socialAuth, postLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const gate = await groupRoomAdmin(profile, req.params.slug);
    if (gate.error) return res.status(gate.status).json({ success: false, error: gate.error });
    const name = String(req.body?.name || "").trim().slice(0, 60);
    if (!name) return res.status(400).json({ success: false, error: "Name (1-60 chars) is required." });
    const raw = String(req.body?.slug || "").toLowerCase().trim();
    const roomSlug = raw ? raw.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) : "";
    if (!GROUP_ROOM_SLUG_RE.test(roomSlug)) {
      return res.status(400).json({ success: false, error: "Invalid room slug." });
    }
    try {
      const rows = await db
        .insert(socialGroupRooms)
        .values({ groupId: gate.groupId, slug: roomSlug, name, createdBy: profile.id })
        .returning();
      return res.status(201).json({ success: true, room: { id: rows[0].id, room: `r:${rows[0].id}`, slug: rows[0].slug, name: rows[0].name } });
    } catch (error) {
      if (error?.code === "23505") {
        return res.status(409).json({ success: false, error: "That room slug is taken." });
      }
      throw error;
    }
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/hub/social/groups/:slug/rooms/:roomId { name } — owner/admin.
router.patch("/groups/:slug/rooms/:roomId", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const gate = await groupRoomAdmin(profile, req.params.slug);
    if (gate.error) return res.status(gate.status).json({ success: false, error: gate.error });
    const name = String(req.body?.name || "").trim().slice(0, 60);
    if (!name) return res.status(400).json({ success: false, error: "Name (1-60 chars) is required." });
    const rows = await db
      .update(socialGroupRooms)
      .set({ name })
      .where(and(eq(socialGroupRooms.id, String(req.params.roomId)), eq(socialGroupRooms.groupId, gate.groupId)))
      .returning();
    if (!rows[0]) return res.status(404).json({ success: false, error: "No such room." });
    await invalidateRoomCaches(`r:${rows[0].id}`);
    return res.json({ success: true, room: { id: rows[0].id, room: `r:${rows[0].id}`, slug: rows[0].slug, name: rows[0].name } });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/groups/:slug/rooms/:roomId — owner/admin.
// Room row + every message inside go; media is torn off storage; caches
// invalidate (REST + Rust `rt:room:` families).
router.delete("/groups/:slug/rooms/:roomId", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const gate = await groupRoomAdmin(profile, req.params.slug);
    if (gate.error) return res.status(gate.status).json({ success: false, error: gate.error });
    const roomRows = await db
      .select()
      .from(socialGroupRooms)
      .where(and(eq(socialGroupRooms.id, String(req.params.roomId)), eq(socialGroupRooms.groupId, gate.groupId)))
      .limit(1);
    if (!roomRows[0]) return res.status(404).json({ success: false, error: "No such room." });
    const room = `r:${roomRows[0].id}`;
    const media = await db
      .select({ url: socialRoomMessages.url, thumbUrl: socialRoomMessages.thumbUrl })
      .from(socialRoomMessages)
      .where(eq(socialRoomMessages.room, room));
    await db.delete(socialRoomMessages).where(eq(socialRoomMessages.room, room));
    await db.delete(socialGroupRooms).where(eq(socialGroupRooms.id, roomRows[0].id));
    await purgeMediaUrls(media.flatMap((m) => [m.url, m.thumbUrl]));
    await invalidateRoomCaches(room);
    return res.json({ success: true, deletedRoom: room });
  } catch (error) {
    return next(error);
  }
});

// ROOM CHATS (Telegram-parity group threads + channel broadcast threads)
// roomId = "g:{slug}" | "c:{slug}" | "r:{room uuid}" (discussion room,
// Discord-parity sub-room inside a group — see social_group_rooms). One
// row serves every member; fan-out is per member (ws + outbox), writes
// stay on `db` (PgBouncer tx pool).
// Read receipts/unread counters for rooms: NOT yet (DM parity later —
// threads converge on open; pushes are presence-gated).
// ══════════════════════════════════════════════════════════════════════

const ROOM_REF_RE = /^([gcr]):([a-z0-9-]{1,60})$/;
const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function parseRoomRef(room) {
  const m = ROOM_REF_RE.exec(String(room || ""));
  if (!m) return null;
  if (m[1] === "r" && !UUID_V4_RE.test(m[2])) return null;
  return { kind: m[1], slug: m[2] };
}

/**
 * Membership + broadcast gate. Returns
 * { ok:false, status, error } or
 * { ok:true, room, kind, slug, members, role, name, avatarUrl }.
 * `posting` gate: groups & discussion rooms — any member; channels —
 * owner/admin ONLY. For r: rooms `slug` is the parent group slug.
 */
async function roomGate(profileOrUserId, roomRef, posting) {
  let profileId = profileOrUserId;
  if (profileOrUserId) {
    const profRow = await db
      .select({ id: platformProfiles.id })
      .from(platformProfiles)
      .where(or(eq(platformProfiles.id, profileOrUserId), eq(platformProfiles.userId, profileOrUserId)))
      .limit(1);
    if (profRow[0]) {
      profileId = profRow[0].id;
    }
  }
  const ref = parseRoomRef(roomRef);
  if (!ref) return { ok: false, status: 400, error: "Invalid room." };
  if (ref.kind === "r") {
    let roomRow;
    try {
      roomRow = (
        await db
          .select({
            id: socialGroupRooms.id,
            groupId: socialGroupRooms.groupId,
            grpSlug: socialGroups.slug,
            grpName: socialGroups.name,
            name: socialGroupRooms.name,
            grpUserPerms: socialGroups.userPerms,
            grpSlowMode: socialGroups.slowModeSeconds,
            grpWelcome: socialGroups.welcomeMessage,
            grpLiveActive: socialGroups.liveActive,
            grpLiveTitle: socialGroups.liveTitle,
            grpLiveStartedAt: socialGroups.liveStartedAt,
            grpLiveBy: socialGroups.liveBy,
          })
          .from(socialGroupRooms)
          .innerJoin(socialGroups, eq(socialGroups.id, socialGroupRooms.groupId))
          .where(eq(socialGroupRooms.id, ref.slug))
          .limit(1)
      )[0];
    } catch {
      /* malformed uuid → 404 below */
    }
    if (!roomRow) return { ok: false, status: 404, error: "No such room." };
    const memberRows = await db
      .select({
        profileId: socialGroupMembers.profileId,
        role: socialGroupMembers.role,
        roleSlug: socialGroupMembers.roleSlug,
        tag: socialGroupMembers.tag,
      })
      .from(socialGroupMembers)
      .where(eq(socialGroupMembers.groupId, roomRow.groupId));
    const mine = memberRows.find((r) => r.profileId === profileId);
    if (!mine) return { ok: false, status: 403, error: "Members only." };
    const rights = await resolveSpaceRights("groups", roomRow.groupId, roomRow.grpUserPerms, mine);
    return {
      ok: true,
      room: `r:${roomRow.id}`,
      kind: "group-room",
      slug: roomRow.grpSlug,
      members: memberRows.map((r) => r.profileId),
      role: mine.role,
      rights,
      slowModeSeconds: roomRow.grpSlowMode,
      welcome: roomRow.grpWelcome,
      live: {
        active: roomRow.grpLiveActive,
        title: roomRow.grpLiveTitle || "",
        by: roomRow.grpLiveBy || "",
        startedAt: roomRow.grpLiveStartedAt?.toISOString?.() ?? roomRow.grpLiveStartedAt ?? null,
      },
      name: roomRow.grpName && roomRow.name ? `${roomRow.grpName} — ${roomRow.name}` : roomRow.name,
      avatarUrl: "",
    };
  }
  const isGroup = ref.kind === "g";
  const metaRows = await db
    .select(
      isGroup
        ? {
            id: socialGroups.id,
            name: socialGroups.name,
            avatarUrl: socialGroups.avatarUrl,
            memberCount: socialGroups.memberCount,
            userPerms: socialGroups.userPerms,
            slowModeSeconds: socialGroups.slowModeSeconds,
            welcomeMessage: socialGroups.welcomeMessage,
            liveActive: socialGroups.liveActive,
            liveTitle: socialGroups.liveTitle,
            liveStartedAt: socialGroups.liveStartedAt,
            liveBy: socialGroups.liveBy,
          }
        : {
            id: socialChannels.id,
            name: socialChannels.name,
            avatarUrl: socialChannels.avatarUrl,
            memberCount: socialChannels.subscriberCount,
            userPerms: socialChannels.userPerms,
            slowModeSeconds: socialChannels.slowModeSeconds,
            welcomeMessage: socialChannels.welcomeMessage,
            liveActive: socialChannels.liveActive,
            liveTitle: socialChannels.liveTitle,
            liveStartedAt: socialChannels.liveStartedAt,
            liveBy: socialChannels.liveBy,
          },
    )
    .from(isGroup ? socialGroups : socialChannels)
    .where(eq((isGroup ? socialGroups : socialChannels).slug, ref.slug))
    .limit(1);
  const meta = metaRows[0];
  if (!meta) return { ok: false, status: 404, error: "No such room." };
  const memberQuery = isGroup ? socialGroupMembers : socialChannelMembers;
  const memberRows = await db
    .select({
      profileId: memberQuery.profileId,
      role: memberQuery.role,
      roleSlug: memberQuery.roleSlug,
      tag: memberQuery.tag,
    })
    .from(memberQuery)
    .where(isGroup
      ? eq(socialGroupMembers.groupId, meta.id)
      : eq(socialChannelMembers.channelId, meta.id));
  const mine = memberRows.find((r) => r.profileId === profileId);
  if (!mine) return { ok: false, status: 403, error: isGroup ? "Members only." : "Subscribers only." };
  const rights = await resolveSpaceRights(isGroup ? "groups" : "channels", meta.id, meta.userPerms, mine);
  return {
    ok: true,
    room: `${ref.kind}:${ref.slug}`,
    kind: isGroup ? "group" : "channel",
    slug: ref.slug,
    members: memberRows.map((r) => r.profileId),
    role: mine.role,
    tag: mine.tag || "",
    rights,
    slowModeSeconds: meta.slowModeSeconds,
    welcome: meta.welcomeMessage,
    live: {
      active: meta.liveActive,
      title: meta.liveTitle || "",
      by: meta.liveBy || "",
      startedAt: meta.liveStartedAt?.toISOString?.() ?? meta.liveStartedAt ?? null,
    },
    name: meta.name,
    avatarUrl: meta.avatarUrl || "",
  };
}

/** Page mapper: rows carry reactions arrays; viewer→ "me"/"them". Async:
 * message media (url/thumbUrl) is presigned on the way out. */
async function mapRoomPage(rows, viewerId, reactions) {
  const byMsg = new Map(reactions.map((r) => [r.messageId, r.list]));
  const out = [];
  for (const r of rows) {
    const signed = await signedMedia(r);
    out.push({
      id: r.id,
      senderId: r.senderId === viewerId ? "me" : "them",
      senderProfileId: r.senderId,
      senderUsername: r.senderUsername || "",
      body: r.body,
      url: signed.url,
      thumbUrl: signed.thumbUrl,
      spoiler: !!r.spoiler,
      edited: !!r.editedAt,
      durationMs: r.durationMs ?? 0,
      reactions: byMsg.get(r.id) ?? [],
      createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
      clientId: r.clientId ?? null,
    });
  }
  return out;
}

/** Bounded fan of ReactionEv with viewer-relative `chosen` (mirror of the
 * Rust WS path: ≤24 members get fresh per-member summaries). */
async function fanRoomReaction(room, messageId, members, actorId) {
  const summaryFor = async (profileId) =>
    (
      await db
        .select({
          emoji: socialRoomReactions.emoji,
          count: sql`COUNT(*)::int`,
          chosen: sql`BOOL_OR(${socialRoomReactions.profileId} = ${profileId})`,
        })
        .from(socialRoomReactions)
        .where(eq(socialRoomReactions.messageId, messageId))
        .groupBy(socialRoomReactions.emoji)
        .orderBy(socialRoomReactions.emoji)
    ).map((r) => ({ emoji: r.emoji, count: r.count ?? 0, chosen: !!r.chosen }));
  const targets = members.slice(0, 24);
  for (const memberId of targets) {
    const summary = memberId === actorId ? await summaryFor(actorId) : await summaryFor(memberId);
    await fanRoomFrame({
      memberIds: [memberId],
      kind: "ReactionEv",
      msg: { message_id: messageId, from: "", reactions: summary, room },
    });
  }
}

// GET /api/hub/social/messages/rooms — my room threads (chat list).
// Groups I belong to + channels I subscribe, each with the newest room
// message (one DISTINCT ON sweep — never N+1). Unread counters for rooms
// are NOT computed here yet (DM parity later).
router.get("/messages/rooms", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const groupRows = await db
      .select({
        room: sql`'g:' || ${socialGroups.slug}`,
        name: socialGroups.name,
        avatarUrl: socialGroups.avatarUrl,
        memberCount: socialGroups.memberCount,
        role: socialGroupMembers.role,
      })
      .from(socialGroupMembers)
      .innerJoin(socialGroups, eq(socialGroups.id, socialGroupMembers.groupId))
      .where(eq(socialGroupMembers.profileId, profile.id));
    const channelRows = await db
      .select({
        room: sql`'c:' || ${socialChannels.slug}`,
        name: socialChannels.name,
        avatarUrl: socialChannels.avatarUrl,
        memberCount: socialChannels.subscriberCount,
        role: socialChannelMembers.role,
      })
      .from(socialChannelMembers)
      .innerJoin(socialChannels, eq(socialChannels.id, socialChannelMembers.channelId))
      .where(eq(socialChannelMembers.profileId, profile.id));
    const rooms = [...groupRows, ...channelRows];
    if (groupRows.length) {
      // Discord-style discussion rooms: one entry per r-room of each group
      // I belong to (membership = parent group's membership).
      const roomRows = await db
        .select({
          room: sql`'r:' || ${socialGroupRooms.id}::text`,
          name: socialGroupRooms.name,
          groupName: socialGroups.name,
          parentRoom: sql`'g:' || ${socialGroups.slug}`,
          avatarUrl: socialGroups.avatarUrl,
          memberCount: socialGroups.memberCount,
          role: socialGroupMembers.role,
        })
        .from(socialGroupRooms)
        .innerJoin(socialGroups, eq(socialGroups.id, socialGroupRooms.groupId))
        .innerJoin(socialGroupMembers, eq(socialGroupMembers.groupId, socialGroups.id))
        .where(eq(socialGroupMembers.profileId, profile.id));
      rooms.push(
        ...roomRows.map((r) => ({
          room: r.room,
          name: r.groupName && r.name ? `${r.groupName} — ${r.name}` : r.name,
          avatarUrl: r.avatarUrl || "",
          memberCount: r.memberCount,
          role: r.role,
          kind: "group-room",
          parentRoom: r.parentRoom,
        })),
      );
    }
    if (rooms.length) {
      const ids = rooms.map((r) => r.room);
      // DISTINCT ON per room (SELECT columns outside GROUP BY would be
      // invalid Postgres and 500 the whole room list).
      const latest = await db
        .selectDistinctOn([socialRoomMessages.room], {
          room: socialRoomMessages.room,
          body: socialRoomMessages.body,
          senderUsername: platformProfiles.username,
          senderId: socialRoomMessages.senderId,
          createdAt: socialRoomMessages.createdAt,
        })
        .from(socialRoomMessages)
        .innerJoin(platformProfiles, eq(platformProfiles.id, socialRoomMessages.senderId))
        .where(inArray(socialRoomMessages.room, ids))
        .orderBy(socialRoomMessages.room, desc(socialRoomMessages.createdAt));
      const byRoom = new Map(latest.map((l) => [l.room, l]));
      for (const r of rooms) {
        const l = byRoom.get(r.room);
        r.lastMessage = l ? { body: l.body, senderId: l.senderId, senderUsername: l.senderUsername, createdAt: l.createdAt } : null;
      }
    }
    return res.json({ success: true, rooms });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/messages/room/:room?limit&before — room thread page
// (newest-first fetch, oldest-first response — ThreadPage contract minus
// `typing`, which arrives via TypingEv only).
  router.get("/messages/room/:room", socialAuth, threadReadLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const gate = await roomGate(profile.id, req.params.room, false);
    if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });

    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
    const before = String(req.query.before || "");
    const beforeDate = before ? new Date(before) : null;
    const validBefore = beforeDate && !Number.isNaN(beforeDate.getTime()) ? beforeDate : null;

    // First page cache (15s) — same advisory pattern as the DM thread.
    let page;
    let hasMore;
    if (!validBefore) {
      try {
        const hit = await redisClient.get(socialRoomKey(gate.room, limit));
        if (hit) {
          const parsed = JSON.parse(hit);
          if (Array.isArray(parsed?.messages)) {
            page = parsed.messages.map((m) => ({
              ...m,
              senderId:
                (m.senderProfileId && m.senderProfileId === profile.id) ||
                (profile.username && m.senderUsername === profile.username)
                  ? "me"
                  : "them",
            }));
            hasMore = !!parsed.hasMore;
          }
        }
      } catch {
        /* cache is advisory */
      }
    }
    if (!page) {
      const rows = await db
        .select({
          id: socialRoomMessages.id,
          senderId: socialRoomMessages.senderId,
          senderUsername: platformProfiles.username,
          body: socialRoomMessages.body,
          url: socialRoomMessages.url,
          thumbUrl: socialRoomMessages.thumbUrl,
          spoiler: socialRoomMessages.spoiler,
          editedAt: socialRoomMessages.editedAt,
          durationMs: socialRoomMessages.durationMs,
          clientId: socialRoomMessages.clientId,
          createdAt: socialRoomMessages.createdAt,
        })
        .from(socialRoomMessages)
        .innerJoin(platformProfiles, eq(platformProfiles.id, socialRoomMessages.senderId))
        .where(
          validBefore
            ? and(eq(socialRoomMessages.room, gate.room), sql`${socialRoomMessages.createdAt} < ${validBefore.toISOString()}`)
            : eq(socialRoomMessages.room, gate.room),
        )
        .orderBy(desc(socialRoomMessages.createdAt), desc(socialRoomMessages.id))
        .limit(limit + 1);
      let pageRows = rows;
      hasMore = pageRows.length > limit;
      if (hasMore) pageRows = pageRows.slice(0, limit);
      pageRows.reverse();
      const ids = pageRows.map((r) => r.id);
      const agg = ids.length
        ? await db
            .select({
              messageId: socialRoomReactions.messageId,
              emoji: socialRoomReactions.emoji,
              count: sql`COUNT(*)::int`,
              chosen: sql`BOOL_OR(${socialRoomReactions.profileId} = ${profile.id})`,
            })
            .from(socialRoomReactions)
            .where(inArray(socialRoomReactions.messageId, ids))
            .groupBy(socialRoomReactions.messageId, socialRoomReactions.emoji)
            .orderBy(socialRoomReactions.emoji)
        : [];
      // GROUP BY per (message, emoji) → the mapRoomPage contract.
      const lists = new Map();
      for (const r of agg) {
        if (!lists.has(r.messageId)) lists.set(r.messageId, []);
        lists.get(r.messageId).push({ emoji: r.emoji, count: r.count ?? 0, chosen: !!r.chosen });
      }
      page = await mapRoomPage(
        pageRows,
        profile.id,
        [...lists.entries()].map(([messageId, list]) => ({ messageId, list })),
      );
      if (!validBefore) {
        try {
          await redisClient.setex(socialRoomKey(gate.room, limit), RT_THREAD_TTL_S, JSON.stringify({ messages: page, hasMore }));
        } catch {
          /* cache is advisory */
        }
      }
    }
    // Room settings surface for the client header: pin bar + welcome once
    // (data-driven — roster header renders from the returned fields).
    let roomPin = null;
    try {
      const pinRows = await db
        .select({
          body: socialRoomMessages.body,
          pinnedAt: socialRoomPins.createdAt,
        })
        .from(socialRoomPins)
        .innerJoin(socialRoomMessages, eq(socialRoomMessages.id, socialRoomPins.messageId))
        .where(eq(socialRoomPins.room, gate.room))
        .limit(1);
      if (pinRows[0]) {
        roomPin = {
          body: pinRows[0].body,
          createdAt: pinRows[0].pinnedAt?.toISOString?.() ?? pinRows[0].pinnedAt,
        };
      }
    } catch {
      /* advisory — pin bar degrades to empty */
    }
    return res.json({
      success: true,
      messages: page,
      hasMore: !!hasMore,
      kind: gate.kind,
      name: gate.name,
      role: gate.role,
      tag: gate.tag || "",
      slowModeSeconds: gate.slowModeSeconds || 0,
      welcome: gate.kind === "group-room" ? null : gate.welcome || null,
      pin: roomPin,
      myPerms: {
        admin: gate.rights?.isAdmin ?? false,
        owner: gate.rights?.isOwner ?? false,
        sendText: gate.rights?.can("send_text") ?? false,
        sendMedia: ["send_photo", "send_video", "send_sticker", "send_gif", "send_music", "send_file", "send_voice"]
          .filter((t) => gate.rights?.can(t) ?? false),
        reactions: gate.rights?.can("add_reactions") ?? false,
        pin: gate.rights?.can("pin_messages") ?? false,
        deleteMessages: gate.rights?.isAdmin ?? false,
        uploadStory: gate.rights?.can("manage_story") ?? gate.rights?.isAdmin ?? false,
      },
      live: gate.live || null,
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/messages/room/:room { body, clientId } — room send.
router.post(
  "/messages/room/:room",
  socialAuth,
  dmLimiter.middleware(),
  async (req, res, next) => {
    try {
      const body = String(req.body?.body || "").trim();
      if (!body || body.length > 2000) {
        return res.status(400).json({ success: false, error: "Body (1-2000 chars) is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const gate = await roomGate(profile.id, req.params.room, true);
      if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
      const deny = postingDeniedFor(gate);
      if (deny) return res.status(deny.status).json({ success: false, error: deny.error });
      // Member-permission surface #1: plain text needs send_text.
      if (!gate.rights.can("send_text")) {
        return res.status(403).json({ success: false, error: "You are not allowed to send text here." });
      }
      // Slow mode (members only — admins/owner stay unrestricted).
      if (gate.slowModeSeconds > 0 && !gate.rights.isAdmin) {
        const lastRows = await db
          .select({ createdAt: socialRoomMessages.createdAt })
          .from(socialRoomMessages)
          .where(and(eq(socialRoomMessages.room, gate.room), eq(socialRoomMessages.senderId, profile.id)))
          .orderBy(desc(socialRoomMessages.createdAt))
          .limit(1);
        const remaining = slowModeRemaining(lastRows[0]?.createdAt, gate.slowModeSeconds);
        if (remaining > 0) {
          return res.status(429).json({
            success: false,
            error: `Slow mode on — wait ${remaining}s before sending again.`,
            retryAfter: remaining,
          });
        }
      }

      const rawClientId = req.body?.clientId;
      const clientId =
        typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId)
          ? rawClientId
          : null;
      const durationMs = Math.max(0, Math.min(900_000, Number(req.body?.durationMs) || 0));

      const dedupeWhere = clientId
        ? and(eq(socialRoomMessages.room, gate.room), eq(socialRoomMessages.senderId, profile.id), eq(socialRoomMessages.clientId, clientId))
        : null;
      if (dedupeWhere) {
        const dup = await db.select().from(socialRoomMessages).where(dedupeWhere).limit(1);
        if (dup[0]) {
          return res.json({ success: true, deduped: true, message: (await mapRoomPage([dup[0]], profile.id, []))[0] ?? null });
        }
      }
      let row;
      try {
        const inserted = await db
          .insert(socialRoomMessages)
          .values({ room: gate.room, senderId: profile.id, body, clientId, durationMs })
          .returning();
        row = inserted[0];
      } catch (error) {
        if (error?.code === "23505" && clientId && dedupeWhere) {
          const dup = await db.select().from(socialRoomMessages).where(dedupeWhere).limit(1);
          if (dup[0]) {
          return res.json({ success: true, deduped: true, message: (await mapRoomPage([dup[0]], profile.id, []))[0] ?? null });
          }        }
        throw error;
      }

      const msg = buildRoomMsg({
        id: row.id,
        fromUsername: profile.username,
        room: gate.room,
        body,
        createdAtMs: createdAtMsOf(row.createdAt),
        clientId,
        durationMs,
      });
      const fan = await fanRoomFrame({ memberIds: gate.members.filter((m) => m !== profile.id), msg });
      safely(invalidateRoomCaches(gate.room));
      logger.info(`[room] ${gate.room} send by ${profile.username} fan=${fan.ok}/${fan.total}`);
      return res.status(201).json({
        success: true,
        message: (await mapRoomPage([row], profile.id, []))[0] ?? null,
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/room/:room/:messageId/reactions { emoji } —
// room-scoped PK toggle + ReactionEv fan (bounded per-member summaries).
router.post(
  "/messages/room/:room/:messageId/reactions",
  socialAuth,
  voteLimiter.middleware(),
  async (req, res, next) => {
    try {
      const messageId = String(req.params.messageId);
      if (!/^[0-9a-f-]{36}$/i.test(messageId)) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const emoji = String(req.body?.emoji || "");
      if (!isValidReactionEmoji(emoji)) {
        return res.status(400).json({ success: false, error: "Invalid emoji." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const gate = await roomGate(profile.id, req.params.room, false);
      if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
      // Member-permission surface #2: reactions toggle is perm-gated.
      if (!gate.rights.can("add_reactions")) {
        return res.status(403).json({ success: false, error: "Reactions are off for you here." });
      }
      const scope = await db
        .select({ id: socialRoomMessages.id })
        .from(socialRoomMessages)
        .where(and(eq(socialRoomMessages.id, messageId), eq(socialRoomMessages.room, gate.room)))
        .limit(1);
      if (!scope[0]) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const clean = emoji.trim();
      const deleted = await db
        .delete(socialRoomReactions)
        .where(and(
          eq(socialRoomReactions.messageId, messageId),
          eq(socialRoomReactions.profileId, profile.id),
          eq(socialRoomReactions.emoji, clean),
        ))
        .returning({ emoji: socialRoomReactions.emoji });
      const reacted = deleted.length === 0;
      if (reacted) {
        await db.insert(socialRoomReactions).values({ messageId, profileId: profile.id, emoji: clean });
      }
      safely(invalidateRoomCaches(gate.room));
      await fanRoomReaction(gate.room, messageId, gate.members, profile.id);
      const mine = await db
        .select({
          emoji: socialRoomReactions.emoji,
          count: sql`COUNT(*)::int`,
          chosen: sql`BOOL_OR(${socialRoomReactions.profileId} = ${profile.id})`,
        })
        .from(socialRoomReactions)
        .where(eq(socialRoomReactions.messageId, messageId))
        .groupBy(socialRoomReactions.emoji)
        .orderBy(socialRoomReactions.emoji);
      return res.json({
        success: true,
        reacted,
        reactions: mine.map((r) => ({ emoji: r.emoji, count: r.count ?? 0, chosen: !!r.chosen })),
      });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/messages/room/:room/:messageId — sender deletes own
// message; space owner/admin may moderate ANY message in their room/channel.
// Media objects are purged (original + thumb) so deletions are real digests.
router.delete(
  "/messages/room/:room/:messageId",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const gate = await roomGate(profile.id, req.params.room, false);
      if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });

      const deleted = await db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(socialRoomMessages)
          .where(
            and(
              eq(socialRoomMessages.id, String(req.params.messageId)),
              eq(socialRoomMessages.room, gate.room),
            ),
          )
          .limit(1)
          .for("update");
        const row = rows[0];
        if (!row) return null;
        if (row.senderId !== profile.id && !canManageSpace(gate.role)) {
          return null;
        }
        await tx.delete(socialRoomMessages).where(eq(socialRoomMessages.id, row.id));
        return row;
      });
      if (!deleted) {
        return res.status(gate.role && canManageSpace(gate.role) ? 404 : 403)
          .json({ success: false, error: "Message not found or not yours to delete." });
      }
      void purgeMediaUrls([deleted.url, deleted.thumbUrl]);
      safely(invalidateRoomCaches(gate.room));
      logger.info(
        `[room] ${gate.room} msg delete ${deleted.id} by ${profile.username} (moderator=${canManageSpace(gate.role)})`,
      );
      return res.json({ success: true, deleted: String(req.params.messageId) });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/room/:room/media — immediate-send media in
// rooms (multipart: file + kind=voice|photo|audio + caption/durationMs/
// spoiler/clientId). Same contract as the DM photo/audio routes: row created
// in-request, grouped fan to members, rooms gate (channels: owner/admin only).
router.post(
  "/messages/room/:room/media",
  socialAuth,
  dmLimiter.middleware(),
  (req, res, next) => {
    messageMediaUpload.single("file")(req, res, async (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ success: false, error: "Media is too big (audio 30MB, photo/file 8MB)." });
        }
        return next(err);
      }
      try {
        const profile = await ownProfileOr409(req, res);
        if (!profile) return;
        const file = req.file;
        if (!file?.buffer?.length) {
          return res.status(400).json({ success: false, error: "No file uploaded." });
        }
        const kind = String(req.body?.kind || "photo");
        if (!["photo", "audio", "file"].includes(kind)) {
          return res.status(400).json({ success: false, error: "kind must be photo, audio or file." });
        }
        // Media posts ride the SAME channel broadcast gate as text: subscribers
        // read, owner/admin broadcast. Groups allow every member.
        const gate = await roomGate(profile.id, req.params.room, true);
        if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
        const deny = postingDeniedFor(gate);
        if (deny) return res.status(deny.status).json({ success: false, error: deny.error });
        const requiredPerm = kind === "audio" ? "send_voice" : kind === "file" ? "send_file" : "send_photo";
        if (!gate.rights.isOwner && !gate.rights.isAdmin && !gate.rights.can(requiredPerm)) {
          return res.status(403).json({ success: false, error: `You are not allowed to send ${kind} here.` });
        }

        const caption = String(req.body?.caption || "").trim().slice(0, 2000);
        const spoiler = String(req.body?.spoiler || "") === "true";
        const durationMs = Math.max(0, Math.min(900_000, Number(req.body?.durationMs) || 0));
        const rawClientId = req.body?.clientId;
        const clientId =
          typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId)
            ? rawClientId
            : null;

        const mapRoomOutbound = async (r) => (await mapRoomPage([r], profile.id, []))[0] ?? null;

        // Idempotency: same clientId probe BEFORE the expensive upload.
        if (clientId) {
          const dup = await db
            .select()
            .from(socialRoomMessages)
            .where(
              and(
                eq(socialRoomMessages.room, gate.room),
                eq(socialRoomMessages.senderId, profile.id),
                eq(socialRoomMessages.clientId, clientId),
              ),
            )
            .limit(1);
          if (dup[0]) {
            safely(invalidateRoomCaches(gate.room));
            return res.json({ success: true, deduped: true, message: await mapRoomOutbound(dup[0]) });
          }
        }

        let stored;
        try {
          stored =
            kind === "audio"
              ? await storeMessageAudio(file.buffer, file.originalname, file.mimetype)
              : kind === "file"
                ? await storeMessageFile(file.buffer, file.originalname, file.mimetype)
                : await storeMessagePhoto(file.buffer, file.originalname, file.mimetype);
        } catch (error) {
          return res.status(400).json({ success: false, error: error?.message || "Upload failed." });
        }

        let row;
        try {
          const inserted = await db
            .insert(socialRoomMessages)
            .values({
              room: gate.room,
              senderId: profile.id,
              body: caption,
              clientId,
              durationMs,
              spoiler,
              url: stored.url,
              thumbUrl: stored.thumbUrl ?? "",
            })
            .returning();
          row = inserted[0];
        } catch (error) {
          if (error?.code === "23505" && clientId) {
            const dup = await db
              .select()
              .from(socialRoomMessages)
              .where(
                and(
                  eq(socialRoomMessages.room, gate.room),
                  eq(socialRoomMessages.senderId, profile.id),
                  eq(socialRoomMessages.clientId, clientId),
                ),
              )
              .limit(1);
            if (dup[0]) {
              return res.json({ success: true, deduped: true, message: await mapRoomOutbound(dup[0]) });
            }
          }
          throw error;
        }

        // RT frames ride signed URLs too: the outbox replays them for up to
        // 24h, so a 24h presign covers the replay window end-to-end. History
        // pollers get freshly signed URLs from the mapper regardless.
        const frameMedia = await presignMediaPair(stored.url, stored.thumbUrl || "");
        const msg = buildRoomMsg({
          id: row.id,
          fromUsername: profile.username,
          room: gate.room,
          body: caption,
          url: frameMedia.url,
          thumbUrl: frameMedia.thumbUrl,
          spoiler,
          createdAtMs: createdAtMsOf(row.createdAt),
          clientId,
          durationMs,
        });
        const fan = await fanRoomFrame({
          memberIds: gate.members.filter((m) => m !== profile.id),
          msg,
        });
        safely(invalidateRoomCaches(gate.room));
        safely(trackSocialEvent({ profileId: profile.id, eventType: "dm" }));
        logger.info(`[room] ${gate.room} ${kind} by ${profile.username} fan=${fan.ok}/${fan.total}`);
        return res.status(201).json({ success: true, message: await mapRoomOutbound(row) });
      } catch (error) {
        return next(error);
      }
    });
  },
);

// CHANNELS
// ══════════════════════════════════════════════════════════════════════

// GET /api/hub/social/channels — list all channels (public read).
router.get("/channels", async (_req, res, next) => {
  try {
    // Explore listing: public channels only (see the /groups mirror note).
    const rows = await db
      .select()
      .from(socialChannels)
      .where(eq(socialChannels.visibility, "public"))
      .orderBy(desc(socialChannels.subscriberCount), socialChannels.name);
    return res.json({ success: true, channels: rows.map(mapChannel) });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/channels/:slug — one channel + isSubscribed for viewer.
router.get("/channels/:slug", socialAuthOptional, async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(socialChannels)
      .where(eq(socialChannels.slug, String(req.params.slug)))
      .limit(1);
    const channel = rows[0];
    if (!channel) {
      return res.status(404).json({ success: false, error: "No such channel." });
    }
    let isSubscribed = false;
    let myRole = "";
    const viewer = await optionalViewer(req);
    if (viewer) {
      const profiles = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, viewer))
        .limit(1);
      if (profiles[0]) {
        const membership = await db
          .select({ role: socialChannelMembers.role })
          .from(socialChannelMembers)
          .where(
            and(
              eq(socialChannelMembers.channelId, channel.id),
              eq(socialChannelMembers.profileId, profiles[0].id),
            ),
          )
          .limit(1);
        isSubscribed = !!membership[0];
        myRole = membership[0]?.role ?? "";
      }
    }
    // Private spaces disclose nothing (see the group twin above).
    if (channel.visibility === "private" && !isSubscribed) {
      return res.status(404).json({ success: false, error: "No such channel." });
    }
    return res.json({ success: true, channel: { ...mapChannel(channel), isSubscribed, myRole } });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/channels/:slug/broadcasts — posts in a channel (new sort).
router.get("/channels/:slug/broadcasts", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const result = await grpc.getFeed(
      {
        cursor: typeof req.query.cursor === "string" ? req.query.cursor : undefined,
        limit: req.query.limit ? Number(req.query.limit) : 20,
        sort: "new",
        viewerUsername: viewer ?? undefined,
        channelSlug: String(req.params.slug),
      },
      reqAuth(req),
    );
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/channels { name, slug?, description? } — create + subscribe as owner.
router.post(
  "/channels",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const name = String(req.body?.name || "").trim();
      if (!name || name.length > 120) {
        return res.status(400).json({ success: false, error: "Name (1-120 chars) is required." });
      }
      let slug =
        (typeof req.body?.slug === "string" && req.body.slug.trim()
          ? req.body.slug.trim()
          : name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
        ).slice(0, 60);
      if (!slug) {
        slug = `channel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      }
      const visibility = req.body?.visibility === "private" ? "private" : "public";
      // Private handles are never user-chosen: the slug is the shareable
      // link fragment, so it must be unguessable (and still short).
      if (visibility === "private") slug = randomPrivateSlug();
      const description =
        typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 500) : null;
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;

      // Random private slugs retry on the (astronomically unlikely)
      // collision; user-chosen public slugs surface 409 as before.
      let created = null;
      for (let attempt = 0; attempt < 5 && !created; attempt++) {
        try {
          created = await db.transaction(async (tx) => {
            const rows = await tx
              .insert(socialChannels)
              .values({ name, slug, description, createdBy: profile.id, subscriberCount: 1, visibility })
              .returning();
            const channel = rows[0];
            await tx.insert(socialChannelMembers).values({
              channelId: channel.id,
              profileId: profile.id,
              role: "owner",
            });
            return channel;
          });
        } catch (error) {
          if (error?.code === "23505" && visibility === "private") {
            slug = randomPrivateSlug();
            continue;
          }
          throw error;
        }
      }

      return res.status(201).json({ success: true, channel: { ...mapChannel(created), isSubscribed: true, myRole: "owner" } });
    } catch (error) {
      if (error?.code === "23505") {
        return res.status(409).json({ success: false, error: "That slug is taken." });
      }
      return next(error);
    }
  },
);

// POST /api/hub/social/channels/:slug/subscribe
router.post(
  "/channels/:slug/subscribe",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      if (await activeBanRow("channels", channel.id, profile.id)) {
        return res.status(403).json({ success: false, error: "You are banned from this channel." });
      }
      // Private channels are invite/direct-add only — knowing the slug never
      // grants entry.
      if (channel.visibility === "private") {
        return res.status(403).json({ success: false, error: "This channel is private. You need an invite." });
      }

      const result = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(socialChannelMembers)
          .values({ channelId: channel.id, profileId: profile.id })
          .onConflictDoNothing()
          .returning();
        if (inserted[0]) {
          await tx
            .update(socialChannels)
            .set({ subscriberCount: sql`${socialChannels.subscriberCount} + 1` })
            .where(eq(socialChannels.id, channel.id));
        }
        return !!inserted[0];
      });
      return res.json({ success: true, subscribed: result });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/channels/:slug/unsubscribe
router.post(
  "/channels/:slug/unsubscribe",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });

      const result = await db.transaction(async (tx) => {
        const existing = await tx
          .select({ role: socialChannelMembers.role })
          .from(socialChannelMembers)
          .where(
            and(
              eq(socialChannelMembers.channelId, channel.id),
              eq(socialChannelMembers.profileId, profile.id),
            ),
          )
          .limit(1);
        if (!existing[0]) return false;
        // Owner leaving promotes the oldest admin (else oldest subscriber).
        if (existing[0].role === "owner") {
          const heir = await tx
            .select({
              profileId: socialChannelMembers.profileId,
            })
            .from(socialChannelMembers)
            .where(
              and(
                eq(socialChannelMembers.channelId, channel.id),
                sql`${socialChannelMembers.profileId} <> ${profile.id}`,
              ),
            )
            .orderBy(
              sql`CASE ${socialChannelMembers.role} WHEN 'admin' THEN 0 ELSE 1 END`,
              socialChannelMembers.createdAt,
            )
            .limit(1);
          if (heir[0]) {
            await tx
              .update(socialChannelMembers)
              .set({ role: "owner" })
              .where(
                and(
                  eq(socialChannelMembers.channelId, channel.id),
                  eq(socialChannelMembers.profileId, heir[0].profileId),
                ),
              );
          }
        }
        const deleted = await tx
          .delete(socialChannelMembers)
          .where(
            and(
              eq(socialChannelMembers.channelId, channel.id),
              eq(socialChannelMembers.profileId, profile.id),
            ),
          )
          .returning();
        if (deleted[0]) {
          await tx
            .update(socialChannels)
            .set({ subscriberCount: sql`GREATEST(${socialChannels.subscriberCount} - 1, 0)` })
            .where(eq(socialChannels.id, channel.id));
        }
        return !!deleted[0];
      });
      return res.json({ success: true, unsubscribed: result });
    } catch (error) {
      return next(error);
    }
  },
);

// PATCH /api/hub/social/channels/:slug { name?, description?, avatarUrl? } —
// owner/admin only. Null clears description/avatar.
router.patch(
  "/channels/:slug",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      const role = await channelRoleOf(profile.id, channel.id);
      if (!canManageSpace(role)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const patch = {};
      if (req.body?.name !== undefined) {
        const name = String(req.body.name).trim();
        if (!name || name.length > 120) {
          return res.status(400).json({ success: false, error: "Name (1-120 chars) is required." });
        }
        patch.name = name;
      }
      if (req.body?.description !== undefined) {
        const d = String(req.body.description ?? "").trim().slice(0, 500);
        patch.description = d || null;
      }
      if (req.body?.avatarUrl !== undefined) {
        const a = String(req.body.avatarUrl ?? "").trim().slice(0, 500);
        patch.avatarUrl = a || null;
      }
      if (req.body?.visibility !== undefined) {
        const v = String(req.body.visibility ?? "").trim();
        if (!["public", "private"].includes(v)) {
          return res.status(400).json({ success: false, error: "visibility must be public or private." });
        }
        patch.visibility = v;
      }
      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ success: false, error: "Nothing to update." });
      }
      const [updated] = await db
        .update(socialChannels)
        .set(patch)
        .where(eq(socialChannels.id, channel.id))
        .returning();
      return res.json({ success: true, channel: { ...mapChannel(updated), isSubscribed: true, myRole: role } });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/channels/:slug — owner only. Broadcasts detach
// (channel_slug NULL) so feeds never 404 on a deleted space.
router.delete(
  "/channels/:slug",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      const role = await channelRoleOf(profile.id, channel.id);
      if (role !== "owner") {
        return res.status(403).json({ success: false, error: "Owner only." });
      }
      await db.transaction(async (tx) => {
        await tx
          .update(socialPosts)
          .set({ channelSlug: null })
          .where(eq(socialPosts.channelSlug, channel.slug));
        await tx.delete(socialChannels).where(eq(socialChannels.id, channel.id));
      });
      return res.json({ success: true, deleted: channel.slug });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/channels/:slug/members?limit= — subscribers-only roster.
router.get("/channels/:slug/members", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const channels = await db
      .select()
      .from(socialChannels)
      .where(eq(socialChannels.slug, String(req.params.slug)))
      .limit(1);
    const channel = channels[0];
    if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
    const selfRole = await channelRoleOf(profile.id, channel.id);
    if (!selfRole) {
      return res.status(403).json({ success: false, error: "Subscribers only." });
    }
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
    const rows = await db
      .select({
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        role: socialChannelMembers.role,
        joinedAt: socialChannelMembers.createdAt,
      })
      .from(socialChannelMembers)
      .innerJoin(platformProfiles, eq(platformProfiles.id, socialChannelMembers.profileId))
      .where(eq(socialChannelMembers.channelId, channel.id))
      .orderBy(socialChannelMembers.createdAt)
      .limit(limit);
    const rank = { owner: 0, admin: 1, subscriber: 2 };
    rows.sort((a, b) => (rank[a.role] ?? 9) - (rank[b.role] ?? 9));
    return res.json({
      success: true,
      members: rows.map((r) => ({
        username: r.username,
        displayName: r.displayName || "",
        avatarUrl: r.avatarUrl || "",
        role: r.role,
        joinedAt: r.joinedAt?.toISOString?.() ?? r.joinedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/channels/:slug/members/:username — remove.
// Owner/admin; never the owner, never self (self uses /unsubscribe).
router.delete(
  "/channels/:slug/members/:username",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      const selfRole = await channelRoleOf(profile.id, channel.id);
      if (!canManageSpace(selfRole)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      if (!targets[0]) return res.status(404).json({ success: false, error: "No such user." });
      if (targets[0].id === profile.id) {
        return res.status(400).json({ success: false, error: "Use unsubscribe instead." });
      }
      const targetRole = await channelRoleOf(targets[0].id, channel.id);
      if (!targetRole) return res.status(404).json({ success: false, error: "Not subscribed." });
      if (targetRole === "owner") {
        return res.status(403).json({ success: false, error: "Cannot remove the owner." });
      }
      if (targetRole === "admin" && selfRole !== "owner") {
        return res.status(403).json({ success: false, error: "Owner only." });
      }
      await db.transaction(async (tx) => {
        await tx
          .delete(socialChannelMembers)
          .where(
            and(
              eq(socialChannelMembers.channelId, channel.id),
              eq(socialChannelMembers.profileId, targets[0].id),
            ),
          );
        await tx
          .update(socialChannels)
          .set({ subscriberCount: sql`GREATEST(${socialChannels.subscriberCount} - 1, 0)` })
          .where(eq(socialChannels.id, channel.id));
      });
      return res.json({ success: true, removed: String(req.params.username) });
    } catch (error) {
      return next(error);
    }
  },
);

// PATCH /api/hub/social/channels/:slug/members/:username { role: admin|subscriber } —
// owner only. Ownership itself is never transferred here.
router.patch(
  "/channels/:slug/members/:username",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const role = String(req.body?.role || "");
      if (role !== "admin" && role !== "subscriber") {
        return res.status(400).json({ success: false, error: "Role must be admin or subscriber." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      const selfRole = await channelRoleOf(profile.id, channel.id);
      if (selfRole !== "owner") {
        return res.status(403).json({ success: false, error: "Owner only." });
      }
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      if (!targets[0] || targets[0].id === profile.id) {
        return res.status(404).json({ success: false, error: "Not subscribed." });
      }
      const targetRole = await channelRoleOf(targets[0].id, channel.id);
      if (!targetRole || targetRole === "owner") {
        return res.status(404).json({ success: false, error: "Not subscribed." });
      }
      await db
        .update(socialChannelMembers)
        .set({ role })
        .where(
          and(
            eq(socialChannelMembers.channelId, channel.id),
            eq(socialChannelMembers.profileId, targets[0].id),
          ),
        );
      return res.json({ success: true, username: String(req.params.username), role });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/channels/:slug/members { username } — owner/admin
// direct add (private-channel parity with the groups twin).
router.post(
  "/channels/:slug/members",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const username = String(req.body?.username || "").trim().replace(/^@/, "");
      if (!username || username.length > 60) {
        return res.status(400).json({ success: false, error: "Username is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      const selfRole = await channelRoleOf(profile.id, channel.id);
      if (!canManageSpace(selfRole)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, username))
        .limit(1);
      if (!targets[0]) return res.status(404).json({ success: false, error: "No such user." });
      const added = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(socialChannelMembers)
          .values({ channelId: channel.id, profileId: targets[0].id })
          .onConflictDoNothing()
          .returning();
        if (inserted[0]) {
          await tx
            .update(socialChannels)
            .set({ subscriberCount: sql`${socialChannels.subscriberCount} + 1` })
            .where(eq(socialChannels.id, channel.id));
        }
        return !!inserted[0];
      });
      logger.info(`[space] member add ${username} -> c:${channel.slug} by ${profile.username} (added=${added})`);
      return res.status(added ? 201 : 200).json({ success: true, added, username });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/channels/:slug/invites { ttlSecs? } — owner/admin.
router.post(
  "/channels/:slug/invites",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, String(req.params.slug)))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      const selfRole = await channelRoleOf(profile.id, channel.id);
      if (!canManageSpace(selfRole)) {
        return res.status(403).json({ success: false, error: "Moderators only." });
      }
      const { code, expiresAt } = mintSpaceInvite("c", channel.slug, req.body?.ttlSecs);
      return res.status(201).json({ success: true, code, expiresAt });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/channels/join-by-code { code } — redeem a channel invite.
router.post(
  "/channels/join-by-code",
  socialAuth,
  followLimiter.middleware(),
  async (req, res, next) => {
    try {
      let invite;
      try {
        invite = verifySpaceInvite(req.body?.code);
      } catch {
        return res.status(400).json({ success: false, error: "Invalid or expired invite." });
      }
      if (invite.kind !== "c") {
        return res.status(400).json({ success: false, error: "Invalid or expired invite." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const channels = await db
        .select()
        .from(socialChannels)
        .where(eq(socialChannels.slug, invite.slug))
        .limit(1);
      const channel = channels[0];
      if (!channel) return res.status(404).json({ success: false, error: "No such channel." });
      if (await activeBanRow("channels", channel.id, profile.id)) {
        return res.status(403).json({ success: false, error: "You are banned from this channel." });
      }
      const result = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(socialChannelMembers)
          .values({ channelId: channel.id, profileId: profile.id, role: "subscriber" })
          .onConflictDoNothing()
          .returning();
        if (inserted[0]) {
          await tx
            .update(socialChannels)
            .set({ subscriberCount: sql`${socialChannels.subscriberCount} + 1` })
            .where(eq(socialChannels.id, channel.id));
        }
        return !!inserted[0];
      });
      return res.json({ success: true, subscribed: result, slug: channel.slug });
    } catch (error) {
      return next(error);
    }
  },
);

// ══════════════════════════════════════════════════════════════════════
// SPACE ROLES, PERMISSIONS, SETTINGS, BANS, TAGS, LIVE (Telegram parity)
// ══════════════════════════════════════════════════════════════════════
// Every route below takes :kind ∈ {groups, channels} and reuses the
// permission engine (services/space-permissions.service.js). Owner is
// implicit-full; admins hold the space's admin set (default or custom
// role via socialSpaceRoles); bare members ride the space userPerms.

/** Room media uploader (voice/photo/video/file/… single file, 64MB). */
const roomMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_BYTES, files: 1 },
});

// POST /api/hub/social/messages/room/:room/media — multipart member media
// (kind ∈ space-permissions.MEDIA_KIND_PERMS). Requires the matching
// member permission (send_photo/send_video/send_voice/…).
router.post(
  "/messages/room/:room/media",
  socialAuth,
  dmLimiter.middleware(),
  (req, res, next) => {
    roomMediaUpload.single("file")(req, res, (err) => {
      if (err?.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ success: false, error: "File too large (max 64MB)." });
      }
      return next(err);
    });
  },
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const kind = String(req.body?.kind || "").trim();
      const ref = MEDIA_KIND_PERMS[kind];
      if (!ref || ref.perm === "embed_link") {
        return res.status(400).json({ success: false, error: "Unknown media kind." });
      }
      if (!req.file?.buffer?.length) {
        return res.status(400).json({ success: false, error: "No file uploaded." });
      }
      const gate = await roomGate(profile.id, req.params.room, true);
      if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
      const deny = postingDeniedFor(gate);
      if (deny) return res.status(deny.status).json({ success: false, error: deny.error });
      if (!gate.rights.can(ref.perm)) {
        return res.status(403).json({ success: false, error: `You are not allowed to send ${kind} here.` });
      }
      let mime = req.file.mimetype || "application/octet-stream";
      if (!ref.mimes.includes(mime)) {
        // Sniff still frames; mp4/webm magic bytes win over a lazy declared type.
        if (kind === "video" || kind === "gif") {
          const sniffedVideo = sniffVideoMime(req.file.buffer);
          if (sniffedVideo && ref.mimes.includes(sniffedVideo)) mime = sniffedVideo;
        }
        if (!ref.mimes.includes(mime)) {
          return res.status(400).json({ success: false, error: `Invalid ${kind} file type.` });
        }
      }
      if (ref.maxBytes && req.file.buffer.length > ref.maxBytes) {
        return res.status(413).json({ success: false, error: `${kind} too large.` });
      }
      const stored = await storeUploadPrivate(req.file.buffer, req.file.originalname || `${kind}`, mime, "hub");
      const durationMs = Math.max(0, Math.min(900_000, Number(req.body?.durationMs) || 0));
      const spoiler = req.body?.spoiler === true || req.body?.spoiler === "true";
      const rawClientId = req.body?.clientId;
      const clientId =
        typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId) ? rawClientId : null;
      const inserted = await db
        .insert(socialRoomMessages)
        .values({ room: gate.room, senderId: profile.id, body: String(req.body?.body || "").trim().slice(0, 2000), clientId, url: stored.url, spoiler, durationMs })
        .returning();
      const row = inserted[0];
      const msg = buildRoomMsg({
        id: row.id,
        fromUsername: profile.username,
        room: gate.room,
        body: row.body,
        url: stored.url,
        thumbUrl: stored.url,
        spoiler,
        createdAtMs: createdAtMsOf(row.createdAt),
        clientId,
        durationMs,
      });
      const fan = await fanRoomFrame({ memberIds: gate.members.filter((m) => m !== profile.id), msg });
      safely(invalidateRoomCaches(gate.room));
      logger.info(`[room] ${gate.room} ${kind} send by ${profile.username} fan=${fan.ok}/${fan.total}`);
      return res.status(201).json({
        success: true,
        message: { ...(await mapRoomPage([row], profile.id, []))[0], kind },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/room/:room/pin { messageId } — perm
// pin_messages. One pin per room (PK), DELETE = unpin.
router.post(
  "/messages/room/:room/pin",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const messageId = String(req.body?.messageId || "");
      if (!/^[0-9a-f-]{36}$/i.test(messageId)) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const gate = await roomGate(profile.id, req.params.room, false);
      if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
      if (!gate.rights.can("pin_messages")) {
        return res.status(403).json({ success: false, error: "Pinning is not allowed for you here." });
      }
      const rows = await db
        .select({ id: socialRoomMessages.id })
        .from(socialRoomMessages)
        .where(and(eq(socialRoomMessages.id, messageId), eq(socialRoomMessages.room, gate.room)))
        .limit(1);
      if (!rows[0]) return res.status(404).json({ success: false, error: "Message not found." });
      const pinned = await db
        .insert(socialRoomPins)
        .values({ room: gate.room, messageId, pinnedBy: profile.id })
        .onConflictDoUpdate({
          target: socialRoomPins.room,
          set: { messageId, pinnedBy: profile.id, createdAt: new Date() },
        })
        .returning();
      safely(invalidateRoomCaches(gate.room));
      return res.status(201).json({ success: true, pinned: !!pinned[0] });
    } catch (error) {
      return next(error);
    }
  },
);

router.delete("/messages/room/:room/pin", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const gate = await roomGate(profile.id, req.params.room, false);
    if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
    if (!gate.rights.can("pin_messages")) {
      return res.status(403).json({ success: false, error: "Pinning is not allowed for you here." });
    }
    await db.delete(socialRoomPins).where(eq(socialRoomPins.room, gate.room));
    safely(invalidateRoomCaches(gate.room));
    return res.json({ success: true, pinned: false });
  } catch (error) {
    return next(error);
  }
});

// ── roles CRUD ─────────────────────────────────────────────────────────
// GET /:kind/:slug/roles — member-visible list (name + permission list).
router.get("/:kind/:slug/roles", socialAuth, async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    const rows = await db
      .select({
        id: socialSpaceRoles.id,
        name: socialSpaceRoles.name,
        permissions: socialSpaceRoles.permissions,
      })
      .from(socialSpaceRoles)
      .where(kind === "groups" ? eq(socialSpaceRoles.groupId, space.id) : eq(socialSpaceRoles.channelId, space.id));
    return res.json({ success: true, roles: rows });
  } catch (error) {
    return next(error);
  }
});

// POST /:kind/:slug/roles { name, permissions[] } — perm add_admins.
router.post("/:kind/:slug/roles", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("add_admins")) {
      return res.status(403).json({ success: false, error: "You cannot manage roles here." });
    }
    const name = String(req.body?.name || "").trim();
    if (!name || name.length > 40) {
      return res.status(400).json({ success: false, error: "Role name (1-40 chars) is required." });
    }
    const permissions = normalizePermissionList(req.body?.permissions);
    try {
      const inserted = await db
        .insert(socialSpaceRoles)
        .values(
          kind === "groups"
            ? { groupId: space.id, name, permissions }
            : { channelId: space.id, name, permissions },
        )
        .returning();
      return res.status(201).json({ success: true, role: { id: inserted[0].id, name, permissions } });
    } catch (error) {
      if (error?.code === "23505") {
        return res.status(409).json({ success: false, error: "A role with that name exists." });
      }
      throw error;
    }
  } catch (error) {
    return next(error);
  }
});

// PATCH /:kind/:slug/roles/:roleId { name?, permissions? } — perm add_admins.
router.patch("/:kind/:slug/roles/:roleId", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("add_admins")) {
      return res.status(403).json({ success: false, error: "You cannot manage roles here." });
    }
    const roleId = String(req.params.roleId || "");
    if (!/^[0-9a-f-]{36}$/i.test(roleId)) return res.status(404).json({ success: false, error: "No such role." });
    const scope = kind === "groups" ? eq(socialSpaceRoles.groupId, space.id) : eq(socialSpaceRoles.channelId, space.id);
    const patch = {};
    if (typeof req.body?.name === "string" && req.body.name.trim()) {
      const name = req.body.name.trim();
      if (name.length > 40) return res.status(400).json({ success: false, error: "Role name too long (40 max)." });
      patch.name = name;
    }
    if (Array.isArray(req.body?.permissions) || typeof req.body?.permissions === "string") {
      patch.permissions = normalizePermissionList(req.body.permissions);
    }
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, error: "Nothing to update." });
    }
    const updated = await db
      .update(socialSpaceRoles)
      .set(patch)
      .where(and(eq(socialSpaceRoles.id, roleId), scope))
      .returning();
    if (!updated[0]) return res.status(404).json({ success: false, error: "No such role." });
    return res.json({
      success: true,
      role: { id: updated[0].id, name: updated[0].name, permissions: updated[0].permissions },
    });
  } catch (error) {
    if (error?.code === "23505") {
      return res.status(409).json({ success: false, error: "A role with that name exists." });
    }
    return next(error);
  }
});

// DELETE /:kind/:slug/roles/:roleId — perm add_admins. Members holding
// the role fall back to the default set (roleSlug nulled in-tx).
router.delete("/:kind/:slug/roles/:roleId", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("add_admins")) {
      return res.status(403).json({ success: false, error: "You cannot manage roles here." });
    }
    const roleId = String(req.params.roleId || "");
    if (!/^[0-9a-f-]{36}$/i.test(roleId)) return res.status(404).json({ success: false, error: "No such role." });
    const scope = kind === "groups" ? eq(socialSpaceRoles.groupId, space.id) : eq(socialSpaceRoles.channelId, space.id);
    const memberTable = kind === "groups" ? socialGroupMembers : socialChannelMembers;
    const removed = await db.transaction(async (tx) => {
      const rows = await tx
        .delete(socialSpaceRoles)
        .where(and(eq(socialSpaceRoles.id, roleId), scope))
        .returning({ id: socialSpaceRoles.id });
      if (rows[0]) {
        await tx
          .update(memberTable)
          .set({ roleSlug: null })
          .where(and(
            kind === "groups" ? eq(socialGroupMembers.groupId, space.id) : eq(socialChannelMembers.channelId, space.id),
            eq(memberTable.roleSlug, roleId),
          ));
      }
      return !!rows[0];
    });
    if (!removed) return res.status(404).json({ success: false, error: "No such role." });
    return res.json({ success: true, deleted: true });
  } catch (error) {
    return next(error);
  }
});

// ── member admin surface (role assign + tag + ban) ───────────────────────
// PATCH /:kind/:slug/members/:username { role?, roleSlug?, tag? }
router.patch("/:kind/:slug/members/:username", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    const target = await profileByUsername(req.params.username);
    if (!target) return res.status(404).json({ success: false, error: "No such user." });
    const memberRef = kind === "groups" ? socialGroupMembers : socialChannelMembers;
    const targetRows = await db
      .select({ profileId: memberRef.profileId, role: memberRef.role })
      .from(memberRef)
      .where(
        and(
          kind === "groups" ? eq(socialGroupMembers.groupId, space.id) : eq(socialChannelMembers.channelId, space.id),
          eq(memberRef.profileId, target.id),
        ),
      )
      .limit(1);
    const targetMember = targetRows[0];
    if (!targetMember) return res.status(404).json({ success: false, error: "Not a member." });
    if (targetMember.role === "owner") {
      return res.status(403).json({ success: false, error: "The owner's role is fixed." });
    }

    const memberTable = kind === "groups" ? socialGroupMembers : socialChannelMembers;
    const patch = {};
    if (typeof req.body?.tag === "string") {
      if (!rights.isOwner && !rights.can("edit_tags")) {
        return res.status(403).json({ success: false, error: "You cannot edit member tags here." });
      }
      const tag = req.body.tag.trim().slice(0, 32);
      patch.tag = tag || null;
    }
    const wantsRoleChange = typeof req.body?.role === "string" && req.body.role.trim();
    const wantsRoleSlug = Object.prototype.hasOwnProperty.call(req.body ?? {}, "roleSlug");
    if (wantsRoleChange || wantsRoleSlug) {
      if (!rights.isOwner && !rights.can("add_admins")) {
        return res.status(403).json({ success: false, error: "You cannot manage admins here." });
      }
      if (wantsRoleChange) {
        const nextRole = String(req.body.role).trim();
        const isValid =
          nextRole ===
          (kind === "groups" ? "member" : "subscriber") ||
          nextRole === "admin";
        if (!isValid) {
          return res.status(400).json({
            success: false,
            error: `role must be "admin" or "${kind === "groups" ? "member" : "subscriber"}".`,
          });
        }
        patch.role = nextRole;
        if (nextRole !== "admin") patch.roleSlug = null;
      }
      if (wantsRoleSlug) {
        const raw = req.body.roleSlug;
        if (raw === null || raw === "") {
          patch.roleSlug = null;
        } else {
          const clean = String(raw);
          if (!/^[0-9a-f-]{36}$/i.test(clean)) {
            return res.status(400).json({ success: false, error: "roleSlug must be a role id or null." });
          }
          const rows = await db
            .select({ id: socialSpaceRoles.id })
            .from(socialSpaceRoles)
            .where(
              and(
                eq(socialSpaceRoles.id, clean),
                kind === "groups"
                  ? eq(socialSpaceRoles.groupId, space.id)
                  : eq(socialSpaceRoles.channelId, space.id),
              ),
            )
            .limit(1);
          if (!rows[0]) return res.status(404).json({ success: false, error: "No such role." });
          if (patch.role !== "admin" && targetMember.role !== "admin") {
            patch.role = "admin";
          }
          patch.roleSlug = clean;
        }
      }
    }
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, error: "Nothing to update." });
    }
    const updated = await db
      .update(memberTable)
      .set(patch)
      .where(
        and(
          kind === "groups" ? eq(socialGroupMembers.groupId, space.id) : eq(socialChannelMembers.channelId, space.id),
          eq(memberTable.profileId, target.id),
        ),
      )
      .returning({ role: memberTable.role, roleSlug: memberTable.roleSlug, tag: memberTable.tag });
    return res.json({
      success: true,
      member: { username: target.username, ...updated[0] },
    });
  } catch (error) {
    return next(error);
  }
});

// POST /:kind/:slug/members/:username/ban { untilSecs?, reason? } — perm
// ban_users. Removes the member and blocks rejoin (permanent until null).
router.post("/:kind/:slug/members/:username/ban", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("ban_users")) {
      return res.status(403).json({ success: false, error: "You cannot ban members here." });
    }
    const target = await profileByUsername(req.params.username);
    if (!target) return res.status(404).json({ success: false, error: "No such user." });
    if (target.id === req.userId) {
      return res.status(400).json({ success: false, error: "You cannot ban yourself." });
    }
    const targetRole = await (kind === "groups" ? groupRoleOf(target.id, space.id) : channelRoleOf(target.id, space.id));
    if (targetRole === "owner") {
      return res.status(403).json({ success: false, error: "The owner cannot be banned." });
    }
    if (targetRole === "admin" && !rights.isOwner) {
      return res.status(403).json({ success: false, error: "Only the owner can ban admins." });
    }
    const untilSecs = Math.max(0, Math.min(360 * 24 * 3600, Number(req.body?.untilSecs) || 0));
    const until = untilSecs > 0 ? new Date(Date.now() + untilSecs * 1000) : null;
    const reason = String(req.body?.reason || "").trim().slice(0, 280) || null;
    const isGroup = kind === "groups";
    const memberTable = isGroup ? socialGroupMembers : socialChannelMembers;
    const removedExisting = await db.transaction(async (tx) => {
      const deleted = await tx
        .delete(memberTable)
        .where(
          and(
            isGroup
              ? eq(socialGroupMembers.groupId, space.id)
              : eq(socialChannelMembers.channelId, space.id),
            eq(memberTable.profileId, target.id),
          ),
        )
        .returning({ profileId: memberTable.profileId });
      if (deleted[0] && isGroup) {
        await tx
          .update(socialGroups)
          .set({ memberCount: sql`GREATEST(${socialGroups.memberCount} - 1, 0)` })
          .where(eq(socialGroups.id, space.id));
      } else if (deleted[0]) {
        await tx
          .update(socialChannels)
          .set({ subscriberCount: sql`GREATEST(${socialChannels.subscriberCount} - 1, 0)` })
          .where(eq(socialChannels.id, space.id));
      }
      await tx
        .insert(socialSpaceBans)
        .values(
          isGroup
            ? { groupId: space.id, profileId: target.id, bannedBy: req.userId, reason, until }
            : { channelId: space.id, profileId: target.id, bannedBy: req.userId, reason, until },
        )
        .onConflictDoUpdate({
          target: [isGroup ? socialSpaceBans.groupId : socialSpaceBans.channelId, socialSpaceBans.profileId],
          set: { bannedBy: req.userId, reason, until, createdAt: new Date() },
        });
      return !!deleted[0];
    });
    if (removedExisting) {
      safely(invalidateRoomCaches(`${isGroup ? "g" : "c"}:${space.slug}`));
    }
    return res.status(201).json({
      success: true,
      banned: true,
      until: until?.toISOString() ?? null,
      removed: removedExisting,
    });
  } catch (error) {
    return next(error);
  }
});

// DELETE /:kind/:slug/members/:username/ban — unban (perm ban_users).
router.delete("/:kind/:slug/members/:username/ban", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("ban_users")) {
      return res.status(403).json({ success: false, error: "You cannot manage bans here." });
    }
    const target = await profileByUsername(req.params.username);
    if (!target) return res.status(404).json({ success: false, error: "No such user." });
    const deleted = await db
      .delete(socialSpaceBans)
      .where(
        and(
          kind === "groups"
            ? eq(socialSpaceBans.groupId, space.id)
            : eq(socialSpaceBans.channelId, space.id),
          eq(socialSpaceBans.profileId, target.id),
        ),
      );
    return res.json({ success: true, unbanned: deleted.rowCount > 0 });
  } catch (error) {
    return next(error);
  }
});

// GET /:kind/:slug/bans — perm ban_users. Active ("not expired") bans only.
router.get("/:kind/:slug/bans", socialAuth, async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("ban_users")) {
      return res.status(403).json({ success: false, error: "You cannot view bans here." });
    }
    const rows = await db
      .select({
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        reason: socialSpaceBans.reason,
        until: socialSpaceBans.until,
        createdAt: socialSpaceBans.createdAt,
      })
      .from(socialSpaceBans)
      .innerJoin(platformProfiles, eq(platformProfiles.id, socialSpaceBans.profileId))
      .where(
        and(
          kind === "groups"
            ? eq(socialSpaceBans.groupId, space.id)
            : eq(socialSpaceBans.channelId, space.id),
          sql`(${socialSpaceBans.until} IS NULL OR ${socialSpaceBans.until} > NOW())`,
        ),
      )
      .orderBy(desc(socialSpaceBans.createdAt))
      .limit(200);
    return res.json({
      success: true,
      bans: rows.map((r) => ({
        username: r.username,
        displayName: r.displayName || "",
        reason: r.reason || "",
        permanent: !r.until,
        until: r.until?.toISOString?.() ?? null,
        createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// ── space settings (slow mode / welcome / member rights map) ────────────
// PATCH /:kind/:slug/settings — perm change_info (admins default).
router.patch("/:kind/:slug/settings", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && (!rights.isAdmin || !rights.can("change_info"))) {
      return res.status(403).json({ success: false, error: "You cannot change space settings." });
    }
    const patch = {};
    if (req.body?.slowModeSeconds !== undefined) {
      const secs = Math.max(0, Math.min(3600, Number(req.body.slowModeSeconds) || 0));
      patch.slowModeSeconds = secs;
    }
    if (req.body?.welcomeMessage !== undefined) {
      const welcome = String(req.body.welcomeMessage || "").trim().slice(0, 1000);
      patch.welcomeMessage = welcome || null;
    }
    if (req.body?.userPerms !== undefined && req.body.userPerms !== null) {
      if (typeof req.body.userPerms !== "object" || Array.isArray(req.body.userPerms)) {
        return res.status(400).json({ success: false, error: "userPerms must be a permissions map." });
      }
      const clean = {};
      for (const [token, value] of Object.entries(req.body.userPerms)) {
        if (!MEMBER_PERMS.includes(token) || token === "pin_messages" || token === "change_info") {
          return res.status(400).json({ success: false, error: `Invalid or restricted permission: ${token}` });
        }
        const bool = value === false || value === 0 || value === "false" ? false : true;
        clean[token] = bool;
      }
      patch.userPerms = clean;
    }
    if (!Object.keys(patch).length) {
      return res.status(400).json({ success: false, error: "Nothing to update." });
    }
    const updated = await db
      .update(kind === "groups" ? socialGroups : socialChannels)
      .set(patch)
      .where(eq((kind === "groups" ? socialGroups : socialChannels).id, space.id))
      .returning({ userPerms: (kind === "groups" ? socialGroups : socialChannels).userPerms, slowModeSeconds: (kind === "groups" ? socialGroups : socialChannels).slowModeSeconds, welcomeMessage: (kind === "groups" ? socialGroups : socialChannels).welcomeMessage });
    safely(invalidateRoomCaches(`${kind === "groups" ? "g" : "c"}:${space.slug}`));
    return res.json({ success: true, settings: updated[0] });
  } catch (error) {
    return next(error);
  }
});

// ── live stage ──────────────────────────────────────────────────────────
// POST /:kind/:slug/live { action: "start"|"stop", title? } — perm
// manage_live. GET — any member; public GET for public spaces.
router.post("/:kind/:slug/live", socialAuth, saveLimiter.middleware(), async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const { memberRow, rights } = await spaceCallerContext(kind, space.id, req.userId, space.userPerms);
    if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });
    if (!rights.isOwner && !rights.can("manage_live")) {
      return res.status(403).json({ success: false, error: "You cannot manage the live stage." });
    }
    const action = String(req.body?.action || "").trim();
    if (action !== "start" && action !== "stop") {
      return res.status(400).json({ success: false, error: 'action must be "start" or "stop".' });
    }
    const isGroup = kind === "groups";
    const patch = action === "start"
      ? {
          liveActive: true,
          liveStartedAt: new Date(),
          liveTitle: String(req.body?.title || "").trim().slice(0, 120) || null,
          liveBy: req.userId,
        }
      : { liveActive: false, liveStartedAt: null, liveTitle: null, liveBy: null };
    const updated = await db
      .update(isGroup ? socialGroups : socialChannels)
      .set(patch)
      .where(eq((isGroup ? socialGroups : socialChannels).id, space.id))
      .returning({ liveActive: (isGroup ? socialGroups : socialChannels).liveActive });
    safely(invalidateRoomCaches(`${isGroup ? "g" : "c"}:${space.slug}`));
    if (updated[0]?.liveActive) {
      // Advisory fan: members' clients flip the live banner without polling.
      void fanRoomFrame({
        memberIds: [],
        kind: "LiveEv",
        msg: { room: `${isGroup ? "g" : "c"}:${space.slug}`, active: true, title: patch.liveTitle || "", from: req.userUsername },
      }).catch(() => undefined);
    }
    return res.json({ success: true, live: { active: updated[0]?.liveActive ?? false, title: patch.liveTitle || "", by: req.userId } });
  } catch (error) {
    return next(error);
  }
});

router.get("/:kind/:slug/live", socialAuthOptional, async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    const visible =
      req.userId == null ? space.liveActive === true : true;
    if (!visible) return res.json({ success: true, live: null });
    const byUsernameRows = space.liveBy
      ? await db
          .select({ username: platformProfiles.username })
          .from(platformProfiles)
          .where(eq(platformProfiles.id, space.liveBy))
          .limit(1)
      : [];
    return res.json({
      success: true,
      live: space.liveActive
        ? {
            title: space.liveTitle || "",
            byUsername: byUsernameRows[0]?.username ?? "",
            startedAt: space.liveStartedAt?.toISOString?.() ?? null,
          }
        : null,
    });
  } catch (error) {
    return next(error);
  }
});

/** DM room ids are the two usernames sorted and joined with ":" or "-"
 * (the Android client joins with "-"). Usernames may contain hyphens, so a
 * plain split on "-" cannot tell "alice-bob" from a pair. Instead, cut the
 * slug at every boundary where the requester's own username could sit and
 * accept only when the other side is a real username. */
async function dmSlugHasCounterpart(normSlug, uname, sep) {
  const candidates = [];
  if (normSlug.startsWith(`${uname}${sep}`)) {
    candidates.push(normSlug.slice(uname.length + sep.length));
  }
  if (normSlug.endsWith(`${sep}${uname}`)) {
    candidates.push(normSlug.slice(0, normSlug.length - uname.length - sep.length));
  }
  for (const candidate of candidates) {
    if (!candidate) continue;
    const [row] = await db
      .select({ id: platformProfiles.id })
      .from(platformProfiles)
      .where(sql`lower(${platformProfiles.username}) = ${candidate}`)
      .limit(1);
    if (row) return true;
  }
  return false;
}

async function isDmCinemaParticipant(slug, profile) {
  if (!profile?.username) return false;
  const uname = profile.username.trim().toLowerCase();
  const normSlug = String(slug || "").trim().toLowerCase();
  if (!normSlug || !uname) return false;
  if (normSlug.includes(":")) return dmSlugHasCounterpart(normSlug, uname, ":");
  return dmSlugHasCounterpart(normSlug, uname, "-");
}

// POST /:kind/:slug/cinema { action: "start"|"sync"|"stop", url?, title?, isPlaying?, positionSec? }
// manage_live or owners or session creator. Saves state in Redis (cinema:${kind}:${slug}) and fans CinemaEv to room members.
router.post("/:kind/:slug/cinema", socialAuth, async (req, res, next) => {
  try {
    const rawKind = String(req.params.kind || "").trim();
    const slug = String(req.params.slug || "").trim();
    const isDm = rawKind === "dm" || rawKind === "direct";
    let kind = isDm ? "dm" : rawKind;
    let roomRef = `${isDm ? "dm" : (kind === "groups" ? "g" : "c")}:${slug}`;
    const redisKey = `cinema:${kind}:${slug}`;
    const action = String(req.body?.action || "start").trim();
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const callerId = profile.id;
    const callerUsername = profile.username;

    if (!isDm) {
      const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
      if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
      kind = loaded.kind;
      const space = loaded.space;
      roomRef = `${kind === "groups" ? "g" : "c"}:${space.slug}`;
      const { memberRow, rights } = await spaceCallerContext(kind, space.id, callerId, space.userPerms);
      if (!memberRow) return res.status(403).json({ success: false, error: "Members only." });

      const existingRaw = await redisClient.get(redisKey).catch(() => null);
      let existingState = null;
      try { if (existingRaw) existingState = JSON.parse(existingRaw); } catch {}

      const isCreator = existingState && (
        (callerUsername && existingState.startedBy === callerUsername) ||
        (callerId && existingState.startedById === callerId)
      );
      if (action === "sync" && existingState?.active && !isCreator) {
        return res.status(403).json({ success: false, error: "Only the Cinema host can sync playback." });
      }
      if (action === "start" && existingState?.active && !isCreator && !rights.isOwner && !rights.can("manage_live")) {
        return res.status(409).json({ success: false, error: "A Cinema session is already active in this space.", cinema: existingState });
      }
      if (action === "stop" && existingState?.active && !isCreator && !rights.isOwner && !rights.can("manage_live")) {
        return res.status(403).json({ success: false, error: "Only the Cinema host or an admin can stop playback." });
      }
    } else {
      if (!(await isDmCinemaParticipant(slug, profile))) {
        return res.status(403).json({ success: false, error: "Not a participant of this DM." });
      }
      const existingRaw = await redisClient.get(redisKey).catch(() => null);
      let existingState = null;
      try { if (existingRaw) existingState = JSON.parse(existingRaw); } catch {}
      const isCreator = existingState && (
        (callerUsername && existingState.startedBy === callerUsername) ||
        (callerId && existingState.startedById === callerId)
      );
      if (action === "sync" && existingState?.active && !isCreator) {
        return res.status(403).json({ success: false, error: "Only the Cinema host can sync playback." });
      }
    }

    let memberIds = [];
    if (!isDm) {
      const gate = await roomGate(callerId, roomRef, false).catch(() => null);
      if (gate?.ok && Array.isArray(gate.members)) {
        memberIds = gate.members;
      }
    } else {
      const parts = slug.split("-");
      if (parts.length >= 2) {
        const profs = await db.select({ id: platformProfiles.id }).from(platformProfiles).where(inArray(platformProfiles.username, parts)).catch(() => []);
        memberIds = profs.map(p => p.id);
      }
    }

    if (action === "stop") {
      await redisClient.del(redisKey).catch(() => undefined);
      if (memberIds.length > 0) {
        void fanRoomFrame({
          memberIds,
          kind: "Msg",
          msg: {
            id: `cin-${Date.now()}`,
            room: roomRef,
            from: callerUsername,
            body: `[CinemaSync:stop:0:${Date.now()}]`,
            createdAtMs: Date.now(),
          },
        }).catch(() => undefined);
      }
      return res.json({ success: true, cinema: null });
    }

    const streamUrl = String(req.body?.url || "").trim();
    const title = String(req.body?.title || "").trim().slice(0, 160);
    const isPlaying = req.body?.isPlaying !== false;
    const positionSec = Math.max(0, Math.round((Number(req.body?.positionSec) || 0) * 100) / 100);

    let state = {
      active: true,
      url: streamUrl,
      title: title || "Watch Together",
      isPlaying,
      positionSec,
      updatedAt: Date.now(),
      startedBy: callerUsername,
      startedById: callerId,
    };

    if (action === "sync") {
      const existing = await redisClient.get(redisKey).catch(() => null);
      if (existing) {
        try {
          const parsed = JSON.parse(existing);
          state = {
            ...parsed,
            isPlaying,
            positionSec,
            updatedAt: Date.now(),
          };
          if (streamUrl) state.url = streamUrl;
          if (title) state.title = title;
        } catch {}
      }
    }

    if (!state.url) {
      return res.status(400).json({ success: false, error: "Stream URL is required to start Cinema." });
    }

    await redisClient.set(redisKey, JSON.stringify(state), "EX", 86400).catch(() => undefined);

    if (memberIds.length > 0) {
      const syncAction = state.isPlaying ? "play" : "pause";
      void fanRoomFrame({
        memberIds,
        kind: "Msg",
        msg: {
          id: `cin-${Date.now()}`,
          room: roomRef,
          from: callerUsername,
          body: `[CinemaSync:${syncAction}:${state.positionSec}:${state.updatedAt}]`,
          createdAtMs: Date.now(),
        },
      }).catch(() => undefined);
    }

    return res.json({ success: true, cinema: state });
  } catch (error) {
    return next(error);
  }
});

router.get("/:kind/:slug/cinema", socialAuthOptional, async (req, res, next) => {
  try {
    const rawKind = String(req.params.kind || "").trim();
    const slug = String(req.params.slug || "").trim();
    const isDm = rawKind === "dm" || rawKind === "direct";
    let kind = isDm ? "dm" : rawKind;
    if (isDm) {
      if (!req.user) {
        return res.status(401).json({ success: false, error: "Authentication required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      if (!(await isDmCinemaParticipant(slug, profile))) {
        return res.status(403).json({ success: false, error: "Not a participant of this DM." });
      }
    } else {
      const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
      if (loaded.error) {
        return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
      }
      kind = loaded.kind;
      if (loaded.space.visibility === "private") {
        if (!req.user) {
          return res.status(401).json({ success: false, error: "Authentication required." });
        }
        const profile = await ownProfileOr409(req, res);
        if (!profile) return;
        const { memberRow } = await spaceCallerContext(kind, loaded.space.id, profile.id, loaded.space.userPerms);
        if (!memberRow) {
          return res.status(403).json({ success: false, error: "Members only." });
        }
      }
    }
    const redisKey = `cinema:${kind}:${slug}`;
    const raw = await redisClient.get(redisKey).catch(() => null);
    if (!raw) return res.json({ success: true, cinema: null });
    try {
      const cinema = JSON.parse(raw);
      if (cinema && cinema.active && cinema.isPlaying && cinema.updatedAt) {
        const elapsedSec = Math.max(0, (Date.now() - Number(cinema.updatedAt)) / 1000);
        if (elapsedSec > 0) {
          cinema.positionSec = Math.round(((Number(cinema.positionSec) || 0) + elapsedSec) * 100) / 100;
        }
      }
      return res.json({ success: true, cinema });
    } catch {
      return res.json({ success: true, cinema: null });
    }
  } catch (error) {
    return next(error);
  }
});

// ══════════════════════════════════════════════════════════════════════
// REALTIME TRANSPORT (Rust: WebSocket + WebTransport/QUIC)
// ══════════════════════════════════════════════════════════════════════
// Chat delivery lives in `realtime-server` (Rust). The browser flow:
//   1. POST /realtime/ticket  → 60s HMAC ticket (this BFF, authed session)
//   2. Connect WS (wss://rt.<domain>/ws) or WebTransport (https://rt.<domain>/wt)
//      with {ticket, device_id, after_id} → resume/replay, presence, send.
// WT-capable clients (Chrome/Edge/Safari 26+/Firefox 131+) get connection
// migration + 0-RTT + datagrams; everyone else gets the same protocol on WS.

// POST /api/hub/social/realtime/ticket — mint a 60s connect ticket.
router.post(
  "/realtime/ticket",
  socialAuth,
  realtimeTicketLimiter.middleware(),
  async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const { ticket, expiresAt } = mintRealtimeTicket(profile);
    const domain = process.env.DOMAIN_NAME;
    return res.json({
      success: true,
      ticket,
      expiresAt,
      wsUrl:
        process.env.RT_PUBLIC_WS_URL ||
        (domain ? `wss://rt.${domain}/ws` : ""),
      wtUrl:
        process.env.RT_PUBLIC_WT_URL ||
        (domain ? `https://rt.${domain}/wt` : ""),
      heartbeatS: 25,
      protocol: "rt.v1",
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/realtime/config — public transport advertisement
// (no identity inside; clients fetch a ticket after login).
router.get("/realtime/config", (_req, res) => {
  const domain = process.env.DOMAIN_NAME;
  return res.json({
    success: true,
    protocol: "rt.v1",
    wsUrl:
      process.env.RT_PUBLIC_WS_URL || (domain ? `wss://rt.${domain}/ws` : ""),
    wtUrl:
      process.env.RT_PUBLIC_WT_URL || (domain ? `https://rt.${domain}/wt` : ""),
    heartbeatS: 25,
    maxBodyChars: 2000,
    webtransport: true,
    // Voice: rooms are `g:{slug}` / `c:{slug}` / `dm:{a}:{b}`, stage rooms
    // end in `:stage`. Media is WebRTC P2P (TURN creds below); this server
    // only relays presence + offer/answer/ICE (8KB cap per signal).
    voice: {
      namespaces: ["g:", "c:", "dm:"],
      stageSuffix: ":stage",
      maxSignalBytes: 8192,
    },
    stories: { ttlHours: 24, maxBodyChars: 500 },
  });
});

// POST /api/hub/social/realtime/turn — time-boxed TURN credentials for the
// caller's WebRTC stack (coturn static-auth-secret, 12h TTL).
router.post("/realtime/turn", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const creds = mintTurnCreds(profile.id);
    return res.json({ success: true, ...creds });
  } catch (error) {
    return next(error);
  }
});

// Server pin lookup (cross-device pin bar). Two indexed point lookups;
// a deleted message yields no pin (FK cascade). Advisory — returns null
// on any failure, never throws into the thread path.
async function loadThreadPin(ownerId, partnerId) {
  try {
    const pinRows = await db
      .select({ messageId: socialPins.messageId })
      .from(socialPins)
      .where(
        and(
          eq(socialPins.ownerId, ownerId),
          eq(socialPins.partnerId, partnerId),
        ),
      )
      .limit(1);
    if (!pinRows[0]) return null;
    const mRows = await db
      .select({
        body: socialMessages.body,
        createdAt: socialMessages.createdAt,
      })
      .from(socialMessages)
      .where(eq(socialMessages.id, pinRows[0].messageId))
      .limit(1);
    if (!mRows[0]) return null;
    return {
      body: mRows[0].body,
      createdAt: mRows[0].createdAt?.toISOString?.() ?? mRows[0].createdAt,
    };
  } catch {
    return null;
  }
}

/**
 * Enrich story rows with their media (one indexed IN query for the whole
 * tray — same pattern as withMedia for posts).
 */async function withStoryMedia(stories) {
  const ids = [...new Set((stories || []).map((s) => s?.id).filter(Boolean))];
  if (!ids.length) return stories;
  const rows = await db
    .select({
      id: socialPostMedia.id,
      storyId: socialPostMedia.storyId,
      url: socialPostMedia.url,
      thumbUrl: socialPostMedia.thumbUrl,
      mime: socialPostMedia.mime,
      spoiler: socialPostMedia.spoiler,
    })
    .from(socialPostMedia)
    .where(inArray(socialPostMedia.storyId, ids));
  const signed = await Promise.all(
    rows.map(async (r) => {
      const url = await presignMediaUrl(r.url);
      const thumbUrl = await presignMediaUrl(r.thumbUrl);
      return { ...r, url, thumbUrl: thumbUrl || url };
    }),
  );
  const byStory = new Map();
  for (const r of signed) {
    if (!byStory.has(r.storyId)) byStory.set(r.storyId, []);
    byStory.get(r.storyId).push(mapMedia(r));
  }
  return stories.map((s) => ({ ...s, media: byStory.get(s.id) ?? [] }));
}

// ══════════════════════════════════════════════════════════════════════
// STORIES (ephemeral 24h tray)
// ══════════════════════════════════════════════════════════════════════
// Reads → gRPC SocialRead.ListStories (follow-graph or author tray).
// Writes → Drizzle here (same Postgres). Expiry is lazy (reads filter);
// the hourly stories-gc cron reaps rows older than 7 days.

// GET /api/hub/social/:kind/:slug/stories — active stories for a space (members see all; anon = none).
// Registered BEFORE the /stories/feed route so the specific path wins in Express.
router.get("/:kind/:slug/stories", socialAuthOptional, async (req, res, next) => {
  try {
    const loaded = await loadSpaceKindMeta(req.params.kind, req.params.slug);
    if (loaded.error) return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
    const { kind, space } = loaded;
    if (space.visibility === "private") {
      if (!req.userId) return res.status(404).json({ success: false, error: "Not found." });
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const { memberRow } = await spaceCallerContext(kind, space.id, profile.id, space.userPerms);
      if (!memberRow) return res.status(404).json({ success: false, error: "Not found." });
    }
    const slugCol = kind === "groups" ? socialStories.groupSlug : socialStories.channelSlug;
    const slugVal = space.slug;
    const rows = await db
      .select({
        id: socialStories.id,
        authorId: socialStories.authorId,
        body: socialStories.body,
        durationMs: socialStories.durationMs,
        createdAt: socialStories.createdAt,
        expiresAt: socialStories.expiresAt,
      })
      .from(socialStories)
      .where(and(eq(slugCol, slugVal), sql`${socialStories.expiresAt} > NOW()`))
      .orderBy(desc(socialStories.createdAt))
      .limit(50);
    const withAuthors = await Promise.all(
      rows.map(async (s) => {
        const authorRows = await db
          .select({ username: platformProfiles.username, displayName: platformProfiles.displayName, avatarUrl: platformProfiles.avatarUrl })
          .from(platformProfiles)
          .where(eq(platformProfiles.id, s.authorId))
          .limit(1);
        const author = authorRows[0];
        return {
          ...s,
          authorUsername: author?.username || "",
          authorDisplayName: author?.displayName || "",
          authorAvatarUrl: author?.avatarUrl || "",
          createdAt: s.createdAt?.toISOString?.() ?? s.createdAt,
          expiresAt: s.expiresAt?.toISOString?.() ?? s.expiresAt,
        };
      })
    );
    const enriched = await withStoryMedia(withAuthors);
    const verified = await withVerified(enriched, (s) => s?.authorUsername, "authorVerified");
    return res.json({ success: true, stories: verified });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/stories/feed?author=&limit=&scope=&all= — live tray, newest-first.
router.get("/stories/feed", socialAuthOptional, async (req, res, next) => {
  try {
    const viewer = await optionalViewer(req);
    const scope = String(req.query.scope || req.query.all || "").toLowerCase();
    const isAll = scope === "all" || scope === "true";
    const authorQuery = typeof req.query.author === "string" ? req.query.author.trim() : "";

    let viewerId = null;
    if (viewer) {
      const vProf = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, viewer))
        .limit(1);
      viewerId = vProf[0]?.id ?? null;
    }

    let authorIdsToFilter = null;

    if (authorQuery) {
      const aProf = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, authorQuery))
        .limit(1);
      if (!aProf[0]) {
        return res.json({ success: true, stories: [] });
      }
      authorIdsToFilter = [aProf[0].id];
    } else if (!isAll) {
      // Feed tray: ONLY followed authors + viewer's own stories
      if (!viewerId) {
        return res.json({ success: true, stories: [] });
      }
      const followRows = await db
        .select({ followeeId: socialFollows.followeeId })
        .from(socialFollows)
        .where(eq(socialFollows.followerId, viewerId));
      authorIdsToFilter = [viewerId, ...followRows.map((r) => r.followeeId)];
    }

    const whereConditions = [
      isNull(socialStories.groupSlug),
      isNull(socialStories.channelSlug),
      sql`${socialStories.expiresAt} > NOW()`,
    ];
    if (authorIdsToFilter) {
      if (authorIdsToFilter.length === 0) {
        return res.json({ success: true, stories: [] });
      }
      whereConditions.push(inArray(socialStories.authorId, authorIdsToFilter));
    }

    const rows = await db
      .select({
        id: socialStories.id,
        authorId: socialStories.authorId,
        body: socialStories.body,
        durationMs: socialStories.durationMs,
        createdAt: socialStories.createdAt,
        expiresAt: socialStories.expiresAt,
      })
      .from(socialStories)
      .where(and(...whereConditions))
      .orderBy(desc(socialStories.createdAt))
      .limit(Math.min(200, Number(req.query.limit) || 100));

    const authorIds = [...new Set(rows.map((r) => r.authorId))];
    const authorProfiles = authorIds.length
      ? await db
          .select({
            id: platformProfiles.id,
            username: platformProfiles.username,
            displayName: platformProfiles.displayName,
            avatarUrl: platformProfiles.avatarUrl,
          })
          .from(platformProfiles)
          .where(inArray(platformProfiles.id, authorIds))
      : [];
    const profMap = new Map(authorProfiles.map((p) => [p.id, p]));

    let seenSet = new Set();
    if (viewerId && rows.length) {
      const views = await db
        .select({ storyId: socialStoryViews.storyId })
        .from(socialStoryViews)
        .where(
          and(
            eq(socialStoryViews.viewerId, viewerId),
            inArray(socialStoryViews.storyId, rows.map((r) => r.id)),
          ),
        );
      seenSet = new Set(views.map((v) => v.storyId));
    }

    const stories = rows.map((r) => {
      const author = profMap.get(r.authorId);
      return {
        id: r.id,
        authorId: r.authorId,
        authorUsername: author?.username || "",
        authorDisplayName: author?.displayName || "",
        authorAvatarUrl: author?.avatarUrl || "",
        body: r.body,
        durationMs: r.durationMs,
        createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
        expiresAt: r.expiresAt?.toISOString?.() ?? r.expiresAt,
        seen: seenSet.has(r.id),
        viewsCount: 0,
        media: [],
      };
    });

    const enriched = await withStoryMedia(stories);
    const verified = await withVerified(enriched, (s) => s?.authorUsername, "authorVerified");
    return res.json({ success: true, stories: verified });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/stories { body?, mediaIds?, durationMs?, groupSlug?, channelSlug? } — 24h story.
// Space-targeted stories (Telegram channel/group parity): only members with
// manage_story (or owners) may post to a space. Personal stories omit both slugs.
router.post(
  "/stories",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const body = String(req.body?.body || "").trim().slice(0, 500);
      const mediaIds = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds : [];
      const durationMs = Math.max(
        0,
        Math.min(900_000, Number(req.body?.durationMs) || 0),
      );
      if (!body && mediaIds.length === 0) {
        return res.status(400).json({
          success: false,
          error: "A story needs text or media.",
        });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;

      // Space story: validate membership + manage_story perm.
      const rawGroupSlug = typeof req.body?.groupSlug === "string" ? req.body.groupSlug.trim() : "";
      const rawChannelSlug = typeof req.body?.channelSlug === "string" ? req.body.channelSlug.trim() : "";
      let targetGroupSlug = null;
      let targetChannelSlug = null;

      if (rawGroupSlug || rawChannelSlug) {
        const kind = rawGroupSlug ? "groups" : "channels";
        const slug = rawGroupSlug || rawChannelSlug;
        const loaded = await loadSpaceKindMeta(kind, slug);
        if (loaded.error) {
          return res.status(loaded.error.status).json({ success: false, error: loaded.error.message });
        }
        const { space } = loaded;
        const { memberRow, rights } = await spaceCallerContext(kind, space.id, profile.id, space.userPerms);
        if (!memberRow) {
          return res.status(403).json({ success: false, error: "Members only." });
        }
        if (!rights.can("manage_story")) {
          return res.status(403).json({ success: false, error: "You cannot post stories in this space." });
        }
        if (rawGroupSlug) targetGroupSlug = slug;
        else targetChannelSlug = slug;
      }

      // Story duration / lifetime: custom TTL in hours (bounds: 1h to 168h, default: 24h)
      const ttlHours = Math.max(
        1,
        Math.min(168, Number(req.body?.ttlHours || req.body?.expiresInHours) || 24),
      );
      const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
      const { row, media } = await db.transaction(async (tx) => {
        const rows = await tx
          .insert(socialStories)
          .values({
            authorId: profile.id,
            body: body || null,
            durationMs,
            groupSlug: targetGroupSlug,
            channelSlug: targetChannelSlug,
            expiresAt,
          })
          .returning();
        const story = rows[0];
        const attachedIds = await attachStagedStoryMedia(
          tx,
          mediaIds,
          story.id,
          profile.id,
        );
        let media = [];
        if (attachedIds.length) {
          const rawMedia = await tx
            .select({
              id: socialPostMedia.id,
              url: socialPostMedia.url,
              thumbUrl: socialPostMedia.thumbUrl,
              mime: socialPostMedia.mime,
              spoiler: socialPostMedia.spoiler,
            })
            .from(socialPostMedia)
            .where(inArray(socialPostMedia.id, attachedIds));
          media = await Promise.all(
            rawMedia.map(async (r) => {
              const url = await presignMediaUrl(r.url);
              const thumbUrl = await presignMediaUrl(r.thumbUrl);
              return { ...r, url, thumbUrl: thumbUrl || url };
            }),
          );
        }
        return { row: story, media };
      });

      safely(trackSocialEvent({ profileId: profile.id, eventType: "story" }));
      return res.status(201).json({
        success: true,
        story: {
          id: row.id,
          authorUsername: profile.username,
          authorDisplayName: profile.displayName || "",
          authorAvatarUrl: profile.avatarUrl || "",
          body: row.body || "",
          durationMs: row.durationMs ?? 0,
          groupSlug: row.groupSlug || null,
          channelSlug: row.channelSlug || null,
          seen: true,
          viewCount: 0,
          media: media.map(mapMedia),
          createdAt: row.createdAt.toISOString(),
          expiresAt: row.expiresAt.toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/stories/:id/views — owner sees who viewed their story.
router.get("/stories/:id/views", socialAuth, async (req, res, next) => {
  try {
    const storyId = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(storyId)) {
      return res.status(404).json({ success: false, error: "Story not found." });
    }
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const storyRows = await db
      .select({ authorId: socialStories.authorId })
      .from(socialStories)
      .where(eq(socialStories.id, storyId))
      .limit(1);
    if (!storyRows[0]) return res.status(404).json({ success: false, error: "Story not found." });
    // Space stories: manage_story admins can also see views.
    if (storyRows[0].authorId !== profile.id) {
      return res.status(403).json({ success: false, error: "Not your story." });
    }
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const viewers = await db
      .select({
        username: platformProfiles.username,
        displayName: platformProfiles.displayName,
        avatarUrl: platformProfiles.avatarUrl,
        viewedAt: socialStoryViews.viewedAt,
      })
      .from(socialStoryViews)
      .innerJoin(platformProfiles, eq(platformProfiles.id, socialStoryViews.viewerId))
      .where(eq(socialStoryViews.storyId, storyId))
      .orderBy(desc(socialStoryViews.viewedAt))
      .limit(limit)
      .offset(offset);
    return res.json({
      success: true,
      viewers: viewers.map((v) => ({
        username: v.username,
        displayName: v.displayName || "",
        avatarUrl: v.avatarUrl || "",
        viewedAt: v.viewedAt?.toISOString?.() ?? v.viewedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/stories/:id/view — idempotent view mark.
router.post("/stories/:id/view", socialAuth, async (req, res, next) => {
  try {
    const storyId = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(storyId)) {
      return res.status(404).json({ success: false, error: "Story not found." });
    }
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const live = await db
      .select({ id: socialStories.id })
      .from(socialStories)
      .where(
        and(
          eq(socialStories.id, storyId),
          sql`${socialStories.expiresAt} > NOW()`,
        ),
      )
      .limit(1);
    if (!live[0]) {
      return res.status(404).json({ success: false, error: "Story not found." });
    }
    const inserted = await db
      .insert(socialStoryViews)
      .values({ storyId, viewerId: profile.id })
      .onConflictDoNothing()
      .returning();
    if (inserted.length) {
      safely(trackSocialEvent({ profileId: profile.id, eventType: "story_view" }));
    }
    return res.json({ success: true, viewed: true });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/stories/:id — author only (cascades views+media).
router.delete("/stories/:id", socialAuth, async (req, res, next) => {
  try {
    const storyId = String(req.params.id);
    if (!/^[0-9a-f-]{36}$/i.test(storyId)) {
      return res.status(404).json({ success: false, error: "Story not found." });
    }
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const gone = await db
      .delete(socialStories)
      .where(
        and(
          eq(socialStories.id, storyId),
          eq(socialStories.authorId, profile.id),
        ),
      )
      .returning({ id: socialStories.id });
    if (!gone[0]) {
      return res.status(404).json({ success: false, error: "Story not found." });
    }
    return res.json({ success: true, deleted: storyId });
  } catch (error) {
    return next(error);
  }
});

// ══════════════════════════════════════════════════════════════════════
// DIRECT MESSAGES
// ══════════════════════════════════════════════════════════════════════

// GET /api/hub/social/messages/conversations — inbox: distinct partners + last msg + unread.
  router.get("/messages/conversations", socialAuth, threadReadLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;

    // Inbox cache (15s): raw rows, string-safe mappers below. Invalidated
    // on every send/mark-read from BOTH writers (Rust + REST).
    try {
      const hit = await redisClient.get(socialInboxKey(profile.id));
      if (hit) {
        const parsed = JSON.parse(hit);
        if (Array.isArray(parsed)) {
          return res.json({ success: true, conversations: parsed });
        }
      }
    } catch {
      /* cache is advisory */
    }

    // Inbox reads bypass the Node pool: the DISTINCT ON + unread subqueries
    // run on the direct Rust pool (never queues behind payment writes).
    // Mapping + sort + cache below are unchanged.
    let partners;
    try {
      partners = await grpc.listConversations(profile.username, reqAuth(req));
    } catch (error) {
      return next(error);
    }

    const conversations = partners
      .map((r) => ({
        partnerUsername: r.username,
        partnerDisplayName: r.display_name || "",
        partnerAvatarUrl: r.avatar_url || "",
        lastBody: r.body,
        lastAt: r.created_at,
        lastMine: !!r.last_mine,
        lastReadAt: r.last_read?.toISOString?.() ?? r.last_read ?? null,
        unreadCount: r.unread_count ?? 0,
      }))
      .sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
    // Real platform verification on conversation partners (replaces the old
    // display-name regex heuristic client-side). Before the 15s inbox cache
    // so partnerVerified rides the cached payload.
    const verifiedConversations = await withVerified(
      conversations,
      (c) => c.partnerUsername,
      "partnerVerified",
    );

    // Active stories & seen status on conversation partners (shows colorful/gray story ring)
    const partnerUsernames = verifiedConversations
      .map((c) => c.partnerUsername)
      .filter(Boolean);
    if (partnerUsernames.length) {
      try {
        const activeStoryRows = await db
          .select({
            id: socialStories.id,
            username: platformProfiles.username,
          })
          .from(socialStories)
          .innerJoin(
            platformProfiles,
            eq(platformProfiles.id, socialStories.authorId),
          )
          .where(
            and(
              inArray(platformProfiles.username, partnerUsernames),
              isNull(socialStories.groupSlug),
              isNull(socialStories.channelSlug),
              sql`${socialStories.expiresAt} > NOW()`,
            ),
          );

        const storyIds = activeStoryRows.map((r) => r.id);
        let viewedStoryIds = new Set();
        if (storyIds.length) {
          const views = await db
            .select({ storyId: socialStoryViews.storyId })
            .from(socialStoryViews)
            .where(
              and(
                eq(socialStoryViews.viewerId, profile.id),
                inArray(socialStoryViews.storyId, storyIds),
              ),
            );
          viewedStoryIds = new Set(views.map((v) => v.storyId));
        }

        const activeByAuthor = new Map();
        for (const r of activeStoryRows) {
          const uname = r.username.toLowerCase();
          if (!activeByAuthor.has(uname)) activeByAuthor.set(uname, []);
          activeByAuthor.get(uname).push(r.id);
        }

        for (const c of verifiedConversations) {
          const uname = (c.partnerUsername || "").toLowerCase();
          const stories = activeByAuthor.get(uname) || [];
          c.hasActiveStory = stories.length > 0;
          c.hasUnseenStory = stories.some((id) => !viewedStoryIds.has(id));
        }
      } catch (e) {
        logger.warn?.("[conversations:activeStories]", e);
      }
    }
    try {
      await redisClient.setex(
        socialInboxKey(profile.id),
        RT_INBOX_TTL_S,
        JSON.stringify(verifiedConversations),
      );
    } catch {
      /* cache is advisory */
    }
    return res.json({ success: true, conversations: verifiedConversations });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/messages/saved — my saved messages, newest first.
// Registered BEFORE the parameterized /messages/:username route: Express
// matches in registration order, and "saved" would otherwise be swallowed by
// the username handler.
router.get("/messages/saved", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    // DM saves + room saves (g:/c:/r:), merged newest-by-savedAt first.
    // Room rows also carry the room ref (client routes the jump target).
    const [dmRows, roomRows] = await Promise.all([
      db
        .select({
          id: socialMessages.id,
          body: socialMessages.body,
          url: socialMessages.url,
          thumbUrl: socialMessages.thumbUrl,
          durationMs: socialMessages.durationMs,
          createdAt: socialMessages.createdAt,
          senderUsername: platformProfiles.username,
          savedAt: socialMessageSaves.createdAt,
        })
        .from(socialMessageSaves)
        .innerJoin(socialMessages, eq(socialMessages.id, socialMessageSaves.messageId))
        .innerJoin(platformProfiles, eq(platformProfiles.id, socialMessages.senderId))
        .where(eq(socialMessageSaves.profileId, profile.id))
        .orderBy(desc(socialMessageSaves.createdAt))
        .limit(50),
      db
        .select({
          id: socialRoomMessages.id,
          room: socialRoomMessages.room,
          body: socialRoomMessages.body,
          url: socialRoomMessages.url,
          thumbUrl: socialRoomMessages.thumbUrl,
          durationMs: socialRoomMessages.durationMs,
          createdAt: socialRoomMessages.createdAt,
          senderUsername: platformProfiles.username,
          savedAt: socialMessageSaves.createdAt,
        })
        .from(socialMessageSaves)
        .innerJoin(socialRoomMessages, eq(socialRoomMessages.id, socialMessageSaves.roomMessageId))
        .innerJoin(platformProfiles, eq(platformProfiles.id, socialRoomMessages.senderId))
        .where(eq(socialMessageSaves.profileId, profile.id))
        .orderBy(desc(socialMessageSaves.createdAt))
        .limit(50),
    ]);
    const dmSaved = await Promise.all(
      dmRows.map(async (r) => {
        const signed = await signedMedia(r);
        return {
          id: r.id,
          body: r.body,
          url: signed.url,
          thumbUrl: signed.thumbUrl,
          durationMs: r.durationMs ?? 0,
          senderUsername: r.senderUsername,
          createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
          savedAt: r.savedAt?.toISOString?.() ?? r.savedAt,
        };
      }),
    );
    const roomSaved = await Promise.all(
      roomRows.map(async (r) => {
        const signed = await signedMedia(r);
        return {
          id: r.id,
          room: r.room,
          body: r.body,
          url: signed.url,
          thumbUrl: signed.thumbUrl,
          durationMs: r.durationMs ?? 0,
          senderUsername: r.senderUsername,
          createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
          savedAt: r.savedAt?.toISOString?.() ?? r.savedAt,
        };
      }),
    );
    const saved = [...dmSaved, ...roomSaved]
      .sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)))
      .slice(0, 50);
    return res.json({ success: true, saved });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/messages/:username — thread with one user (marks read).
// Cursor pagination: ?before=<ISO>&limit= (default 50, max 100), oldest-first.
// Also reports partner typing presence + hasMore for "load earlier".
  router.get("/messages/:username", socialAuth, threadReadLimiter.middleware(), async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const targets = await db
      .select({ id: platformProfiles.id, username: platformProfiles.username })
      .from(platformProfiles)
      .where(eq(platformProfiles.username, String(req.params.username)))
      .limit(1);
    const target = targets[0];
    if (!target) return res.status(404).json({ success: false, error: "No such user." });

    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
    const before = String(req.query.before || "");
    const beforeDate = before ? new Date(before) : null;
    const validBefore = beforeDate && !Number.isNaN(beforeDate.getTime()) ? beforeDate : null;

    // Newest-first (limit+1 to detect hasMore), reversed for the client.
    // First page (no `before`) is cacheable: raw rows under
    // social:thread:{a}:{b}:l{n} (15s). Cached rows carry ISO strings —
    // the mappers below accept Date|string for every timestamp. The pin
    // rides the same payload (it changes rarely; set/clear invalidates).
    let page;
    let hasMore;
    let pinned = null;
    if (!validBefore) {
      try {
        const hit = await redisClient.get(
          socialThreadKey(profile.id, target.id, limit),
        );
        if (hit) {
          const parsed = JSON.parse(hit);
          if (Array.isArray(parsed?.rows)) {
            page = parsed.rows;
            hasMore = !!parsed.hasMore;
            pinned = parsed.pinned ?? null;
          }
        }
      } catch {
        /* cache is advisory — fall through to DB */
      }
    }
    if (!page) {
      // Poll reads bypass the Node pool: one indexed query on the direct
      // Rust pool (never queues behind checkout/payment writes). Mark-read
      // below stays a BFF write by design.
      let fetched;
      try {
        fetched = await grpc.getThread(
          {
            viewerUsername: profile.username,
            withUsername: String(req.params.username),
            before: validBefore ? validBefore.toISOString() : undefined,
            limit,
          },
          reqAuth(req),
        );
      } catch (error) {
        if (error?.grpcCode === 5) {
          return res.status(404).json({ success: false, error: "No such user." });
        }
        throw error;
      }
      hasMore = fetched.hasMore;
      page = fetched.messages.slice(0, limit).reverse();
    }

    // Mark inbound as read — ONLY when unread inbound actually exists
    // (the 10s poll must not open a write tx on every tick).
    // unreadIds lets the client render the unread divider + jump before
    // the rows are locally marked read (Telegram parity).
    const unreadIds = page
      .filter((r) => r.senderId === target.id && r.readAt == null)
      .map((r) => r.id);
    const hasUnreadInbound = unreadIds.length > 0;
    if (hasUnreadInbound) {
      await db
        .update(socialMessages)
        // Date object, NOT an ISO string: PgTimestamp.mapToDriverValue calls
        // value.toISOString() itself — a string here throws (500 on every
        // thread open with unread inbound).
        .set({ readAt: new Date() })
        .where(
          and(
            eq(socialMessages.senderId, target.id),
            eq(socialMessages.recipientId, profile.id),
            sql`${socialMessages.readAt} IS NULL`,
          ),
        );
      // Read state changed — drop every cached view of this pair now, or
      // the next poll replays the stale unread divider (≤15s).
      safely(invalidateThreadCaches(profile.id, target.id));
    }

    // Partner typing presence (ephemeral Redis key, best-effort).
    let typing = false;
    try {
      const typer = await redisClient.get(typingKey(profile.id, target.id));
      typing = typer === target.id;
    } catch {
      /* presence is advisory — never fail the thread */
    }

    // Server pin (cross-device pin bar). Rides the first-page cache
    // payload (set/clear invalidates); a deleted message yields no pin
    // (FK cascade). Falls back to two point lookups on older pages.
    if (!validBefore && pinned === null && page) {
      pinned = await loadThreadPin(profile.id, target.id);
    }

    // Refresh the first-page cache with the complete payload (rows +
    // pin). Skipped automatically when mark-read just invalidated above —
    // invalidation wins because it runs... (see note below).
    if (!validBefore && page && !hasUnreadInbound) {
      try {
        await redisClient.setex(
          socialThreadKey(profile.id, target.id, limit),
          RT_THREAD_TTL_S,
          JSON.stringify({ rows: page, hasMore, pinned }),
        );
      } catch {
        /* cache is advisory */
      }
    }

    return res.json({
      success: true,
      hasMore,
      typing,
      pinned,
      unreadIds,
      messages: await Promise.all(
        page.map(async (r) => {
          const signed = await signedMedia(r);
          return {
            id: r.id,
            senderId: r.senderId === profile.id ? "me" : "them",
            body: r.body,
            url: signed.url,
            thumbUrl: signed.thumbUrl,
            spoiler: !!r.spoiler,
            edited: !!r.editedAt,
            durationMs: r.durationMs ?? 0,
            // Frontend MessageReaction[] — exact shape ({emoji, count, chosen}).
            // Absent on legacy cached rows → [] (hidden by the UI).
            reactions: Array.isArray(r.reactions) ? r.reactions : [],
            createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
            // Stable client identity for optimistic state machines: lets the
            // sender match poll rows back to its temp bubbles (tempId is
            // transient; server uuids alone can't pair them after a race).
            clientId: r.clientId ?? null,
            readAt:
              hasUnreadInbound && r.senderId === target.id && r.readAt == null
                ? new Date().toISOString()
                : (r.readAt?.toISOString?.() ?? r.readAt ?? null),
          };
        }),
      ),
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/messages/:username/typing — heartbeat (SETEX 5s).
router.post(
  "/messages/:username/typing",
  socialAuth,
  typingLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      if (!targets[0]) return res.status(404).json({ success: false, error: "No such user." });
      if (targets[0].id === profile.id) {
        return res.status(400).json({ success: false, error: "Invalid target." });
      }
      try {
        await redisClient.setex(typingKey(profile.id, targets[0].id), TYPING_TTL_S, profile.id);
      } catch (error) {
        return res.status(503).json({ success: false, error: "Presence unavailable." });
      }
      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/:username { body } — send a DM.
router.post(
  "/messages/:username",
  socialAuth,
  dmLimiter.middleware(),
  async (req, res, next) => {
    const sendT0 = Date.now();
    try {
      const body = String(req.body?.body || "").trim();
      if (!body || body.length > 2000) {
        return res.status(400).json({ success: false, error: "Body (1-2000 chars) is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      const target = targets[0];
      if (!target) return res.status(404).json({ success: false, error: "No such user." });
      if (target.id === profile.id) {
        return res.status(400).json({ success: false, error: "Invalid target." });
      }
      // Blocked by the recipient: they don't want my messages.
      const blocked = await db
        .select({ blockerId: socialBlocks.blockerId })
        .from(socialBlocks)
        .where(
          and(
            eq(socialBlocks.blockerId, target.id),
            eq(socialBlocks.blockedId, profile.id),
          ),
        )
        .limit(1);
      if (blocked[0]) {
        return res.status(403).json({ success: false, error: "You cannot message this user." });
      }

      // Idempotent send: weak-network retries reuse the client-generated
      // clientId — same (sender, clientId) returns the original row, never
      // a duplicate. Invalid keys are ignored (legacy non-idempotent path).
      const rawClientId = req.body?.clientId;
      const clientId =
        typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId)
          ? rawClientId
          : null;
      const durationMs = Math.max(
        0,
        Math.min(900_000, Number(req.body?.durationMs) || 0),
      );
        const mapOutbound = async (r) => {
          const signed = await signedMedia(r);
          return {
            id: r.id,
            senderId: "me",
            body: r.body,
            url: signed.url,
            thumbUrl: signed.thumbUrl,
            spoiler: !!r.spoiler,
            edited: !!r.editedAt,
            durationMs: r.durationMs ?? 0,
            reactions: [],
            createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
            clientId: r.clientId ?? null,
          };
        };

      if (clientId) {
        const dup = await db
          .select()
          .from(socialMessages)
          .where(
            and(
              eq(socialMessages.senderId, profile.id),
              eq(socialMessages.clientId, clientId),
            ),
          )
          .limit(1);
        if (dup[0]) {
          safely(invalidateThreadCaches(profile.id, target.id));
          return res.json({ success: true, deduped: true, message: await mapOutbound(dup[0]) });
        }
      }

      let row;
      try {
        const rows = await db
          .insert(socialMessages)
          .values({ senderId: profile.id, recipientId: target.id, body, clientId, durationMs })
          .returning();
        row = rows[0];
      } catch (error) {
        // Lost race between the pre-check and the insert (double-tap on a
        // dying connection): the partial unique index fired — return the winner.
        if (error?.code === "23505" && clientId) {
          const dup = await db
            .select()
            .from(socialMessages)
            .where(
              and(
                eq(socialMessages.senderId, profile.id),
                eq(socialMessages.clientId, clientId),
              ),
            )
            .limit(1);
          if (dup[0]) {
            safely(invalidateThreadCaches(profile.id, target.id));
            return res.json({ success: true, deduped: true, message: await mapOutbound(dup[0]) });
          }
        }
        throw error;
      }
      safely(trackSocialEvent({ profileId: profile.id, eventType: "dm" }));
      // Live delivery: WS fan-out + resume outbox (poll is only the fallback).
      const insertedAt = Date.now();
      const bus = await publishDmToRecipient({
        recipientProfileId: target.id,
        msg: buildDmMsg({
          id: row.id,
          fromUsername: profile.username,
          toUsername: String(req.params.username),
          body,
          createdAtMs: createdAtMsOf(row.createdAt),
          clientId,
          durationMs,
        }),
      });
      safely(pushDmUnlessOnline(target.id, {
        title: `New message from ${profile.displayName || profile.username}`,
        body: body.slice(0, 140),
        url: `/messages/${profile.username}`,
      }));
      safely(invalidateThreadCaches(profile.id, target.id));
      logger.info(
        `[DM] send ${profile.username}->${req.params.username} total=${Date.now() - sendT0}ms db=${insertedAt - sendT0}ms bus=${bus.ms}ms busOk=${bus.ok} receivers=${bus.receivers}`,
      );
      return res.status(201).json({
        success: true,
        message: await mapOutbound(row),
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/forward { id, srcRoom?, target } — Telegram
// parity forward. Source: a DM message (must be mine or addressed to me) or
// a room message (membership-gated via srcRoom). Target: a peer username or
// a room ref. Attribution rides the body prefix (no schema change); media
// copies the canonical private-bucket url — the object re-reads under new
// presigned urls on every render, and the source delete keeps purging it.
router.post(
  "/messages/forward",
  socialAuth,
  dmLimiter.middleware(),
  async (req, res, next) => {
    try {
      const id = String(req.body?.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;

      // ── source: room message (membership required) or DM message ──
      let src = null;
      let srcAuthor = "";
      const srcRoomRaw = typeof req.body?.srcRoom === "string" ? req.body.srcRoom : "";
      if (srcRoomRaw) {
        const gate = await roomGate(profile.id, srcRoomRaw, false);
        if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
        const rows = await db
          .select()
          .from(socialRoomMessages)
          .where(and(eq(socialRoomMessages.id, id), eq(socialRoomMessages.room, gate.room)))
          .limit(1);
        src = rows[0];
      } else {
        const rows = await db
          .select()
          .from(socialMessages)
          .where(
            and(
              eq(socialMessages.id, id),
              or(eq(socialMessages.senderId, profile.id), eq(socialMessages.recipientId, profile.id)),
            ),
          )
          .limit(1);
        src = rows[0];
      }
      if (!src) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      if (src.senderId && src.senderId !== profile.id) {
        const authors = await db
          .select({ username: platformProfiles.username })
          .from(platformProfiles)
          .where(eq(platformProfiles.id, src.senderId))
          .limit(1);
        srcAuthor = authors[0]?.username ?? "";
      }

      // ── target: room ref or peer username ──
      const target = req.body?.target || {};
      const targetRoom = typeof target.room === "string" ? target.room : "";
      const targetPeer = typeof target.peer === "string" ? target.peer.trim() : "";
      if (!targetRoom && !targetPeer) {
        return res.status(400).json({ success: false, error: "Forward target is required." });
      }
      const attributed = srcAuthor
        ? `Forwarded from @${srcAuthor}\n${src.body || ""}`.trim()
        : src.body || "";

      if (targetRoom) {
        const gate = await roomGate(profile.id, targetRoom, true);
        if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
        const inserted = await db
          .insert(socialRoomMessages)
          .values({
            room: gate.room,
            senderId: profile.id,
            body: attributed,
            durationMs: Math.max(0, Math.min(900_000, src.durationMs || 0)),
            spoiler: !!src.spoiler,
            url: src.url || "",
            thumbUrl: src.thumbUrl || "",
          })
          .returning();
        const row = inserted[0];
        const frameMedia = await presignMediaPair(row.url || "", row.thumbUrl || "");
        const msg = buildRoomMsg({
          id: row.id,
          fromUsername: profile.username,
          room: gate.room,
          body: row.body,
          url: frameMedia.url,
          thumbUrl: frameMedia.thumbUrl,
          spoiler: !!row.spoiler,
          createdAtMs: createdAtMsOf(row.createdAt),
          durationMs: row.durationMs ?? 0,
        });
        const fan = await fanRoomFrame({ memberIds: gate.members.filter((m) => m !== profile.id), msg });
        safely(invalidateRoomCaches(gate.room));
        logger.info(`[room] ${gate.room} forward by ${profile.username} fan=${fan.ok}/${fan.total}`);
        return res.status(201).json({
          success: true,
          message: (await mapRoomPage([row], profile.id, []))[0] ?? null,
        });
      }

      // DM target — same block/duplication rules as a plain send.
      const targetsP = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, targetPeer))
        .limit(1);
      const peer = targetsP[0];
      if (!peer) return res.status(404).json({ success: false, error: "No such user." });
      if (peer.id === profile.id) {
        return res.status(400).json({ success: false, error: "Invalid target." });
      }
      const blocked = await db
        .select({ blockerId: socialBlocks.blockerId })
        .from(socialBlocks)
        .where(and(eq(socialBlocks.blockerId, peer.id), eq(socialBlocks.blockedId, profile.id)))
        .limit(1);
      if (blocked[0]) {
        return res.status(403).json({ success: false, error: "You cannot message this user." });
      }
      const inserted = await db
        .insert(socialMessages)
        .values({
          senderId: profile.id,
          recipientId: peer.id,
          body: attributed,
          durationMs: Math.max(0, Math.min(900_000, src.durationMs || 0)),
          spoiler: !!src.spoiler,
          url: src.url || "",
          thumbUrl: src.thumbUrl || "",
        })
        .returning();
      const row = inserted[0];
      const frameMedia = await presignMediaPair(row.url || "", row.thumbUrl || "");
      safely(publishDmToRecipient({
        recipientProfileId: peer.id,
        msg: buildDmMsg({
          id: row.id,
          fromUsername: profile.username,
          toUsername: targetPeer,
          body: row.body,
          url: frameMedia.url,
          thumbUrl: frameMedia.thumbUrl,
          spoiler: !!row.spoiler,
          createdAtMs: createdAtMsOf(row.createdAt),
        }),
      }));
      safely(pushDmUnlessOnline(peer.id, {
        title: `Forwarded message from ${profile.displayName || profile.username}`,
        body: row.body.slice(0, 140),
        url: `/messages/${profile.username}`,
      }));
      safely(invalidateThreadCaches(profile.id, peer.id));
      return res.status(201).json({
        success: true,
        message: {
          id: row.id,
          senderId: "me",
          body: row.body,
          url: (await presignMediaPair(row.url || "", row.thumbUrl || "")).url,
          thumbUrl: frameMedia.thumbUrl,
          spoiler: !!row.spoiler,
          durationMs: row.durationMs ?? 0,
          reactions: [],
          createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/:username/photo — immediate-send photo
// (multipart: photo + optional caption/spoiler/clientId). No staging: the
// message row is created in the same request, so orphans are impossible.
router.post(
  "/messages/:username/photo",
  socialAuth,
  dmLimiter.middleware(),
  (req, res, next) => {
    socialUpload.single("photo")(req, res, async (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ success: false, error: "Photo must be under 8MB." });
        }
        return next(err);
      }
      try {
        const profile = await ownProfileOr409(req, res);
        if (!profile) return;
        const file = req.file;
        if (!file?.buffer?.length) {
          return res.status(400).json({ success: false, error: "No photo uploaded." });
        }
        const targets = await db
          .select({ id: platformProfiles.id })
          .from(platformProfiles)
          .where(eq(platformProfiles.username, String(req.params.username)))
          .limit(1);
        const target = targets[0];
        if (!target) return res.status(404).json({ success: false, error: "No such user." });
        if (target.id === profile.id) {
          return res.status(400).json({ success: false, error: "Invalid target." });
        }

        const caption = String(req.body?.caption || "").trim().slice(0, 2000);
        const spoiler = String(req.body?.spoiler || "") === "true";
        const rawClientId = req.body?.clientId;
        const clientId =
          typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId)
            ? rawClientId
            : null;

          const mapOutbound = async (r) => {
            const signed = await signedMedia(r);
            return {
              id: r.id,
              senderId: "me",
              body: r.body,
              url: signed.url,
              thumbUrl: signed.thumbUrl,
              spoiler: !!r.spoiler,
              edited: !!r.editedAt,
              durationMs: r.durationMs ?? 0,
              reactions: [],
              createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
              clientId: r.clientId ?? null,
            };
          };

        if (clientId) {
          const dup = await db
            .select()
            .from(socialMessages)
            .where(
              and(
                eq(socialMessages.senderId, profile.id),
                eq(socialMessages.clientId, clientId),
              ),
            )
            .limit(1);
          if (dup[0]) {
            safely(invalidateThreadCaches(profile.id, target.id));
            return res.json({ success: true, deduped: true, message: await mapOutbound(dup[0]) });
          }
        }

        let stored;
        try {
          stored = await storeMessagePhoto(file.buffer, file.originalname, file.mimetype);
        } catch (error) {
          return res.status(400).json({ success: false, error: error?.message || "Upload failed." });
        }

        let row;
        try {
          const rows = await db
            .insert(socialMessages)
            .values({
              senderId: profile.id,
              recipientId: target.id,
              body: caption,
              url: stored.url,
              thumbUrl: stored.thumbUrl,
              spoiler,
              clientId,
            })
            .returning();
          row = rows[0];
        } catch (error) {
          if (error?.code === "23505" && clientId) {
            const dup = await db
              .select()
              .from(socialMessages)
              .where(
                and(
                  eq(socialMessages.senderId, profile.id),
                  eq(socialMessages.clientId, clientId),
                ),
              )
              .limit(1);
            if (dup[0]) {
              safely(invalidateThreadCaches(profile.id, target.id));
              return res.json({ success: true, deduped: true, message: await mapOutbound(dup[0]) });
            }
          }
          throw error;
        }
        safely(trackSocialEvent({ profileId: profile.id, eventType: "dm" }));
        // RT frame rides a signed URL (outbox replay lives ≤24h — presign
        // TTL covers it; history re-signs fresh every render).
        const frameMedia = await presignMediaPair(stored.url, stored.thumbUrl || "");
        safely(publishDmToRecipient({
          recipientProfileId: target.id,
          msg: buildDmMsg({
            id: row.id,
            fromUsername: profile.username,
            toUsername: String(req.params.username),
            body: caption,
            url: frameMedia.url,
            thumbUrl: frameMedia.thumbUrl,
            spoiler,
            createdAtMs: createdAtMsOf(row.createdAt),
            clientId,
          }),
        }));
        safely(pushDmUnlessOnline(target.id, {
          title: `New photo from ${profile.displayName || profile.username}`,
          body: caption.slice(0, 140),
          url: `/messages/${profile.username}`,
        }));
        safely(invalidateThreadCaches(profile.id, target.id));
        return res.status(201).json({ success: true, message: await mapOutbound(row) });
      } catch (error) {
        return next(error);
      }
    });
  },
);

// POST /api/hub/social/messages/:username/audio — immediate-send voice note
// (multipart: audio + optional caption/durationMs/clientId). Same shape as
// the photo route: no staging, row created in-request, orphans impossible.
// Duration rides the row (duration_ms) so history renders waveforms offline.
router.post(
  "/messages/:username/audio",
  socialAuth,
  dmLimiter.middleware(),
  (req, res, next) => {
    // Voice notes AND uploaded songs: one route (web sends kind=audio always;
    // songs also carry caption=":audio:Title|"). 30MB multer for full songs.
    messageMediaUpload.single("audio")(req, res, async (err) => {
      if (err) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ success: false, error: "Audio must be under 30MB." });
        }
        return next(err);
      }
      try {
        const profile = await ownProfileOr409(req, res);
        if (!profile) return;
        const file = req.file;
        if (!file?.buffer?.length) {
          return res.status(400).json({ success: false, error: "No audio uploaded." });
        }
        const targets = await db
          .select({ id: platformProfiles.id })
          .from(platformProfiles)
          .where(eq(platformProfiles.username, String(req.params.username)))
          .limit(1);
        const target = targets[0];
        if (!target) return res.status(404).json({ success: false, error: "No such user." });
        if (target.id === profile.id) {
          return res.status(400).json({ success: false, error: "Invalid target." });
        }

        const caption = String(req.body?.caption || "").trim().slice(0, 2000);
        const durationMs = Math.max(
          0,
          Math.min(900_000, Number(req.body?.durationMs) || 0),
        );
        const rawClientId = req.body?.clientId;
        const clientId =
          typeof rawClientId === "string" && /^[A-Za-z0-9-]{8,64}$/.test(rawClientId)
            ? rawClientId
            : null;

          const mapOutbound = async (r) => {
            // Audio/file rows deliberately ship thumbUrl "" (the old shape).
            const url = await presignMediaPair(r.url || "", "");
            return {
              id: r.id,
              senderId: "me",
              body: r.body,
              url: url.url,
              thumbUrl: "",
              spoiler: false,
              edited: !!r.editedAt,
              durationMs: r.durationMs ?? 0,
              reactions: [],
              createdAt: r.createdAt?.toISOString?.() ?? r.createdAt,
              clientId: r.clientId ?? null,
            };
          };

        if (clientId) {
          const dup = await db
            .select()
            .from(socialMessages)
            .where(
              and(
                eq(socialMessages.senderId, profile.id),
                eq(socialMessages.clientId, clientId),
              ),
            )
            .limit(1);
          if (dup[0]) {
            safely(invalidateThreadCaches(profile.id, target.id));
            return res.json({ success: true, deduped: true, message: await mapOutbound(dup[0]) });
          }
        }

        let stored;
        try {
          // Songs and txt-file overflow both ride this route: the web sets
          // kind=file + caption=":file:Name|" for documents.
          stored =
            String(req.body?.kind || "audio") === "file"
              ? await storeMessageFile(file.buffer, file.originalname, file.mimetype)
              : await storeMessageAudio(file.buffer, file.originalname, file.mimetype);
        } catch (error) {
          return res.status(400).json({ success: false, error: error?.message || "Upload failed." });
        }

        let row;
        try {
          const rows = await db
            .insert(socialMessages)
            .values({
              senderId: profile.id,
              recipientId: target.id,
              body: caption,
              url: stored.url,
              durationMs,
              clientId,
            })
            .returning();
          row = rows[0];
        } catch (error) {
          if (error?.code === "23505" && clientId) {
            const dup = await db
              .select()
              .from(socialMessages)
              .where(
                and(
                  eq(socialMessages.senderId, profile.id),
                  eq(socialMessages.clientId, clientId),
                ),
              )
              .limit(1);
            if (dup[0]) {
              safely(invalidateThreadCaches(profile.id, target.id));
              return res.json({ success: true, deduped: true, message: await mapOutbound(dup[0]) });
            }
          }
          throw error;
        }
        safely(trackSocialEvent({ profileId: profile.id, eventType: "dm" }));
        // RT frame rides a signed URL (same window logic as the photo path).
        const frameMedia = await presignMediaPair(stored.url, "");
        safely(publishDmToRecipient({
          recipientProfileId: target.id,
          msg: buildDmMsg({
            id: row.id,
            fromUsername: profile.username,
            toUsername: String(req.params.username),
            body: caption,
            url: frameMedia.url,
            createdAtMs: createdAtMsOf(row.createdAt),
            clientId,
            durationMs,
          }),
        }));
        safely(pushDmUnlessOnline(target.id, {
          title: `Voice note from ${profile.displayName || profile.username}`,
          body: caption.slice(0, 140) || "🎤 Voice message",
          url: `/messages/${profile.username}`,
        }));
        safely(invalidateThreadCaches(profile.id, target.id));
        return res.status(201).json({ success: true, message: await mapOutbound(row) });
      } catch (error) {
        return next(error);
      }
    });
  },
);

// POST /api/hub/social/messages/:username/:id/reactions { emoji } — toggle.
// Pair-scoped (the message must belong to this thread), PK toggle, GROUP BY
// summary. Same contract as the WS React frame (shared validation rule).
router.post(
  "/messages/:username/:id/reactions",
  socialAuth,
  voteLimiter.middleware(),
  async (req, res, next) => {
    try {
      const messageId = String(req.params.id);
      if (!/^[0-9a-f-]{36}$/i.test(messageId)) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const emoji = String(req.body?.emoji || "");
      if (!isValidReactionEmoji(emoji)) {
        return res.status(400).json({ success: false, error: "Invalid emoji." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      const target = targets[0];
      if (!target) return res.status(404).json({ success: false, error: "No such user." });

      // Pair scope check: no cross-thread oracle (same rule as Rust).
      const scope = await db
        .select({ id: socialMessages.id })
        .from(socialMessages)
        .where(
          and(
            eq(socialMessages.id, messageId),
            sql`((sender_id = ${profile.id} AND recipient_id = ${target.id})
              OR (sender_id = ${target.id} AND recipient_id = ${profile.id}))`,
          ),
        )
        .limit(1);
      if (!scope[0]) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }

      const clean = emoji.trim();
      const deleted = await db
        .delete(socialMessageReactions)
        .where(
          and(
            eq(socialMessageReactions.messageId, messageId),
            eq(socialMessageReactions.profileId, profile.id),
            eq(socialMessageReactions.emoji, clean),
          ),
        )
        .returning({ emoji: socialMessageReactions.emoji });
      let reacted;
      if (deleted.length === 0) {
        await db.insert(socialMessageReactions).values({
          messageId,
          profileId: profile.id,
          emoji: clean,
        });
        reacted = true;
      } else {
        reacted = false;
      }
      const summary = await db
        .select({
          emoji: socialMessageReactions.emoji,
          count: sql`COUNT(*)::int`,
          chosen: sql`BOOL_OR(${socialMessageReactions.profileId} = ${profile.id})`,
        })
        .from(socialMessageReactions)
        .where(eq(socialMessageReactions.messageId, messageId))
        .groupBy(socialMessageReactions.emoji)
        .orderBy(socialMessageReactions.emoji);
      // Counts changed — drop cached thread views of this pair (≤15s stale
      // otherwise). The actor already has the fresh summary below.
      safely(invalidateThreadCaches(profile.id, target.id));
      return res.json({
        success: true,
        reacted,
        reactions: summary.map((r) => ({
          emoji: r.emoji,
          count: r.count ?? 0,
          chosen: !!r.chosen,
        })),
      });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/hub/social/messages/:username/pin { id } — pin for ME in this
// thread (cross-device pin bar; replaces the localStorage-only pin).
router.post(
  "/messages/:username/pin",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const messageId = String(req.body?.id || "");
      if (!/^[0-9a-f-]{36}$/i.test(messageId)) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const targets = await db
        .select({ id: platformProfiles.id })
        .from(platformProfiles)
        .where(eq(platformProfiles.username, String(req.params.username)))
        .limit(1);
      const target = targets[0];
      if (!target) return res.status(404).json({ success: false, error: "No such user." });
      const rows = await db
        .select({
          id: socialMessages.id,
          body: socialMessages.body,
          createdAt: socialMessages.createdAt,
        })
        .from(socialMessages)
        .where(
          and(
            eq(socialMessages.id, messageId),
            sql`((sender_id = ${profile.id} AND recipient_id = ${target.id})
              OR (sender_id = ${target.id} AND recipient_id = ${profile.id}))`,
          ),
        )
        .limit(1);
      const msg = rows[0];
      if (!msg) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      await db
        .insert(socialPins)
        .values({ ownerId: profile.id, partnerId: target.id, messageId })
        .onConflictDoUpdate({
          target: [socialPins.ownerId, socialPins.partnerId],
          set: { messageId, createdAt: new Date().toISOString() },
        });
      // Pin rides the first-page cache payload — drop it so the bar updates.
      safely(invalidateThreadCaches(profile.id, target.id));
      return res.json({
        success: true,
        pinned: {
          body: msg.body,
          createdAt: msg.createdAt?.toISOString?.() ?? msg.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/messages/:username/pin — clear my pin in this thread.
router.delete("/messages/:username/pin", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const targets = await db
      .select({ id: platformProfiles.id })
      .from(platformProfiles)
      .where(eq(platformProfiles.username, String(req.params.username)))
      .limit(1);
    const target = targets[0];
    if (!target) return res.status(404).json({ success: false, error: "No such user." });
    await db
      .delete(socialPins)
      .where(
        and(
          eq(socialPins.ownerId, profile.id),
          eq(socialPins.partnerId, target.id),
        ),
      );
    safely(invalidateThreadCaches(profile.id, target.id));
    return res.json({ success: true, unpinned: true });
  } catch (error) {
    return next(error);
  }
});

// ══════════════════════════════════════════════════════════════════════
// SAVED MESSAGES / MUTE / BLOCK / CLEAR
// ══════════════════════════════════════════════════════════════════════

const UUID_RE = /^[0-9a-f-]{36}$/i;

// Resolve a partner username to a profile id (404 when unknown).
async function targetProfileOr404(req, res) {
  const targets = await db
    .select({ id: platformProfiles.id })
    .from(platformProfiles)
    .where(eq(platformProfiles.username, String(req.params.username).toLowerCase()))
    .limit(1);
  const target = targets[0];
  if (!target) {
    res.status(404).json({ success: false, error: "No such user." });
    return null;
  }
  return target;
}

// POST /api/hub/social/messages/saved/toggle { id, room? } — save/unsave a
// message I was part of: DMs (sender/recipient), or any message in a room
// whose threads I can read (room = g:/c:/r: ref; scope-checked via
// roomGate). 201 created / 200 removed.
router.post(
  "/messages/saved/toggle",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const messageId = String(req.body?.id || "");
      if (!UUID_RE.test(messageId)) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const roomRef = req.body?.room ? parseRoomRef(req.body.room) : null;
      if (req.body?.room && !roomRef) {
        return res.status(400).json({ success: false, error: "Invalid room." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;

      // Room message: membership + visibility gate, then save by the
      // roomMessageId column (PK was replaced by partial uniques — 0064).
      if (roomRef) {
        const gate = await roomGate(profile.id, req.body.room, false);
        if (!gate.ok) return res.status(gate.status).json({ success: false, error: gate.error });
        const row = await db
          .select({ id: socialRoomMessages.id })
          .from(socialRoomMessages)
          .where(and(eq(socialRoomMessages.id, messageId), eq(socialRoomMessages.room, gate.room)))
          .limit(1);
        if (!row[0]) {
          return res.status(404).json({ success: false, error: "Message not found." });
        }
        const existing = await db
          .select({ roomMessageId: socialMessageSaves.roomMessageId })
          .from(socialMessageSaves)
          .where(
            and(
              eq(socialMessageSaves.profileId, profile.id),
              eq(socialMessageSaves.roomMessageId, messageId),
            ),
          )
          .limit(1);
        if (existing[0]) {
          await db
            .delete(socialMessageSaves)
            .where(
              and(
                eq(socialMessageSaves.profileId, profile.id),
                eq(socialMessageSaves.roomMessageId, messageId),
              ),
            );
          return res.json({ success: true, saved: false });
        }
        await db
          .insert(socialMessageSaves)
          .values({ profileId: profile.id, roomMessageId: messageId });
        return res.status(201).json({ success: true, saved: true });
      }

      const mine = await db
        .select({ id: socialMessages.id })
        .from(socialMessages)
        .where(
          and(
            eq(socialMessages.id, messageId),
            sql`(${socialMessages.senderId} = ${profile.id} OR ${socialMessages.recipientId} = ${profile.id})`,
          ),
        )
        .limit(1);
      if (!mine[0]) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      const existing = await db
        .select({ messageId: socialMessageSaves.messageId })
        .from(socialMessageSaves)
        .where(
          and(
            eq(socialMessageSaves.profileId, profile.id),
            eq(socialMessageSaves.messageId, messageId),
          ),
        )
        .limit(1);
      if (existing[0]) {
        await db
          .delete(socialMessageSaves)
          .where(
            and(
              eq(socialMessageSaves.profileId, profile.id),
              eq(socialMessageSaves.messageId, messageId),
            ),
          );
        return res.json({ success: true, saved: false });
      }
      await db
        .insert(socialMessageSaves)
        .values({ profileId: profile.id, messageId })
        .onConflictDoNothing();
      return res.status(201).json({ success: true, saved: true });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/hub/social/messages/saved — declared before /messages/:username
// (above); this is the registration-order note, the handler itself moved up.

// POST /api/hub/social/threads/:username/mute — mute notifications/badges.
router.post(
  "/threads/:username/mute",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const target = await targetProfileOr404(req, res);
      if (!target) return;
      if (target.id === profile.id) {
        return res.status(400).json({ success: false, error: "Invalid target." });
      }
      await db
        .insert(socialMutes)
        .values({ profileId: profile.id, targetId: target.id })
        .onConflictDoNothing();
      return res.status(201).json({ success: true, muted: true });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/threads/:username/mute — unmute.
router.delete("/threads/:username/mute", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const target = await targetProfileOr404(req, res);
    if (!target) return;
    await db
      .delete(socialMutes)
      .where(
        and(
          eq(socialMutes.profileId, profile.id),
          eq(socialMutes.targetId, target.id),
        ),
      );
    return res.json({ success: true, muted: false });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/threads/muted/usernames — usernames I muted.
router.get("/threads/muted/usernames", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const rows = await db
      .select({ username: platformProfiles.username })
      .from(socialMutes)
      .innerJoin(platformProfiles, eq(platformProfiles.id, socialMutes.targetId))
      .where(eq(socialMutes.profileId, profile.id));
    return res.json({ success: true, mutedUsernames: rows.map((r) => r.username) });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/social/threads/:username/block — block (they can't message me).
router.post(
  "/threads/:username/block",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const target = await targetProfileOr404(req, res);
      if (!target) return;
      if (target.id === profile.id) {
        return res.status(400).json({ success: false, error: "Invalid target." });
      }
      await db
        .insert(socialBlocks)
        .values({ blockerId: profile.id, blockedId: target.id })
        .onConflictDoNothing();
      return res.status(201).json({ success: true, blocked: true });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/threads/:username/block — unblock.
router.delete("/threads/:username/block", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const target = await targetProfileOr404(req, res);
    if (!target) return;
    await db
      .delete(socialBlocks)
      .where(
        and(
          eq(socialBlocks.blockerId, profile.id),
          eq(socialBlocks.blockedId, target.id),
        ),
      );
    return res.json({ success: true, blocked: false });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/social/threads/blocked/usernames — users I blocked.
router.get("/threads/blocked/usernames", socialAuth, async (req, res, next) => {
  try {
    const profile = await ownProfileOr409(req, res);
    if (!profile) return;
    const rows = await db
      .select({ username: platformProfiles.username })
      .from(socialBlocks)
      .innerJoin(platformProfiles, eq(platformProfiles.id, socialBlocks.blockedId))
      .where(eq(socialBlocks.blockerId, profile.id));
    return res.json({ success: true, blockedUsernames: rows.map((r) => r.username) });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/social/messages/:username/history — clear the 1:1 thread
// (both sides; explicit user confirm in UI). Returns the removed count.
router.delete(
  "/messages/:username/history",
  socialAuth,
  saveLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const target = await targetProfileOr404(req, res);
      if (!target) return;
      const removed = await db
        .delete(socialMessages)
        .where(
          sql`((sender_id = ${profile.id} AND recipient_id = ${target.id})
            OR (sender_id = ${target.id} AND recipient_id = ${profile.id}))`,
        )
        .returning({ id: socialMessages.id });
      safely(invalidateThreadCaches(profile.id, target.id));
      return res.json({ success: true, deleted: removed.length });
    } catch (error) {
      return next(error);
    }
  },
);

// PATCH /api/hub/social/messages/:username/:id — edit own text message.
// Sticker/photo messages (url set) are not editable, mirroring Telegram.
router.patch(
  "/messages/:username/:id",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const body = String(req.body?.body || "").trim();
      if (!body || body.length > 2000) {
        return res.status(400).json({ success: false, error: "Body (1-2000 chars) is required." });
      }
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const updated = await db.transaction(async (tx) => {
        const rows = await tx
          .select()
          .from(socialMessages)
          .where(
            and(
              eq(socialMessages.id, String(req.params.id)),
              eq(socialMessages.senderId, profile.id),
            ),
          )
          .limit(1)
          .for("update");
        const row = rows[0];
        if (!row || row.url) return null;
        const out = await tx
          .update(socialMessages)
          .set({ body, editedAt: new Date() })
          .where(eq(socialMessages.id, row.id))
          .returning();
        return out[0] ?? null;
      });
      if (!updated) {
        return res.status(404).json({ success: false, error: "Message not found or not editable." });
      }
      // Edited body must surface instantly (≤ cache TTL otherwise).
      try {
        const other = await db
          .select({ id: platformProfiles.id })
          .from(platformProfiles)
          .where(eq(platformProfiles.username, String(req.params.username)))
          .limit(1);
        if (other[0]) void invalidateThreadCaches(profile.id, other[0].id);
      } catch {
        /* cache is advisory */
      }
      return res.json({
        success: true,
        message: {
          id: updated.id,
          senderId: "me",
          body: updated.body,
          url: updated.url || "",
          thumbUrl: updated.thumbUrl || updated.url || "",
          spoiler: !!updated.spoiler,
          edited: true,
          createdAt: updated.createdAt?.toISOString?.() ?? updated.createdAt,
        },
      });
    } catch (error) {
      return next(error);
    }
  },
);

// DELETE /api/hub/social/messages/:username/:id — delete own message.
router.delete(
  "/messages/:username/:id",
  socialAuth,
  postLimiter.middleware(),
  async (req, res, next) => {
    try {
      const profile = await ownProfileOr409(req, res);
      if (!profile) return;
      const deleted = await db.transaction(async (tx) => {
        const rows = await tx
          .select({ id: socialMessages.id })
          .from(socialMessages)
          .where(
            and(
              eq(socialMessages.id, String(req.params.id)),
              eq(socialMessages.senderId, profile.id),
            ),
          )
          .limit(1)
          .for("update");
        if (!rows[0]) return false;
        await tx.delete(socialMessages).where(eq(socialMessages.id, rows[0].id));
        return true;
      });
      if (!deleted) {
        return res.status(404).json({ success: false, error: "Message not found." });
      }
      try {
        const other = await db
          .select({ id: platformProfiles.id })
          .from(platformProfiles)
          .where(eq(platformProfiles.username, String(req.params.username)))
          .limit(1);
        if (other[0]) void invalidateThreadCaches(profile.id, other[0].id);
      } catch {
        /* cache is advisory */
      }
      return res.json({ success: true, deleted: String(req.params.id) });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
