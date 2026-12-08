package cloud.artemify.mobile.ui

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialMessage

/**
 * Scrollable message feed for ChatScreen with support for reverse layout,
 * date dividers, unread magnet pill, sticker/lottie rendering, and swipe-to-reply gestures.
 */
@Composable
internal fun ChatMessageFeed(
    listState: LazyListState,
    filteredDisplay: List<ThreadRow>,
    inChatSearchQuery: String,
    initialLoadDone: Boolean,
    seenMessageIds: MutableSet<String>,
    highlightId: String?,
    isRoom: Boolean,
    roomSenderNames: Map<String, String>,
    roomSenderAvatars: Map<String, String>,
    failedClientIds: Collection<String>,
    revealedSpoilers: Collection<String>,
    selecting: Boolean,
    selectedIds: Collection<String>,
    hasMore: Boolean,
    loadingMore: Boolean,
    unseenCount: Int,
    theme: ChatUiTheme,
    arta: ArtaColors,
    stickerFiles: Map<String, String>,
    animFiles: Map<String, Any>,
    onAuthorClick: (String) -> Unit,
    onRevealSpoiler: (String) -> Unit,
    onLongPress: (SocialMessage, Float) -> Unit,
    onSelectMessage: (String) -> Unit,
    onReplyGesture: (SocialMessage) -> Unit,
    onQuoteJump: (String) -> Unit,
    onOpenMedia: (String) -> Unit,
    onJoinCinema: (String) -> Unit,
    onLoadOlder: () -> Unit,
    onScrollToLatest: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier) {
        LazyColumn(
            state = listState,
            reverseLayout = true,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            val reversed = filteredDisplay.asReversed()
            if (inChatSearchQuery.isNotBlank() && reversed.isEmpty()) {
                item(key = "search_empty") {
                    Box(
                        modifier = Modifier.fillMaxWidth().padding(28.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "No messages matching \"$inChatSearchQuery\"",
                            style = ArtaTypography.bodyMedium,
                            color = theme.inkSoft,
                        )
                    }
                }
            }
            itemsIndexed(
                items = reversed,
                key = { _, row ->
                    when (row) {
                        is ThreadRow.Msg -> {
                            val base = row.message.clientId?.takeIf { it.isNotEmpty() } ?: row.message.id
                            if (base.isNotEmpty()) {
                                "m_" + base
                            } else {
                                val media = row.message.url ?: row.message.thumbUrl
                                "m_ph_" + (media?.hashCode()?.toString() ?: "x") + "_" + row.message.createdAt
                            }
                        }
                        is ThreadRow.DateChip -> "d_" + row.iso.ifEmpty { "now" }
                        ThreadRow.UnreadDivider -> "u_divider"
                    }
                },
                contentType = { _, row -> row::class },
            ) { _, row ->
                when (row) {
                    is ThreadRow.DateChip -> DateChipLabel(iso = row.iso, theme = theme)
                    ThreadRow.UnreadDivider -> UnreadDividerRow(artaAccent = arta.accent)
                    is ThreadRow.Msg -> {
                        val isNew = initialLoadDone && !seenMessageIds.contains(row.message.id) && !row.message.id.startsWith("tmp-")
                        if (!seenMessageIds.contains(row.message.id)) {
                            seenMessageIds.add(row.message.id)
                        }
                        ThreadBubble(
                            message = row.message,
                            modifier = Modifier
                                .animateItem(
                                    fadeInSpec = tween(220, easing = FastOutSlowInEasing),
                                    placementSpec = spring(dampingRatio = 0.82f, stiffness = Spring.StiffnessMediumLow),
                                    fadeOutSpec = tween(160),
                                )
                                .messageEntrance(isNew = isNew),
                            theme = theme,
                            accent = arta.accent,
                            headGroup = row.firstOfGroup,
                            tailGroup = row.lastOfGroup,
                            highlight = row.message.id == highlightId,
                            isRoom = isRoom,
                            senderName = roomSenderNames[row.message.senderUsername ?: ""].orEmpty(),
                            senderAvatar = roomSenderAvatars[row.message.senderUsername ?: ""].orEmpty(),
                            onOpenProfile = onAuthorClick,
                            failed = failedClientIds.contains(row.message.id),
                            revealed = row.message.spoiler && revealedSpoilers.contains(row.message.id),
                            onRevealSpoiler = { onRevealSpoiler(row.message.id) },
                            onLongPress = { onLongPress(row.message, 0f) },
                            onLongFrom = { onLongPress(row.message, it) },
                            onSelect = { onSelectMessage(row.message.id) },
                            selected = selecting && selectedIds.contains(row.message.id),
                            selecting = selecting,
                            onReplyGesture = { onReplyGesture(row.message) },
                            onQuoteJump = onQuoteJump,
                            onOpenMedia = onOpenMedia,
                            onJoinCinema = onJoinCinema,
                            stickerFiles = stickerFiles,
                            animFiles = animFiles,
                        )
                    }
                }
            }
            item(key = "older_banner") {
                if (hasMore) {
                    Text(
                        if (loadingMore) "Loading…" else "Load older",
                        color = theme.inkSoft,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onLoadOlder() }
                            .padding(10.dp),
                    )
                }
            }
        }

        // Jump-to-latest pill (unread magnet)
        if (unseenCount > 0) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 14.dp, bottom = 14.dp)
                    .clip(RoundedCornerShape(22.dp))
                    .background(arta.accent)
                    .clickable { onScrollToLatest() }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            ) {
                Text("↓", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                Spacer(Modifier.width(6.dp))
                Text("$unseenCount new", color = Color.White, style = ArtaTypography.labelLarge)
            }
        }
    }
}
