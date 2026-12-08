package cloud.artemify.mobile.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.RoomEntry
import cloud.artemify.mobile.data.SocialConversation
import cloud.artemify.mobile.data.timeAgo
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalStoryViewer
import cloud.artemify.mobile.ui.StoriesStore
import cloud.artemify.mobile.ui.StoryRingGradient
import cloud.artemify.mobile.ui.VerifiedBadge
import cloud.artemify.mobile.ui.mdPlain
import coil.compose.AsyncImage
import java.io.File

internal sealed class ChatRow {
    data class Dm(val conversation: SocialConversation) : ChatRow()
    data class Room(val entry: RoomEntry) : ChatRow()
}

internal data class ChatRowView(
    val key: String,
    val roomId: String,
    val name: String,
    val avatarUrl: String,
    val verified: Boolean,
    val isRoom: Boolean,
    val lastBody: String,
    val lastAt: String,
    val lastMine: Boolean,
    val lastReadAt: String?,
    val unreadCount: Int,
    val hasActiveStory: Boolean = false,
    val hasUnseenStory: Boolean = false,
    /** "g:{slug}" for r-sub-rooms; "" on DMs and main gates. */
    val parentRoom: String = "",
    /** "group-room" for Discord-style sub-rooms. */
    val kind: String = "",
)

internal fun ChatRow.view(): ChatRowView = when (this) {
    is ChatRow.Dm -> ChatRowView(
        key = conversation.partnerUsername,
        roomId = conversation.partnerUsername,
        name = conversation.partnerDisplayName.ifEmpty { "@" + conversation.partnerUsername },
        avatarUrl = conversation.partnerAvatarUrl,
        verified = conversation.partnerVerified,
        isRoom = false,
        lastBody = conversation.lastMessage,
        lastAt = conversation.lastMessageAt,
        lastMine = conversation.lastMine,
        lastReadAt = conversation.lastReadAt,
        unreadCount = conversation.unreadCount,
        hasActiveStory = conversation.hasActiveStory,
        hasUnseenStory = conversation.hasUnseenStory,
    )
    is ChatRow.Room -> ChatRowView(
        key = entry.room,
        roomId = entry.room,
        name = entry.name.ifEmpty { entry.room },
        avatarUrl = entry.avatarUrl,
        verified = false,
        isRoom = true,
        lastBody = entry.lastMessage?.body.orEmpty(),
        lastAt = entry.lastMessage?.createdAt.orEmpty(),
        lastMine = entry.lastMessage?.senderId == "me",
        lastReadAt = null,
        unreadCount = 0,
        parentRoom = entry.parentRoom.orEmpty(),
        kind = entry.kind.orEmpty(),
    )
}

internal enum class Folder(val label: String) { All("All"), Unread("Unread"), Bots("Bots"), Groups("Groups") }


