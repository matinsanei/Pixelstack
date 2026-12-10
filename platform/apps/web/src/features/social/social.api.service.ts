/**
 * Social graph API service — thin axios wrappers over /api/hub/social.
 * Reads are proxied BFF→gRPC→social-rust; writes hit Drizzle directly.
 * Auth is cookie-based (axios `withCredentials: true` already handles it).
 */
import api from "@/services/api";
import type {
  CommentsPage,
  FeedPage,
  FeedSort,
  OwnSocialProfile,
  RoomEntry,
  RoomThreadPage,
  SocialChannel,
  SocialComment,
  SocialConversation,
  SocialGroup,
  SocialMessage,
  SocialPost,
  SocialProfile,
  ThreadPage,
} from "./types";

const BASE = "/api/hub/social";

// ── reads ───────────────────────────────────────────────────────────────

export async function fetchFeed(params: {
  sort?: FeedSort;
  cursor?: string;
  limit?: number;
  author?: string;
  group?: string;
}): Promise<FeedPage> {
  const { data } = await api.get<FeedPage & { success: boolean }>(`${BASE}/feed`, {
    params: {
      sort: params.sort ?? "new",
      cursor: params.cursor,
      limit: params.limit ?? 20,
      author: params.author,
      group: params.group,
    },
  });
  return { posts: data.posts, nextCursor: data.nextCursor };
}

export async function fetchPost(id: string): Promise<SocialPost> {
  const { data } = await api.get<{ post: SocialPost }>(`${BASE}/posts/${id}`);
  return data.post;
}

export async function fetchComments(
  postId: string,
  cursor?: string,
): Promise<CommentsPage> {
  const { data } = await api.get<CommentsPage>(
    `${BASE}/posts/${postId}/comments`,
    { params: { cursor, limit: 50 } },
  );
  return { comments: data.comments, nextCursor: data.nextCursor };
}

export async function fetchProfile(username: string): Promise<SocialProfile> {
  const { data } = await api.get<{ profile: SocialProfile }>(
    `${BASE}/profiles/${encodeURIComponent(username)}`,
  );
  return data.profile;
}

export async function fetchWhoToFollow(): Promise<SocialProfile[]> {
  const { data } = await api.get<{ profiles: SocialProfile[] }>(
    `${BASE}/who-to-follow`,
    { params: { limit: 5 } },
  );
  return data.profiles;
}

export async function searchProfiles(q: string): Promise<SocialProfile[]> {
  const { data } = await api.get<{ profiles: SocialProfile[] }>(`${BASE}/search`, {
    params: { q, limit: 12 },
  });
  return data.profiles;
}

export async function fetchOwnProfile(): Promise<OwnSocialProfile | null> {
  try {
    const { data } = await api.get<{ profile: OwnSocialProfile | null }>(
      `${BASE}/me`,
    );
    return data.profile;
  } catch (error: unknown) {
    // Anonymous browsing is first-class: 401/403 means "signed out", not a
    // failure. (The api interceptor already skips the login bounce for
    // social reads; this turns the rejection into the null the UI expects.)
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) return null;
    throw error;
  }
}

// ── writes ──────────────────────────────────────────────────────────────

export interface PluginStackItem {
  plugin_slug: string;
  version?: number;
  props: Record<string, string | number | boolean>;
  hero?: boolean;
}

export async function createPost(input: {
  body: string;
  group?: string;
  pluginId?: string;
  pluginStack?: PluginStackItem[];
  mediaIds?: Array<string | { id: string; spoiler?: boolean }>;
}): Promise<SocialPost> {
  const { data } = await api.post<{ post: SocialPost }>(`${BASE}/posts`, input);
  return data.post;
}

export interface UploadedMedia {
  id?: string;
  url?: string;
  thumbUrl?: string;
  mime?: string;
  error?: string;
  name?: string;
}

