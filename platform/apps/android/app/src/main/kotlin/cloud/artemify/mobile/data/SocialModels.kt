package cloud.artemify.mobile.data

import androidx.compose.runtime.Immutable
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import java.io.IOException

// ── Models (mirrors src/core/social.ts, anonymous-first contract) ──────────

@Immutable
@Serializable
data class SocialMedia(
    val id: String = "",
    val url: String = "",
    val thumbUrl: String? = null,
    val spoiler: Boolean = false,
    val mime: String? = null,
)

@Serializable
data class UploadedMedia(
    val id: String? = null,
    val url: String? = null,
    val thumbUrl: String? = null,
    val mime: String? = null,
    val error: String? = null,
    val name: String? = null,
)

@Immutable
@Serializable
data class PluginStackItem(
    @SerialName("plugin_slug") val pluginSlug: String,
    val version: Int? = null,
    val props: Map<String, JsonElement>? = null,
    val hero: Boolean = false,
)

/**
 * Posts are treated as immutable by the composer: appending a new page no
 * longer recomposes the already-visible cards (Telegram-style diffing —
 * unchanged items skip composition entirely). We only ever replace whole
 * posts via copy(), so the promise holds.
 */
@Immutable
@Serializable
data class SocialPost(
    val id: String,
    @SerialName("authorUsername") val authorUsername: String = "",
    @SerialName("authorDisplayName") val authorDisplayName: String = "",
    @SerialName("authorAvatarUrl") val authorAvatarUrl: String = "",
    @SerialName("authorVerified") val authorVerified: Boolean = false,
    val body: String = "",
    /** Originating space — rendered as "@user · 2h · in {groupSlug}". */
    @SerialName("groupSlug") val groupSlug: String = "",
    val voteCount: Int = 0,
    val commentCount: Int = 0,
    val hasVoted: Boolean = false,
    val media: List<SocialMedia> = emptyList(),
    val createdAt: String = "",
    @SerialName("pluginId") val pluginId: String = "",
    @SerialName("pluginStack") val pluginStack: List<PluginStackItem> = emptyList(),
)

@Serializable
data class SocialRole(
    val kind: String = "",
    val slug: String = "",
    val name: String = "",
    val role: String = "",
)

@Serializable
data class SocialProfile(
    val id: String = "",
    val username: String = "",
    val displayName: String = "",
    val avatarUrl: String = "",
    val bio: String = "",
    val coverUrl: String? = null,
    val age: Int? = null,
    val followers: Int = 0,
    val following: Int = 0,
    val createdAt: String = "",
    /** Platform-level blue tick (admin panel) — only then the badge shows. */
    val verified: Boolean = false,
    @SerialName("isFollowing") val isFollowing: Boolean = false,
    /** Owner/Admin chips (channel/group roles, Native-style). */
    val roles: List<SocialRole> = emptyList(),
    /** Self-only birth date (ISO), forms the Birthday row on own profile. */
    @SerialName("birthDate") val birthDate: String? = null,
    /** Last-seen: ISO timestamp + policy-resolved visibility. */
    @SerialName("lastSeen") val lastSeen: String? = null,
    val online: Boolean = false,
    @SerialName("lastSeenPolicy") val lastSeenPolicy: String? = null,
    @SerialName("vendorStatus") val vendorStatus: String? = null,
)

@Serializable
data class SocialGroup(
    val id: String = "",
    val slug: String = "",
    val name: String = "",
    val description: String = "",
    val avatarUrl: String = "",
    val memberCount: Int = 0,
    val visibility: String? = null,
    @SerialName("slowModeSeconds") val slowModeSeconds: Int? = null,
    @SerialName("welcomeMessage") val welcomeMessage: String? = null,
    @SerialName("liveActive") val liveActive: Boolean = false,
    @SerialName("liveTitle") val liveTitle: String? = null,
)

@Serializable
data class SocialChannel(
    val id: String = "",
    val slug: String = "",
    val name: String = "",
    val description: String = "",
    val avatarUrl: String = "",
    val subscriberCount: Int = 0,
    val visibility: String? = null,
    @SerialName("slowModeSeconds") val slowModeSeconds: Int? = null,
    @SerialName("welcomeMessage") val welcomeMessage: String? = null,
    @SerialName("liveActive") val liveActive: Boolean = false,
    @SerialName("liveTitle") val liveTitle: String? = null,
)

@Serializable
data class SocialConversation(
    @SerialName("partnerUsername") val partnerUsername: String = "",
    @SerialName("partnerDisplayName") val partnerDisplayName: String = "",
    @SerialName("partnerAvatarUrl") val partnerAvatarUrl: String = "",
    /** Platform-level verified badge on the partner (BFF-enriched inbox). */
    @SerialName("partnerVerified") val partnerVerified: Boolean = false,
    @SerialName("lastBody") val lastMessage: String = "",
    @SerialName("lastAt") val lastMessageAt: String = "",
    @SerialName("lastMine") val lastMine: Boolean = false,
    @SerialName("lastReadAt") val lastReadAt: String? = null,
    @SerialName("unreadCount") val unreadCount: Int = 0,
    @SerialName("hasActiveStory") val hasActiveStory: Boolean = false,
    @SerialName("hasUnseenStory") val hasUnseenStory: Boolean = false,
)

