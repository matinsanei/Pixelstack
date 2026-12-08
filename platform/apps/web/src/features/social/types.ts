/**
 * Social graph types — mirrors BFF /api/hub/social response shapes
 * (which in turn mirror the Rust gRPC proto, camelCased by grpc-js).
 */

export interface SocialProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  /** Discord-style profile banner (null = default gradient). */
  coverUrl?: string | null;
  bio: string;
  followers: number;
  following: number;
  isFollowing: boolean;
  createdAt: string;
  /** Whole-years age (public). Null when the user hid their birth date. */
  age?: number | null;
  /** Blue tick — platform-level verification, set by platform admins. */
  verified?: boolean;
  /** Owner/admin badges across spaces (max 8, members-only). */
  roles?: { kind: "g" | "c"; slug: string; name: string; role: string }[];
}

export interface OwnSocialProfile extends Omit<SocialProfile, "isFollowing"> {
  postCount: number;
  /** Raw birth date YYYY-MM-DD (owner-only, from GET /me). */
  birthDate?: string | null;
  /** Last handle change ISO time (null = never). Drives cooldown UI. */
  usernameChangedAt?: string | null;
}

export interface SocialMedia {
  id: string;
  url: string;
  thumbUrl: string;
  mime: string;
  spoiler?: boolean;
}

export interface SocialPost {
  id: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  // Platform-level verified badge (admin granted). BFF-enriched; older
  // cached feed pages may omit it.
  authorVerified?: boolean;
  body: string;
  groupSlug: string;
  channelSlug: string;
  pluginId: string;
  /**
   * Forward-compat: multi-plugin stack (feed CMS). When present, the post
   * card renders the expandable stack instead of the plain body.
   * BFF does not send this yet — composer preview uses it today.
   */
  pluginStack?: Array<{
    plugin_slug: string;
    version: number;
    props: Record<string, string | number | boolean>;
    hero?: boolean;
  }>;
  voteCount: number;
  commentCount: number;
  hasVoted: boolean;
  // BFF-merged (social_post_media); older cached pages may omit it.
  media?: SocialMedia[];
  createdAt: string;
}

export interface SocialComment {
  id: string;
  postId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  // Platform-level verified badge (admin granted), BFF-enriched.
  authorVerified?: boolean;
  body: string;
  voteCount: number;
  hasVoted: boolean;
  createdAt: string;
}

export interface FeedPage {
  posts: SocialPost[];
  nextCursor: string;
}

export interface CommentsPage {
  comments: SocialComment[];
  nextCursor: string;
}

export type FeedSort = "new" | "hot";

export interface SocialGroup {
  id: string;
  slug: string;
  name: string;
  description: string;
  avatarUrl: string;
  memberCount: number;
  createdAt: string;
  isMember?: boolean;
  /** viewer role from GET (owner|admin|member|"") — drives edit UI. */
  myRole?: string;
  /** "public" = listed in explore; "private" = invite/join only. */
  visibility?: "public" | "private";
}

export interface SocialChannel {
  id: string;
  slug: string;
  name: string;
  description: string;
  avatarUrl: string;
  subscriberCount: number;
  createdAt: string;
  isSubscribed?: boolean;
  /** viewer role from GET (owner|admin|subscriber|"") — drives edit UI. */
  myRole?: string;
  /** "public" = listed in explore; "private" = invite/join only. */
  visibility?: "public" | "private";
}

export interface SocialConversation {
  partnerUsername: string;
  partnerDisplayName: string;
  partnerAvatarUrl: string;
  // Platform-level verified badge (admin granted), BFF-enriched inbox.
  partnerVerified?: boolean;
  lastBody: string;
  lastAt: string;
  lastMine: boolean;
  lastReadAt: string | null;
  unreadCount: number;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  chosen?: boolean;
}

export interface SocialMessage {
  id: string;
  senderId: "me" | "them";
  /** Wall-time display handle for ROOM rows (DM rows omit it). */
  senderUsername?: string;
  body: string;
  url?: string;
  thumbUrl?: string;
  spoiler?: boolean;
  createdAt: string;
  readAt?: string | null;
  // Optional display metadata (server may omit; hidden when absent).
  views?: number;
  edited?: boolean;
  /** Voice note / song / video length. >0 with url ⇒ playable audio row. */
  durationMs?: number;
  reactions?: MessageReaction[];
  // Local-only send pipeline state (never sent by the server).
  status?: "sending" | "failed";
  clientId?: string;
}

export interface ThreadPage {
  messages: SocialMessage[];
  hasMore: boolean;
  typing: boolean;
  pinned?: { body: string; createdAt: string } | null;
  unreadIds?: string[];
}

// ── Room chats (group / channel threads) ───────────────────────────────
// roomId = "g:{slug}" | "c:{slug}". Chat rows in the list reuse the
// SocialConversation shape (partnerUsername = the room id) so panes,
// folders and gestures stay shared with the DM surface.
export interface RoomThreadPage {
  messages: SocialMessage[];
  hasMore: boolean;
  kind?: string;
  name?: string;
  role?: string;
}

export interface RoomEntry {
  room: string;
  name: string;
  avatarUrl: string;
  memberCount: number;
  role: string;
  lastMessage: { body: string; senderId: string; senderUsername: string; createdAt: string } | null;
}