export async function uploadSocialMedia(files: File[]): Promise<UploadedMedia[]> {
  const sliced = files.slice(0, 4);
  const imageEntries: Array<{ idx: number; file: File }> = [];
  const videoEntries: Array<{ idx: number; file: File }> = [];

  sliced.forEach((file, idx) => {
    if (file.type.startsWith("video/")) {
      videoEntries.push({ idx, file });
    } else {
      imageEntries.push({ idx, file });
    }
  });

  const results: UploadedMedia[] = new Array(sliced.length);

  if (imageEntries.length > 0) {
    const form = new FormData();
    for (const { file } of imageEntries) form.append("files", file, file.name);
    const { data } = await api.post<{ items: UploadedMedia[] }>(`${BASE}/media`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    imageEntries.forEach(({ idx }, i) => {
      results[idx] = data.items[i] ?? { error: "Upload failed", name: imageEntries[i].file.name };
    });
  }

  if (videoEntries.length > 0) {
    const form = new FormData();
    for (const { file } of videoEntries) form.append("files", file, file.name);
    const { data } = await api.post<{ items: UploadedMedia[] }>(`${BASE}/media/video`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    videoEntries.forEach(({ idx }, i) => {
      results[idx] = data.items[i] ?? { error: "Upload failed", name: videoEntries[i].file.name };
    });
  }

  return results;
}

export async function togglePostVote(
  postId: string,
): Promise<{ voted: boolean; voteCount: number }> {
  const { data } = await api.post<{ voted: boolean; voteCount: number }>(
    `${BASE}/posts/${postId}/vote`,
  );
  return data;
}

export async function togglePostSave(
  postId: string,
): Promise<{ saved: boolean }> {
  const { data } = await api.post<{ saved: boolean }>(
    `${BASE}/posts/${postId}/save`,
  );
  return data;
}

export async function fetchSavedIds(): Promise<string[]> {
  const { data } = await api.get<{ ids: string[] }>(`${BASE}/saved/ids`);
  return data.ids;
}

export async function fetchVapidKey(): Promise<{ publicKey: string }> {
  const { data } = await api.get<{ publicKey: string }>(`${BASE}/push/vapid-key`);
  return data;
}

export async function subscribePush(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}): Promise<void> {
  await api.post(`${BASE}/push/subscribe`, input);
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  await api.delete(`${BASE}/push/subscribe`, { data: { endpoint } });
}

export async function deletePost(postId: string): Promise<void> {
  await api.delete(`${BASE}/posts/${postId}`);
}

export async function createComment(
  postId: string,
  body: string,
): Promise<SocialComment> {
  const { data } = await api.post<{ comment: SocialComment }>(
    `${BASE}/posts/${postId}/comments`,
    { body },
  );
  return data.comment;
}

export async function toggleCommentVote(
  commentId: string,
): Promise<{ voted: boolean; voteCount: number }> {
  const { data } = await api.post<{ voted: boolean; voteCount: number }>(
    `${BASE}/comments/${commentId}/vote`,
  );
  return data;
}

export async function followUser(username: string): Promise<void> {
  await api.post(`${BASE}/follows`, { username });
}

export async function unfollowUser(username: string): Promise<void> {
  await api.delete(`${BASE}/follows/${encodeURIComponent(username)}`);
}

export interface FollowCard {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  age?: number | null;
}

export async function fetchFollowing(username?: string): Promise<FollowCard[]> {
  const { data } = await api.get<{ profiles: FollowCard[] }>(`${BASE}/follows/following`, {
    params: username ? { username } : undefined,
  });
  return data.profiles ?? [];
}

export async function fetchFollowers(username?: string): Promise<FollowCard[]> {
  const { data } = await api.get<{ profiles: FollowCard[] }>(`${BASE}/follows/followers`, {
    params: username ? { username } : undefined,
  });
  return data.profiles ?? [];
}

// ── groups ──────────────────────────────────────────────────────────────

export async function fetchGroups(): Promise<SocialGroup[]> {
  const { data } = await api.get<{ groups: SocialGroup[] }>(`${BASE}/groups`);
  return data.groups;
}

export async function fetchGroup(slug: string): Promise<SocialGroup> {
  const { data } = await api.get<{ group: SocialGroup }>(
    `${BASE}/groups/${encodeURIComponent(slug)}`,
  );
  return data.group;
}

export async function fetchGroupPosts(
  slug: string,
  cursor?: string,
): Promise<FeedPage> {
  const { data } = await api.get<FeedPage>(
    `${BASE}/groups/${encodeURIComponent(slug)}/posts`,
    { params: { cursor, limit: 20 } },
  );
  return { posts: data.posts, nextCursor: data.nextCursor };
}

export async function createGroup(input: {
  name: string;
  slug?: string;
  description?: string;
}): Promise<SocialGroup> {
  const { data } = await api.post<{ group: SocialGroup }>(`${BASE}/groups`, input);
  return data.group;
}

export async function joinGroup(slug: string): Promise<void> {
  await api.post(`${BASE}/groups/${encodeURIComponent(slug)}/join`);
}

export async function leaveGroup(slug: string): Promise<void> {
  await api.post(`${BASE}/groups/${encodeURIComponent(slug)}/leave`);
}

// ── channels ────────────────────────────────────────────────────────────

export async function fetchChannels(): Promise<SocialChannel[]> {
  const { data } = await api.get<{ channels: SocialChannel[] }>(`${BASE}/channels`);
  return data.channels;
}

export async function fetchChannel(slug: string): Promise<SocialChannel> {
  const { data } = await api.get<{ channel: SocialChannel }>(
    `${BASE}/channels/${encodeURIComponent(slug)}`,
  );
  return data.channel;
}

export async function fetchChannelBroadcasts(
  slug: string,
  cursor?: string,
): Promise<FeedPage> {
  const { data } = await api.get<FeedPage>(
    `${BASE}/channels/${encodeURIComponent(slug)}/broadcasts`,
    { params: { cursor, limit: 20 } },
  );
  return { posts: data.posts, nextCursor: data.nextCursor };
}

export async function createChannel(input: {
  name: string;
  slug?: string;
  description?: string;
}): Promise<SocialChannel> {
  const { data } = await api.post<{ channel: SocialChannel }>(`${BASE}/channels`, input);
  return data.channel;
}

export async function subscribeChannel(slug: string): Promise<void> {
  await api.post(`${BASE}/channels/${encodeURIComponent(slug)}/subscribe`);
}

export async function unsubscribeChannel(slug: string): Promise<void> {
  await api.post(`${BASE}/channels/${encodeURIComponent(slug)}/unsubscribe`);
}

/** Space edit (owner/admin): PATCH name/description/avatarUrl. */
export async function updateChannel(
  slug: string,
  patch: { name?: string; description?: string; avatarUrl?: string },
): Promise<SocialChannel> {
  const { data } = await api.patch<{ channel: SocialChannel }>(
    `${BASE}/channels/${encodeURIComponent(slug)}`,
    patch,
  );
  return data.channel;
}

export async function updateGroup(
  slug: string,
  patch: { name?: string; description?: string; avatarUrl?: string },
): Promise<SocialGroup> {
  const { data } = await api.patch<{ group: SocialGroup }>(
    `${BASE}/groups/${encodeURIComponent(slug)}`,
    patch,
  );
  return data.group;
}

/** Space avatar upload: same square-crop 512px webp pipeline as profile
 * avatars, returns the media URL. Pair with updateChannel/updateGroup. */
export async function uploadSpaceAvatar(file: File): Promise<string> {
  const form = new FormData();
  form.append("avatar", file, file.name);
  const { data } = await api.post<{ url: string }>(`${BASE}/spaces/avatar`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data.url;
}

// ── space members (owner/admin console) ─────────────────────────────────

export interface SpaceMember {
  username: string;
  displayName: string;
  avatarUrl: string;
  role: string;
  joinedAt: string;
}

export async function fetchSpaceMembers(
  kind: "channel" | "group",
  slug: string,
): Promise<SpaceMember[]> {
  const sub = kind === "channel" ? "channels" : "groups";
  const { data } = await api.get<{ members: SpaceMember[] }>(
    `${BASE}/${sub}/${encodeURIComponent(slug)}/members`,
  );
  return data.members ?? [];
}

export async function removeSpaceMember(
  kind: "channel" | "group",
  slug: string,
  username: string,
): Promise<boolean> {
  const sub = kind === "channel" ? "channels" : "groups";
  await api.delete(
    `${BASE}/${sub}/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}`,
  );
  return true;
}

export async function setSpaceMemberRole(
  kind: "channel" | "group",
  slug: string,
  username: string,
  role: string,
): Promise<void> {
  const sub = kind === "channel" ? "channels" : "groups";
  await api.patch(
    `${BASE}/${sub}/${encodeURIComponent(slug)}/members/${encodeURIComponent(username)}`,
    { role },
  );
}

// ── direct messages ─────────────────────────────────────────────────────

export async function fetchConversations(): Promise<SocialConversation[]> {
  const { data } = await api.get<{ conversations: SocialConversation[] }>(
    `${BASE}/messages/conversations`,
  );
  return data.conversations;
}

export async function fetchThread(
  username: string,
  before?: string,
  limit = 50,
): Promise<ThreadPage> {
  const { data } = await api.get<ThreadPage & { success: boolean }>(
    `${BASE}/messages/${encodeURIComponent(username)}`,
    { params: { before, limit } },
  );
  return { messages: data.messages, hasMore: !!data.hasMore, typing: !!data.typing, pinned: data.pinned ?? null, unreadIds: data.unreadIds ?? [] };
}

export async function sendMessage(
  username: string,
  body: string,
  clientId?: string,
): Promise<SocialMessage> {
  const { data } = await api.post<{ message: SocialMessage }>(
    `${BASE}/messages/${encodeURIComponent(username)}`,
    clientId ? { body, clientId } : { body },
  );
  return data.message;
}

// ── weak-network send hardening ────────────────────────────────────────
// A "Failed — retry" on a brownout is a frontend lie that burns user trust.
// Three layers instead:
//   1. withSendRetries: network-level failures (no response, 5xx, 429) are
//      retried with a short ladder INSIDE the request — the user usually
//      never sees anything. 4xx validation never retries (would just fail).
//   2. rt-outbox: whatever still failed is queued in localStorage and
//      auto-flushed the moment the browser reports `online` again (same
//      clientId → the server dedupes; the failed bubble converges in place).
//   3. text only: blobs (photos) can't round-trip localStorage cheaply, so
//      photos ride the retry ladder but skip the outbox (original File is
//      long gone by flush time).

export function isTransientSendError(err: unknown): boolean {
  const e = err as { response?: { status?: number } } | null;
  if (!e) return false;
  // Axios without a response = network dead / DNS / timeout → transient.
  // (Timeouts retry safely: same clientId makes the server dedupe.)
  if (!e.response) return true;
  const status = e.response.status ?? 0;
  return status >= 500 || status === 429;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

const SEND_LADDER_MS = [600, 1600, 3200];

export async function withSendRetries<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= SEND_LADDER_MS.length || !isTransientSendError(err)) throw err;
      await sleep(SEND_LADDER_MS[i]! + Math.random() * 400);
    }
  }
}