@Serializable
data class MessageReaction(
    val emoji: String = "",
    val count: Int = 0,
    val chosen: Boolean = false,
)

@Serializable
data class SocialMessage(
    val id: String = "",
    /** Optimistic-send client id echoed back by the server on ACK. */
    val clientId: String? = null,
    /** "me" | "them" — server's own relative marker. */
    val senderId: String = "them",
    @SerialName("senderUsername") val senderUsername: String? = null,
    val body: String = "",
    val url: String? = null,
    @SerialName("thumbUrl") val thumbUrl: String? = null,
    val spoiler: Boolean = false,
    val createdAt: String = "",
    val readAt: String? = null,
    val views: Int? = null,
    val edited: Boolean? = null,
    /** Voice/audio rows: >0 with url ⇒ playable audio bubble. */
    @SerialName("durationMs") val durationMs: Int? = null,
    /** Emojireaction pills grouped by emoji with the viewer choice flag. */
    val reactions: List<MessageReaction> = emptyList(),
)

data class ThreadPage(
    val messages: List<SocialMessage>,
    val hasMore: Boolean,
    val typing: Boolean,
    val pinned: String? = null,
    val unreadCount: Int = 0,
    val unreadIds: List<String> = emptyList(),
)

data class RoomThreadPage(
    val messages: List<SocialMessage>,
    val hasMore: Boolean,
    val name: String = "",
    val role: String = "",
)

@Serializable
data class RoomEntry(
    @SerialName("room") val room: String = "",
    val name: String = "",
    @SerialName("avatarUrl") val avatarUrl: String = "",
    @SerialName("memberCount") val memberCount: Int = 0,
    val role: String = "",
    /** "group-room" = Discord-style sub-room (r:{id}); parentRoom = real page. */
    val kind: String? = null,
    @SerialName("parentRoom") val parentRoom: String? = null,
    @SerialName("lastMessage") val lastMessage: RoomLastMessage? = null,
)

@Serializable
data class RoomLastMessage(
    val body: String = "",
    @SerialName("senderId") val senderId: String = "",
    @SerialName("senderUsername") val senderUsername: String = "",
    @SerialName("createdAt") val createdAt: String = "",
)

@Serializable
data class SavedChatMessage(
    val id: String = "",
    val body: String = "",
    val url: String = "",
    @SerialName("thumbUrl") val thumbUrl: String = "",
    @SerialName("durationMs") val durationMs: Long = 0,
    @SerialName("senderUsername") val senderUsername: String = "",
    @SerialName("createdAt") val createdAt: String = "",
    @SerialName("savedAt") val savedAt: String = "",
)

data class LocalSendStatus(
    val status: String, // "sending" | "failed"
)

@Serializable
data class SocialComment(
    val id: String = "",
    @SerialName("authorUsername") val authorUsername: String = "",
    @SerialName("authorDisplayName") val authorDisplayName: String = "",
    @SerialName("authorAvatarUrl") val authorAvatarUrl: String = "",
    @SerialName("authorVerified") val authorVerified: Boolean = false,
    val body: String = "",
    val createdAt: String = "",
)

data class FeedPage(
    val posts: List<SocialPost>,
    val nextCursor: String,
)

enum class FeedSort(val wire: String) { HOT("hot"), NEW("new") }

/** Auth failures degrade to "signed out" affordances instead of errors. */
class AuthException(val status: Int) : IOException("auth failure: HTTP $status")

/** Network/HTTP failure carrying the status code (401/403 = AuthException). */
class HttpException(val status: Int, message: String) : IOException(message)

/** Default sign-in set when the shop policy cannot be fetched. */
val DEFAULT_AUTH_METHODS = listOf("google", "email", "otp")

/** Password sign-in / ticket-exchange result. */
data class PasswordLoginResult(
    val accessToken: String? = null,
    val token: String? = null,  // Temporary token for profile completion
    val nextStep: String? = null,  // e.g., "complete-profile"
    val invalid: Boolean = false,
    val disabled: Boolean = false,
    val retryAfterSeconds: Int? = null,
    val message: String? = null,
)

/** Contact channels + password state for the account-security screen. */
data class AccountSettings(
    val email: String? = null,
    val phone: String? = null,
    val hasEmail: Boolean = false,
    val hasPhone: Boolean = false,
    val hasPassword: Boolean = false,
    val isVerified: Boolean = false,
)

