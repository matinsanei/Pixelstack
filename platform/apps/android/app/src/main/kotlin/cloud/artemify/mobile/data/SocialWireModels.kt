package cloud.artemify.mobile.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// ── Wire payloads (snake_case mirrors of the BFF envelopes) ────────────────

@Serializable
data class MediaUploadWire(val items: List<UploadedMedia> = emptyList())

@Serializable
data class VideoUploadWire(val item: UploadedMedia? = null)

@Serializable
data class ThreadWire(
    val messages: List<SocialMessage>? = null,
    val hasMore: Boolean? = null,
    val typing: Boolean? = null,
    val pinned: PinnedWire? = null,
    val unreadIds: List<String>? = null,
)

@Serializable
data class PinnedWire(
    val body: String = "",
    @SerialName("createdAt") val createdAt: String = "",
)

@Serializable
data class RoomThreadWire(
    val messages: List<SocialMessage>? = null,
    val hasMore: Boolean? = null,
    val kind: String? = null,
    val name: String? = null,
    val role: String? = null,
)

@Serializable
data class MessageOutWire(
    val message: SocialMessage? = null,
)

@Serializable
data class SavedListWire(
    val saved: List<SavedChatMessage>? = null,
)

@Serializable
data class StringListWire(
    val mutedUsernames: List<String>? = null,
    val blockedUsernames: List<String>? = null,
)

@Serializable
data class RtConfigWire(
    val wsUrl: String = "",
    val wtUrl: String = "",
    val heartbeatS: Int = 25,
    val protocol: String = "rt.v1",
)

@Serializable
data class RtTicketWire(
    val ticket: String = "",
    val expiresAt: String = "",
    val wsUrl: String = "",
    val wtUrl: String = "",
)

@Serializable
data class FeedWire(
    val posts: List<SocialPost>? = null,
    val nextCursor: String? = null,
)

@Serializable
data class ProfileWire(
    val profile: SocialProfile? = null,
)

/** Thin cover-upload reply: { profile: { username, coverUrl } }. */
@Serializable
data class CoverWire(
    val profile: ProfileCoverWire? = null,
)

@Serializable
data class ProfileCoverWire(
    val username: String = "",
    @SerialName("coverUrl") val coverUrl: String = "",
)

@Serializable
data class ProfilesWire(
    val profiles: List<SocialProfile>? = null,
)

@Serializable
data class GroupsWire(
    val groups: List<SocialGroup>? = null,
)

@Serializable
data class ChannelsWire(
    val channels: List<SocialChannel>? = null,
)

@Serializable
data class ConversationsWire(
    val conversations: List<SocialConversation>? = null,
)

@Serializable
data class RoomsWire(
    val rooms: List<RoomEntry>? = null,
)

/** Room reaction response (fresh pill set for the message). */
@Serializable
data class RoomReactionsWire(
    val reactions: List<MessageReaction>? = null,
)

/** Space invite reply: { code } (TTL 7d default). */
@Serializable
data class SpaceInviteWire(
    val code: String = "",
)

@Serializable
data class SpaceMembersWire(
    val members: List<SpaceMember>? = null,
)

@Serializable
data class RoomInfoWire(
    val myPerms: RoomMyPerms? = null,
)

@Serializable
data class SpaceRolesWire(
    val roles: List<SpaceRoleEntry>? = null,
)

@Serializable
data class SpaceBansWire(
    val bans: List<SpaceBanEntry>? = null,
)

@Serializable
data class SpaceLiveWire(
    val live: SpaceLive? = null,
)

@Serializable
data class CinemaWire(
    val success: Boolean = false,
    val cinema: CinemaState? = null,
)

@Serializable
data class SpaceStoriesWire(
    val stories: List<SpaceStory>? = null,
)

@Serializable
data class StoryViewsWire(
    val viewers: List<StoryViewerEntry>? = null,
)

@Serializable
data class GroupRoomsWire(
    val rooms: List<GroupRoom>? = null,
)

/** Create-group reply: { group } (also carries the slug chosen server-side). */
@Serializable
data class GroupWire(
    val group: SocialGroup? = null,
)

/** Create-channel reply: { channel }. */
@Serializable
data class ChannelWire(
    val channel: SocialChannel? = null,
)

@Serializable
data class CommentsWire(
    val comments: List<SocialComment>? = null,
)

@Serializable
data class SavedWire(
    val ids: List<String>? = null,
)

@Serializable
data class PluginsWire(
    val plugins: List<PluginEntryWire>? = null,
)

@Serializable
data class PluginEntryWire(
    val slug: String? = null,
    @SerialName("component_id") val componentId: String? = null,
)

@Serializable
data class CommentBodyWire(
    val body: String,
)

@Serializable
data class CommentWire(
    val comment: SocialComment? = null,
)

@Serializable
data class PostSingleWire(
    val post: SocialPost? = null,
)

@Serializable
data class ArtifactWire(
    val code: String? = null,
    val css: String? = null,
    val missing: Boolean? = null,
)