const OUTBOX_KEY = "rt-outbox";

interface OutboxItem {
  /** DM target (username). Present when the failure was a DM send. */
  username?: string;
  /** Room target ("g:{slug}" | "c:{slug}"). Present when room send failed. */
  room?: string;
  body: string;
  clientId: string;
}

function readOutbox(): OutboxItem[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) || "[]") as OutboxItem[];
  } catch {
    return [];
  }
}

function writeOutbox(items: OutboxItem[]): void {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items.slice(-20)));
  } catch {
    /* private mode: ladder-only protection */
  }
}

export function enqueueFailedSend(item: OutboxItem): void {
  if (!item.clientId) return;
  const items = readOutbox();
  if (items.some((x) => x.clientId === item.clientId)) return;
  writeOutbox([...items, item]);
}

export async function flushOutboxOnce(): Promise<void> {
  const items = readOutbox();
  if (!items.length) return;
  const remaining: OutboxItem[] = [];
  for (const item of items) {
    try {
      // Same txn-as-clientId as the failed attempt: idempotent server-side,
      // so a partially-delivered first try can't duplicate the bubble.
      const send = item.room
        ? sendRoomMessage(item.room, item.body, item.clientId)
        : item.username
          ? sendMessage(item.username, item.body, item.clientId)
          : Promise.reject(new Error("bad outbox item"));
      await withSendRetries(() => send);
    } catch {
      remaining.push(item); // still offline — wait for the next `online`
    }
  }
  writeOutbox(remaining);
}

