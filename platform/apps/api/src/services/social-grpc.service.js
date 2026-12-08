/**
 * SocialRead gRPC client — BFF → social-rust (:50051, internal network).
 *
 * One long-lived client (grpc-js reuses a single HTTP/2 channel under the
 * hood with its own connection pool). Proto is loaded once at first use.
 * Reads only — writes stay here on Drizzle (same Postgres).
 *
 * Shapes (JSDoc for reference only; this is a .js file):
 *
 * @typedef  {Object} SocialProfile
 * @property {string} id
 * @property {string} username
 * @property {string} displayName
 * @property {string} avatarUrl
 * @property {string} bio
 * @property {number} followers
 * @property {number} following
 * @property {boolean} isFollowing
 * @property {string} createdAt
 *
 * @typedef  {Object} SocialPost
 * @property {string} id
 * @property {string} authorUsername
 * @property {string} authorDisplayName
 * @property {string} authorAvatarUrl
 * @property {string} body
 * @property {string} groupSlug
 * @property {string} channelSlug
 * @property {string} pluginId
 * @property {number} voteCount
 * @property {number} commentCount
 * @property {boolean} hasVoted
 * @property {string} createdAt
 *
 * @typedef  {Object} SocialComment
 * @property {string} id
 * @property {string} postId
 * @property {string} authorUsername
 * @property {string} authorDisplayName
 * @property {string} authorAvatarUrl
 * @property {string} body
 * @property {number} voteCount
 * @property {boolean} hasVoted
 * @property {string} createdAt
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// social-rust lives at platform/apps/api/social-rust (same repo).
const PROTO_PATH = path.join(
  __dirname,
  "../../social-rust/crates/proto/proto/social.proto",
);

const packageDef = protoLoader.loadSync(PROTO_PATH, {
  keepCase: false, // proto snake_case → JS camelCase
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const social = grpc.loadPackageDefinition(packageDef).social;
const SocialReadService = social.v1.SocialRead;

let client = null;

function getClient() {
  if (!client) {
    const target = process.env.SOCIAL_GRPC_URL || "social-rust:50051";
    client = new SocialReadService(
      target,
      grpc.credentials.createInsecure(),
      {
        // Keep a small internal pool; the feed is the hot path and every
        // extra connection is wasted memory on an 8GB box.
        "grpc.keepalive_time_ms": 30_000,
        "grpc.keepalive_timeout_ms": 10_000,
        "grpc.max_receive_message_length": 4 * 1024 * 1024,
      },
    );
  }
  return client;
}

/**
 * Promisified unary call. Times out fast — the Rust side is LAN-speed.
 * One retry on transient transport codes (CANCELLED / DEADLINE_EXCEEDED /
 * UNAVAILABLE): social-rust restarts on deploy and the 8GB box can stall a
 * call past its deadline. All callers are idempotent reads, so a single
 * retry is safe and turns a deploy blip into ~200ms of extra latency
 * instead of a 500.
 */
const RETRYABLE_GRPC_CODES = new Set([1, 4, 14]);

/**
 * call(method, req, authorization, attempt)
 *
 * `authorization` is the caller's raw `Authorization` header value
 * ("Bearer <jwt>", verbatim). social-rust now verifies that JWT (HS256,
 * same JWT_ACCESS_SECRET) and keys every personalized/DM read on it —
 * NOT forwarding it degrades authenticated users to anonymous and 401s
 * their inbox/thread reads entirely.
 */
function call(method, req, authorization, attempt = 0) {
  const deadline = new Date(Date.now() + 3_000);
  let metadata;
  if (authorization) {
    metadata = new grpc.Metadata();
    metadata.add("authorization", authorization);
  }
  return new Promise((resolve, reject) => {
    getClient()[method](req, { deadline, metadata }, (err, res) => {
      if (err) {
        // grpc status codes: 5 = NOT_FOUND, 3 = INVALID_ARGUMENT, 14 = UNAVAILABLE
        const code = err.code;
        if (attempt === 0 && RETRYABLE_GRPC_CODES.has(code)) {
          setTimeout(
            () => call(method, req, authorization, 1).then(resolve, reject),
            200,
          );
          return;
        }
        reject(Object.assign(err, { grpcCode: code }));
        return;
      }
      resolve(res);
    });
  });
}

// ── mappers (snake_case in, camelCase out) ──────────────────────────────