/** One row of the active-devices list (GET /api/sessions/me). */
data class DeviceSession(
    val id: String,
    val ipAddress: String? = null,
    val userAgent: String? = null,
    val lastUsedAt: String? = null,
    val authMethod: String? = null,
    val isCurrent: Boolean = false,
)

/** Uniform result for the /api/me and /api/sessions writes. */
data class AccountAction(
    val ok: Boolean,
    val message: String? = null,
    val unauthorized: Boolean = false,
    val settings: AccountSettings? = null,
)

/** Direct-auth flow results (magic-code email/phone login). */
data class AuthInitiateResult(
    val ok: Boolean = false,
    val userNotFound: Boolean = false,
    val retryAfterSeconds: Int? = null,
    val message: String? = null,
)

data class AuthVerifyResult(
    val nextStep: String? = null,
    val token: String? = null,
    val accessToken: String? = null,
    val invalid: Boolean = false,
    val expired: Boolean = false,
    val retryAfterSeconds: Int? = null,
    val message: String? = null,
)

@Serializable
data class FollowPerson(
    val username: String = "",
    val displayName: String = "",
    val avatarUrl: String = "",
)

/** A space roster row (owner → admin → member/subscriber rank). */
@Serializable
data class SpaceMember(
    val username: String = "",
    @SerialName("displayName") val displayName: String = "",
    @SerialName("avatarUrl") val avatarUrl: String = "",
    val role: String = "",
    /** Owner-assigned label chip (edit_tags permission). */
    val tag: String? = null,
    @SerialName("joinedAt") val joinedAt: String? = null,
)

/** Discord-style sub-room (text | voice; the kind decides how the rail renders it). */
@Serializable
data class GroupRoom(
    val id: String = "",
    /** wire "r:{id}" chat room ref — the direct open-pane target */
    val room: String = "",
    val slug: String = "",
    val name: String = "",
    /** "text" | "voice" (voice = server-derived from slug suffix) */
    val kind: String? = null,
    val createdAt: String? = null,
)

/** Viewer perms card from GET /messages/room/{room}/info. */
@Serializable
data class RoomMyPerms(
    val admin: Boolean = false,
    val owner: Boolean = false,
    val sendText: Boolean = false,
    /** Granted media kinds: ["send_photo","send_video", …]. */
    val sendMedia: List<String> = emptyList(),
    val reactions: Boolean = false,
    val pin: Boolean = false,
    val deleteMessages: Boolean = false,
    val uploadStory: Boolean = false,
)

/** Custom space role (owner-editable permission set). */
@Serializable
data class SpaceRoleEntry(
    val id: String = "",
    val name: String = "",
    val permissions: List<String> = emptyList(),
)

/** Banned-member row (GET /{kind}/{slug}/bans). */
@Serializable
data class SpaceBanEntry(
    val username: String = "",
    val displayName: String? = null,
    val avatarUrl: String? = null,
    val reason: String? = null,
    val until: String? = null,
    val bannedAt: String? = null,
)

/** Live-stream card (GET /{kind}/{slug}/live). */
@Serializable
data class SpaceLive(
    val active: Boolean = false,
    val title: String? = null,
    val by: String? = null,
    val startedAt: String? = null,
)

/** Cinema state (Watch Together). */
@Serializable
data class CinemaState(
    val active: Boolean = false,
    val url: String = "",
    val title: String = "",
    val isPlaying: Boolean = true,
    val positionSec: Double = 0.0,
    val updatedAt: Long = 0L,
    val startedBy: String = "",
)

/** Story row (user stories feed + group/channel tray). */
@Serializable
data class SpaceStory(
    val id: String = "",
    @SerialName("authorUsername") val authorUsername: String = "",
    @SerialName("authorDisplayName") val authorDisplayName: String? = null,
    @SerialName("authorAvatarUrl") val authorAvatarUrl: String? = null,
    @SerialName("authorVerified") val authorVerified: Boolean = false,
    val body: String = "",
    val media: List<SocialMedia> = emptyList(),
    val durationMs: Long? = null,
    val seen: Boolean = false,
    val viewCount: Int = 0,
    val createdAt: String = "",
    val expiresAt: String = "",
    @SerialName("groupSlug") val groupSlug: String? = null,
    @SerialName("channelSlug") val channelSlug: String? = null,
)

/** Story viewer row (GET /stories/{id}/views). */
@Serializable
data class StoryViewerEntry(
    val username: String = "",
    val displayName: String? = null,
    val avatarUrl: String? = null,
    val viewedAt: String? = null,
)

/** Space card used by the settings sheet (groups + channels unified). */
data class SpaceInfo(
    val slug: String = "",
    val name: String = "",
    val description: String = "",
    val avatarUrl: String = "",
    val visibility: String = "public",
    val memberCount: Int = 0,
    val slowModeSeconds: Int = 0,
    val welcomeMessage: String = "",
    val liveActive: Boolean = false,
    val liveTitle: String = "",
)