// ONE module-level listener: queue → auto-flush when the network returns.
// Registered lazily so SSR never touches window.
let outboxBound = false;
function bindOutboxFlush(): void {
  if (outboxBound || typeof window === "undefined") return;
  outboxBound = true;
  window.addEventListener("online", () => {
    void flushOutboxOnce().then(() => {
      // Tell React Query the affected threads may now have the acked rows;
      // any open thread is this chat page's cache family.
      window.dispatchEvent(new CustomEvent("artemify:outbox-flushed"));
    });
  });
}
void bindOutboxFlush();

export async function sendTyping(username: string): Promise<void> {
  await api.post(`${BASE}/messages/${encodeURIComponent(username)}/typing`);
}

export async function editMessage(username: string, id: string, body: string): Promise<SocialMessage> {
  const { data } = await api.patch<{ message: SocialMessage }>(
    `${BASE}/messages/${encodeURIComponent(username)}/${encodeURIComponent(id)}`,
    { body },
  );
  return data.message;
}

export async function deleteMessage(username: string, id: string): Promise<void> {
  await api.delete(`${BASE}/messages/${encodeURIComponent(username)}/${encodeURIComponent(id)}`);
}

export async function sendPhotoMessage(
  username: string,
  file: File,
  caption = "",
  spoiler = false,
  clientId?: string,
  onProgress?: (pct: number) => void,
): Promise<SocialMessage> {
  const form = new FormData();
  form.append("photo", file, file.name);
  if (caption) form.append("caption", caption);
  if (spoiler) form.append("spoiler", "true");
  if (clientId) form.append("clientId", clientId);
  const { data } = await api.post<{ message: SocialMessage }>(
    `${BASE}/messages/${encodeURIComponent(username)}/photo`,
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      // Weak-network allowance: the 10s global timeout would fail an 8MB
      // upload on GPRS before the radio even warms up. Same clientId dedupe
      // makes a timeout-retry safe, so allowed to run long.
      timeout: 60_000,
      // Upload progress for the composer's sending pill (weak networks look
      // ALIVE instead of frozen-silent).
      ...(onProgress
        ? {
            onUploadProgress: (ev: { loaded?: number; total?: number }) => {
              const loaded = ev.loaded ?? 0;
              const total = ev.total ?? 0;
              if (total > 0) onProgress(Math.round((loaded / total) * 100));
            },
          }
        : {}),
    },
  );
  return data.message;
}