const mapProfile = (p) => ({
  id: p.id,
  username: p.username,
  displayName: p.displayName || p.display_name || "",
  avatarUrl: p.avatarUrl || p.avatar_url || "",
  bio: p.bio || "",
  followers: Number(p.followers || 0),
  following: Number(p.following || 0),
  isFollowing: Boolean(p.isFollowing ?? p.is_following),
  createdAt: p.createdAt || p.created_at,
});

const mapPost = (p) => ({
  id: p.id,
  authorUsername: p.authorUsername || p.author_username || "",
  authorDisplayName: p.authorDisplayName || p.author_display_name || "",
  authorAvatarUrl: p.authorAvatarUrl || p.author_avatar_url || "",
  body: p.body,
  groupSlug: p.groupSlug || p.group_slug || "",
  channelSlug: p.channelSlug || p.channel_slug || "",
  pluginId: p.pluginId || p.plugin_id || "",
  voteCount: Number(p.voteCount ?? p.vote_count ?? 0),
  commentCount: Number(p.commentCount ?? p.comment_count ?? 0),
  hasVoted: Boolean(p.hasVoted ?? p.has_voted),
  createdAt: p.createdAt || p.created_at,
});

const mapComment = (c) => ({
  id: c.id,
  postId: c.postId || c.post_id,
  authorUsername: c.authorUsername || c.author_username || "",
  authorDisplayName: c.authorDisplayName || c.author_display_name || "",
  authorAvatarUrl: c.authorAvatarUrl || c.author_avatar_url || "",
  body: c.body,
  voteCount: Number(c.voteCount ?? c.vote_count ?? 0),
  hasVoted: Boolean(c.hasVoted ?? c.has_voted),
  createdAt: c.createdAt || c.created_at,
});

const mapStory = (s) => ({
  id: s.id,
  authorUsername: s.authorUsername || s.author_username || "",
  authorDisplayName: s.authorDisplayName || s.author_display_name || "",
  authorAvatarUrl: s.authorAvatarUrl || s.author_avatar_url || "",
  body: s.body || "",
  durationMs: Number(s.durationMs ?? s.duration_ms ?? 0),
  seen: Boolean(s.seen),
  viewCount: Number(s.viewCount ?? s.view_count ?? 0),
  createdAt: s.createdAt || s.created_at,
  expiresAt: s.expiresAt || s.expires_at,
});

// ── exported wrappers ───────────────────────────────────────────────────

/**
 * @param {Object} opts
 * @param {string} [opts.cursor]
 * @param {number} [opts.limit]
 * @param {"new"|"hot"} [opts.sort]
 * @param {string} [opts.viewerUsername]
 * @param {string} [opts.authorUsername]
 * @param {string} [opts.groupSlug]
 * @param {string} [opts.channelSlug]
 * @returns {Promise<{posts: SocialPost[], nextCursor: string}>}
 */
export async function getFeed(opts, authorization) {
  const res = await call(
    "getFeed",
    {
      page: { cursor: opts.cursor || "", limit: opts.limit || 20 },
      sort: opts.sort === "hot" ? "FEED_SORT_HOT" : "FEED_SORT_NEW",
      viewerUsername: opts.viewerUsername || "",
      authorUsername: opts.authorUsername || "",
      groupSlug: opts.groupSlug || "",
      channelSlug: opts.channelSlug || "",
    },
    authorization,
  );
  return {
    posts: (res.posts || []).map(mapPost),
    nextCursor: res.nextCursor || res.next_cursor || "",
  };
}

/**
 * @param {Object} opts
 * @param {string} [opts.viewerUsername]
 * @param {string} [opts.authorUsername]
 * @param {number} [opts.limit]
 * @returns {Promise<Array>} live stories, newest-first
 */
export async function listStories(opts, authorization) {
  const res = await call(
    "listStories",
    {
      viewerUsername: opts.viewerUsername || "",
      authorUsername: opts.authorUsername || "",
      limit: opts.limit || 50,
    },
    authorization,
  );
  return (res.stories || []).map(mapStory);
}

const mapThreadMsg = (m) => ({
  // Normalized to the BFF thread DTO shape (Date|string tolerant mappers):
  // senderId stays the profile uuid (BFF renders me/them), editedAt is
  // synthesized from the edited flag, empty read_at becomes null.
  id: m.id,
  senderId: m.senderId || m.sender_id,
  body: m.body,
  url: m.url || "",
  thumbUrl: m.thumbUrl || m.thumb_url || m.url || "",
  spoiler: Boolean(m.spoiler),
  editedAt: m.edited ? m.createdAt || m.created_at : null,
  durationMs: Number(m.durationMs ?? m.duration_ms ?? 0),
  createdAt: m.createdAt || m.created_at,
  readAt: m.readAt || m.read_at || null,
  clientId: m.clientId || m.client_id || "",
  // Matches the frontend MessageReaction[] exactly ({emoji, count, chosen}).
  reactions: (m.reactions || []).map((r) => ({
    emoji: r.emoji,
    count: Number(r.count ?? 0),
    chosen: Boolean(r.chosen),
  })),
});