@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun ConversationRowView(
    rowView: ChatRowView,
    theme: ChatUiTheme,
    artaAccent: Color,
    muted: Boolean,
    draft: String,
    isPinned: Boolean = false,
    onClick: () -> Unit,
    onLongClick: (() -> Unit)? = null,
) {
    val openStoryViewer = LocalStoryViewer.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .combinedClickable(
                onClick = onClick,
                onLongClick = onLongClick,
            )
            .padding(horizontal = 12.dp, vertical = 10.dp),
    ) {
        RowAvatar(
            rowView = rowView,
            theme = theme,
            onOpenStory = { openStoryViewer(it) },
        )
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    rowView.name,
                    style = ArtaTypography.titleSmall,
                    color = theme.ink,
                    maxLines = 1,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (rowView.verified) {
                    Spacer(Modifier.width(5.dp))
                    VerifiedBadge(size = 15)
                }
                if (muted) {
                    Text(" 🔕", fontSize = 12.sp)
                }
                if (isPinned) {
                    Spacer(Modifier.width(4.dp))
                    Icon(
                        imageVector = ArtaIcons.pin,
                        contentDescription = "Pinned",
                        tint = artaAccent,
                        modifier = Modifier.size(13.dp),
                    )
                }
                Spacer(Modifier.width(6.dp))
                if (rowView.lastMine && !rowView.isRoom && rowView.lastBody.isNotEmpty()) {
                    TickMark(
                        read = rowView.lastReadAt != null,
                        color = theme.inkSoft,
                        modifier = Modifier.size(width = 13.dp, height = 8.dp),
                    )
                    Spacer(Modifier.width(4.dp))
                }
                Text(
                    timeAgo(rowView.lastAt),
                    style = ArtaTypography.labelMedium,
                    color = theme.inkSoft,
                )
            }
            Spacer(Modifier.height(2.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                val previewBase = when {
                    rowView.lastBody.startsWith(":poll:") -> "Poll"
                    rowView.lastBody.startsWith(":check:") -> "Checklist"
                    rowView.lastBody.startsWith(":date:") -> "Reminder"
                    rowView.lastBody.startsWith(":article:") -> "Article"
                    rowView.lastBody.startsWith(":audio:") -> "Audio"
                    rowView.lastBody.startsWith(":file:") -> "File"
                    else -> mdPlain(rowView.lastBody)
                }
                val preview = when {
                    draft.isNotBlank() -> "Draft: " + draft
                    rowView.lastBody.startsWith(":") -> "Sticker"
                    rowView.lastBody.startsWith("📷 ") -> rowView.lastBody.removePrefix("📷 ")
                    rowView.lastMine && rowView.lastBody.isNotEmpty() -> "You: " + previewBase
                    else -> previewBase
                }
                Text(
                    preview,
                    style = ArtaTypography.bodyMedium,
                    color = if (draft.isNotBlank()) artaAccent else theme.inkSoft,
                    maxLines = 1,
                    modifier = Modifier.weight(1f),
                )
                if (rowView.unreadCount > 0) {
                    Spacer(Modifier.width(6.dp))
                    Text(
                        if (rowView.unreadCount > 99) "99+" else rowView.unreadCount.toString(),
                        style = ArtaTypography.labelMedium,
                        color = theme.mineText,
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(artaAccent)
                            .padding(horizontal = 8.dp, vertical = 2.dp),
                    )
                }
            }
        }
    }
}

@Composable
internal fun RowAvatar(
    rowView: ChatRowView,
    theme: ChatUiTheme,
    onOpenStory: ((String) -> Unit)? = null,
) {
    val username = rowView.roomId
    val hasActiveStory = !rowView.isRoom && (rowView.hasActiveStory || StoriesStore.hasActiveStories(username))
    val isFullyViewed = StoriesStore.isFullyViewed(username)
    val hasUnseenStory = !rowView.isRoom && hasActiveStory && !isFullyViewed && (StoriesStore.hasUnseenStories(username) || rowView.hasUnseenStory)
    val ringBrush = if (hasUnseenStory) StoryRingGradient else SolidColor(if (theme.dark) Color(0xFF4A4A52) else Color(0xFF8E8E93))

    val avatarSize = if (hasActiveStory) 40.dp else 48.dp

    val avatarCore: @Composable () -> Unit = {
        if (rowView.avatarUrl.isNotEmpty()) {
            AsyncImage(
                model = rowView.avatarUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(avatarSize)
                    .clip(CircleShape),
            )
        } else {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(avatarSize)
                    .clip(CircleShape)
                    .background(Color(0xFF18181B)),
            ) {
                Text(
                    (rowView.name.firstOrNull { it.isLetterOrDigit() } ?: '?').uppercase(),
                    color = Color(0xFFFAFAFA),
                    fontSize = if (hasActiveStory) 15.sp else 17.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }

    if (hasActiveStory) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .border(2.dp, ringBrush, CircleShape)
                .padding(2.5.dp)
                .clip(CircleShape)
                .combinedClickable(
                    onClick = { onOpenStory?.invoke(username) },
                    onLongClick = { onOpenStory?.invoke(username) },
                ),
            contentAlignment = Alignment.Center,
        ) {
            avatarCore()
        }
    } else {
        avatarCore()
    }
}

/**
 * MIUI strips app logcat, so gesture arbitration is traced to external files
 * instead — the pane back-swipe and the bubble reply drag compete for the
 * same pointer stream, and this captures who saw what. Initialized once from
 * MainActivity; writes are guarded so a missing init is a silent no-op.
 */