export interface SavedChatMessage {
  id: string;
  body: string;
  url: string;
  thumbUrl: string;
  durationMs: number;
  senderUsername: string;
  createdAt: string;
  savedAt: string;
}

export async function toggleMessageSave(messageId: string): Promise<boolean> {
  const { data } = await api.post<{ success: boolean; saved: boolean }>(
    `${BASE}/messages/saved/toggle`,
    { id: messageId },
  );
  return data.saved;
}

export async function fetchSavedMessages(): Promise<SavedChatMessage[]> {
  const { data } = await api.get<{ success: boolean; saved: SavedChatMessage[] }>(
    `${BASE}/messages/saved`,
  );
  return data.saved ?? [];
}

export async function pinThreadMessage(username: string, id: string): Promise<void> {
  await api.post(`${BASE}/messages/${encodeURIComponent(username)}/pin`, { id });
}

export async function unpinThreadMessage(username: string): Promise<void> {
  await api.delete(`${BASE}/messages/${encodeURIComponent(username)}/pin`);
}

/** Multipart media upload shared by voice/photo/audio senders (60s cap:
 * weak-network uploads need the clientId dedupe to be safe, not fast). */
function mediaProgress(adapter: { onUploadProgress?: (ev: { loaded?: number; total?: number }) => void }, onProgress?: (pct: number) => void) {
  if (!onProgress) return {};
  return {
    onUploadProgress: (ev: { loaded?: number; total?: number }) => {
      const loaded = ev.loaded ?? 0;
      const total = ev.total ?? 0;
      if (total > 0) onProgress(Math.round((loaded / total) * 100));
    },
  };
}

/** Voice note (DM): multipart audio + durationMs (waveform rides the body).
 * 60_000 timeout + idempotent clientId = safe retry after a dropped radio. */