/**
 * Thread page over gRPC (replaces the BFF pair SELECT on the poll path).
 * @returns {Promise<{messages: Array (newest-first), hasMore: boolean}>}
 */
export async function getThread(opts, authorization) {
  const res = await call(
    "getThread",
    {
      viewerUsername: opts.viewerUsername || "",
      withUsername: opts.withUsername || "",
      before: opts.before || "",
      limit: opts.limit || 50,
    },
    authorization,
  );
  return {
    messages: (res.messages || []).map(mapThreadMsg),
    hasMore: Boolean(res.hasMore ?? res.has_more),
  };
}

const mapConversation = (c) => ({
  // Normalized to the keys the BFF inbox mapper reads.
  partner_id: c.partnerId || c.partner_id,
  username: c.username,
  display_name: c.displayName || c.display_name || "",
  avatar_url: c.avatarUrl || c.avatar_url || "",
  body: c.lastBody || c.last_body,
  created_at: c.lastAt || c.last_at,
  last_mine: c.lastMine ?? c.last_mine,
  last_read: c.lastRead || c.last_read || null,
  unread_count: Number(c.unreadCount ?? c.unread_count ?? 0),
});

/**
 * Inbox over gRPC (replaces the BFF DISTINCT ON + 50 subqueries).
 * @returns {Promise<Array>} raw rows, unsorted (BFF sorts + caches)
 */
export async function listConversations(viewerUsername, authorization) {
  const res = await call(
    "listConversations",
    {
      viewerUsername: viewerUsername || "",
    },
    authorization,
  );
  return (res.conversations || []).map(mapConversation);
}
export async function getPost(id, viewerUsername, authorization) {
  const res = await call(
    "getPost",
    {
      id,
      viewerUsername: viewerUsername || "",
    },
    authorization,
  );
  return mapPost(res.post);
}

/**
 * @param {Object} opts
 * @param {string} opts.postId
 * @param {string} [opts.cursor]
 * @param {number} [opts.limit]
 * @param {string} [opts.viewerUsername]
 * @returns {Promise<{comments: SocialComment[], nextCursor: string}>}
 */
export async function listComments(opts, authorization) {
  const res = await call(
    "listComments",
    {
      postId: opts.postId,
      page: { cursor: opts.cursor || "", limit: opts.limit || 50 },
      viewerUsername: opts.viewerUsername || "",
    },
    authorization,
  );
  return {
    comments: (res.comments || []).map(mapComment),
    nextCursor: res.nextCursor || res.next_cursor || "",
  };
}

/**
 * @param {string} username
 * @param {string} [viewerUsername]
 * @param {string} [authorization] — raw `Authorization` header (HS256 JWT)
 * @returns {Promise<SocialProfile>}
 */
export async function getProfile(username, viewerUsername, authorization) {
  const res = await call(
    "getProfile",
    {
      username,
      viewerUsername: viewerUsername || "",
    },
    authorization,
  );
  return mapProfile(res.profile);
}

/**
 * @param {string} viewerUsername
 * @param {number} [limit]
 * @param {string} [authorization] — raw `Authorization` header (HS256 JWT)
 * @returns {Promise<SocialProfile[]>}
 */
export async function listWhoToFollow(viewerUsername, limit = 5, authorization) {
  const res = await call(
    "listWhoToFollow",
    { viewerUsername, limit },
    authorization,
  );
  return (res.profiles || []).map(mapProfile);
}

/**
 * @param {string} query
 * @param {string} [viewerUsername]
 * @param {number} [limit]
 * @param {string} [authorization] — raw `Authorization` header (HS256 JWT)
 * @returns {Promise<SocialProfile[]>}
 */
export async function searchProfiles(query, viewerUsername, limit = 12, authorization) {
  const res = await call(
    "searchProfiles",
    {
      query,
      viewerUsername: viewerUsername || "",
      limit,
    },
    authorization,
  );
  return (res.profiles || []).map(mapProfile);
}