export async function sendVoiceMessage(
  username: string,
  file: Blob & { name?: string },
  opts: { durationMs: number; caption: string; clientId?: string; onProgress?: (pct: number) => void; kind?: "audio" | "file" } = { durationMs: 0, caption: "" },
): Promise<SocialMessage> {
  const form = new FormData();
  const name = file.name || `voice-${Date.now()}`;
  form.append("audio", file, name.endsWith(".webm") || name.endsWith(".ogg") || name.endsWith(".mp4") || name.endsWith(".m4a") || name.endsWith(".txt") || name.endsWith(".md") ? name : `${name}.webm`);
  if (opts.kind) form.append("kind", opts.kind);
  form.append("durationMs", String(opts.durationMs));
  if (opts.caption) form.append("caption", opts.caption);
  if (opts.clientId) form.append("clientId", opts.clientId);
  const { data } = await api.post<{ message: SocialMessage }>(
    `${BASE}/messages/${encodeURIComponent(username)}/audio`,
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
      ...mediaProgress({ onUploadProgress: () => undefined }, opts.onProgress),
    },
  );
  return data.message;
}

/** Rooms media (photo/voice/audio) — one endpoint, fan-out via the bus. */
export async function sendRoomMedia(
  room: string,
  file: Blob & { name?: string },
  opts: { kind: "photo" | "audio" | "file"; durationMs?: number; caption?: string; spoiler?: boolean; clientId?: string; onProgress?: (pct: number) => void } = { kind: "photo" },
): Promise<SocialMessage> {
  const form = new FormData();
  form.append("file", file, file.name || `upload-${Date.now()}`);
  form.append("kind", opts.kind);
  form.append("durationMs", String(opts.durationMs ?? 0));
  if (opts.caption) form.append("caption", opts.caption);
  if (opts.spoiler) form.append("spoiler", "true");
  if (opts.clientId) form.append("clientId", opts.clientId);
  const { data } = await api.post<{ message: SocialMessage }>(
    `${BASE}/messages/room/${encodeURIComponent(room)}/media`,
    form,
    {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60_000,
      ...mediaProgress({ onUploadProgress: () => undefined }, opts.onProgress),
    },
  );
  return data.message;
}

export async function toggleMessageReaction(username: string, id: string, emoji: string): Promise<void> {
  await api.post(
    `${BASE}/messages/${encodeURIComponent(username)}/${encodeURIComponent(id)}/reactions`,
    { emoji },
  );
}

export async function setThreadMuted(username: string, muted: boolean): Promise<void> {
  if (muted) {
    await api.post(`${BASE}/threads/${encodeURIComponent(username)}/mute`);
  } else {
    await api.delete(`${BASE}/threads/${encodeURIComponent(username)}/mute`);
  }
}

export async function fetchMutedUsernames(): Promise<string[]> {
  const { data } = await api.get<{ success: boolean; mutedUsernames: string[] }>(
    `${BASE}/threads/muted/usernames`,
  );
  return data.mutedUsernames ?? [];
}

export async function setThreadBlocked(username: string, blocked: boolean): Promise<void> {
  if (blocked) {
    await api.post(`${BASE}/threads/${encodeURIComponent(username)}/block`);
  } else {
    await api.delete(`${BASE}/threads/${encodeURIComponent(username)}/block`);
  }
}

export async function fetchBlockedUsernames(): Promise<string[]> {
  const { data } = await api.get<{ success: boolean; blockedUsernames: string[] }>(
    `${BASE}/threads/blocked/usernames`,
  );
  return data.blockedUsernames ?? [];
}

export async function clearThreadHistory(username: string): Promise<number> {
  const { data } = await api.delete<{ success: boolean; deleted: number }>(
    `${BASE}/messages/${encodeURIComponent(username)}/history`,
  );
  return data.deleted ?? 0;
}

export interface MyProfileCard {
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  birthDate?: string | null;
  age?: number | null;
  usernameChangedAt?: string | null;
}

export async function updateMyProfile(patch: { bio?: string; displayName?: string; birthDate?: string }): Promise<MyProfileCard> {
  const { data } = await api.patch<{ success: boolean; profile: MyProfileCard }>(
    `${BASE}/me`,
    patch,
  );
  return data.profile;
}

export async function uploadAvatar(file: File): Promise<MyProfileCard> {
  const form = new FormData();
  form.append("avatar", file, file.name);
  const { data } = await api.post<{ success: boolean; profile: MyProfileCard }>(
    `${BASE}/me/avatar`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return data.profile;
}

export async function uploadCover(file: File): Promise<{ username: string; coverUrl: string }> {
  const form = new FormData();
  form.append("cover", file, file.name);
  const { data } = await api.post<{ success: boolean; profile: { username: string; coverUrl: string } }>(
    `${BASE}/me/cover`,
    form,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return data.profile;
}

export async function clearCover(): Promise<void> {
  await api.delete(`${BASE}/me/cover`);
}

export interface ChangedUsername {
  profile: { username: string };
  hasUsername: boolean;
}

export async function changeUsername(username: string): Promise<ChangedUsername> {
  const { data } = await api.patch<ChangedUsername & { success: boolean }>(
    "/api/auth/profile/username",
    { username },
  );
  return data;
}

// ── realtime (rt.v1 ticket + transport advertisement) ────────────────

export interface RtConfig {
  wsUrl: string;
  wtUrl: string;
  heartbeatS: number;
  protocol: string;
}

export async function fetchRtConfig(): Promise<RtConfig> {
  const { data } = await api.get<{ success: boolean } & RtConfig>(`${BASE}/realtime/config`);
  return { wsUrl: data.wsUrl || "", wtUrl: data.wtUrl || "", heartbeatS: data.heartbeatS || 25, protocol: data.protocol || "rt.v1" };
}

export interface RtTicket {
  ticket: string;
  expiresAt: string;
  wsUrl: string;
  wtUrl: string;
}

export async function fetchRtTicket(): Promise<RtTicket> {
  const { data } = await api.post<{ success: boolean } & RtTicket>(`${BASE}/realtime/ticket`);
  return { ticket: data.ticket || "", expiresAt: data.expiresAt || "", wsUrl: data.wsUrl || "", wtUrl: data.wtUrl || "" };
}

// ── Room chats (group / channel threads) ───────────────────────────────
// Room ids ride the URL: "g:{slug}" | "c:{slug}". Sends mirror the DM
// ladder (withSendRetries) — socket sends live in rtClient (SendMsg.room),
// REST is the fallback + the photo/outbox dinghy.
export async function fetchRooms(): Promise<RoomEntry[]> {
  const { data } = await api.get<{ rooms: RoomEntry[] }>(
    `${BASE}/messages/rooms`,
  );
  return data.rooms ?? [];
}

export async function fetchRoomThread(
  room: string,
  before?: string,
  limit = 50,
): Promise<RoomThreadPage> {
  const { data } = await api.get<{
    messages: SocialMessage[];
    hasMore: boolean;
    kind?: string;
    name?: string;
    role?: string;
  }>(
    `${BASE}/messages/room/${encodeURIComponent(room)}`,
    { params: { before, limit } },
  );
  return { messages: data.messages, hasMore: !!data.hasMore, kind: data.kind, name: data.name, role: data.role };
}

export async function sendRoomMessage(
  room: string,
  body: string,
  clientId?: string,
): Promise<SocialMessage | null> {
  const { data } = await api.post<{ message: SocialMessage | null }>(
    `${BASE}/messages/room/${encodeURIComponent(room)}`,
    clientId ? { body, clientId } : { body },
  );
  return data.message;
}

export async function toggleRoomReaction(
  room: string,
  messageId: string,
  emoji: string,
): Promise<{ reacted: boolean; reactions: { emoji: string; count: number; chosen: boolean }[] } | null> {
  const { data } = await api.post<{ reacted: boolean; reactions: { emoji: string; count: number; chosen: boolean }[] } | null>(
    `${BASE}/messages/room/${encodeURIComponent(room)}/${messageId}/reactions`,
    { emoji },
  );
  return data ?? null;
}

/** Failed room send (broadcast gate errors are 403 — enqueued only when
 * transient, callers check statusCode; here we just queue it). */
export function enqueueFailedRoomSend(item: { room: string; body: string; clientId: string }): void {
  if (!item.clientId) return;
  const items = readOutbox();
  if (items.some((x) => x.clientId === item.clientId)) return;
  writeOutbox([...items, { room: item.room, body: item.body, clientId: item.clientId }]);
}
