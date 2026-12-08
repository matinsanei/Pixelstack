package cloud.artemify.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.RoomEntry
import cloud.artemify.mobile.data.RtFrame

/**
 * Group / Space View channel list in MessagesScreen.
 * Displays community header, search channels bar, text channels, voice stages, and cinema rooms.
 */
@Composable
internal fun MessagesSpaceChannels(
    currentSpace: RoomEntry?,
    selectedSpaceKey: String?,
    spaceSubRooms: List<RoomEntry>,
    voiceRooms: Map<String, List<RtFrame.VoiceMemberView>>,
    theme: ChatUiTheme,
    arta: ArtaColors,
    onCreateActionClick: () -> Unit,
    onOpenChat: (roomId: String, meta: ChatRowView) -> Unit,
    onOpenVoiceStage: (roomKey: String, roomName: String, parentRoom: String) -> Unit,
    isSearching: Boolean,
    onToggleSearching: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(top = 8.dp),
    ) {
        // Header Row: Space Name + Settings + Subtitle
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = currentSpace?.name ?: selectedSpaceKey.orEmpty(),
                    style = ArtaTypography.titleLarge.copy(
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                    ),
                    color = theme.ink,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                Spacer(Modifier.width(6.dp))
                IconButton(
                    onClick = onCreateActionClick,
                    modifier = Modifier.size(32.dp),
                ) {
                    Icon(
                        imageVector = ArtaIcons.plus,
                        contentDescription = "Create New",
                        tint = arta.accent,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
            Text(
                text = "Community Space",
                style = ArtaTypography.labelSmall,
                color = theme.inkSoft,
                fontSize = 12.sp,
            )
        }

        // Search channels bar
        Surface(
            shape = RoundedCornerShape(8.dp),
            color = if (theme.dark) Color(0xFF2B2D31) else Color(0xFFF2F3F5),
            border = BorderStroke(1.dp, if (theme.dark) Color(0xFF383A40) else Color(0xFFE2E4E8)),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 6.dp)
                .clickable { onToggleSearching() },
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Icon(
                    imageVector = ArtaIcons.search,
                    contentDescription = null,
                    tint = theme.inkSoft,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "Search channels...",
                    color = theme.inkSoft,
                    fontSize = 13.sp,
                )
            }
        }

        Spacer(Modifier.height(8.dp))

        // Channel / Room Items List
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f)
                .padding(horizontal = 10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
            contentPadding = PaddingValues(bottom = 16.dp),
        ) {
            // Section: CHANNELS
            item {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                ) {
                    Icon(
                        imageVector = Lucide.folder,
                        contentDescription = null,
                        tint = theme.inkSoft,
                        modifier = Modifier.size(13.dp),
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "CHANNELS",
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.5.sp,
                        ),
                        color = theme.inkSoft,
                    )
                }
            }

            // Main Room Channel (# general-chat)
            currentSpace?.let { space ->
                item {
                    ChannelRow(
                        iconVector = Lucide.hash,
                        title = "general-chat",
                        badge = 0,
                        isSelected = true,
                        theme = theme,
                        accent = arta.accent,
                        onClick = {
                            onOpenChat(
                                space.room,
                                ChatRowView(
                                    key = space.room,
                                    roomId = space.room,
                                    name = space.name,
                                    avatarUrl = space.avatarUrl,
                                    verified = false,
                                    isRoom = true,
                                    lastBody = space.lastMessage?.body.orEmpty(),
                                    lastAt = space.lastMessage?.createdAt.orEmpty(),
                                    lastMine = space.lastMessage?.senderId == "me",
                                    lastReadAt = null,
                                    unreadCount = 0,
                                ),
                            )
                        },
                    )
                }
            }

            // Sub-Rooms / Discussions (with Lucide icons)
            items(spaceSubRooms, key = { it.room }) { sub ->
                val isVoice = sub.kind == "voice" || sub.room.contains("-voice")
                val customSubIcon = remember(sub.room) { ChatCustomizationStore.getSpaceIcon(context, sub.room) }
                val subIconVector = if (customSubIcon != null) {
                    Lucide.getIconById(customSubIcon)
                } else if (isVoice) Lucide.volume2 else Lucide.hash

                ChannelRow(
                    iconVector = subIconVector,
                    title = sub.name.substringAfterLast("—").trim(),
                    badge = 0,
                    isSelected = false,
                    theme = theme,
                    accent = arta.accent,
                    onClick = {
                        if (isVoice) {
                            onOpenVoiceStage(sub.room, sub.name, selectedSpaceKey.orEmpty())
                        } else {
                            onOpenChat(
                                sub.room,
                                ChatRowView(
                                    key = sub.room,
                                    roomId = sub.room,
                                    name = sub.name,
                                    avatarUrl = "",
                                    verified = false,
                                    isRoom = true,
                                    lastBody = "",
                                    lastAt = "",
                                    lastMine = false,
                                    lastReadAt = null,
                                    unreadCount = 0,
                                    parentRoom = sub.parentRoom.orEmpty(),
                                    kind = sub.kind.orEmpty(),
                                ),
                            )
                        }
                    },
                )
            }

            // Section: VOICE & CINEMA
            item {
                Spacer(Modifier.height(8.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                ) {
                    Icon(
                        imageVector = Lucide.volume2,
                        contentDescription = null,
                        tint = theme.inkSoft,
                        modifier = Modifier.size(13.dp),
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "VOICE & CINEMA",
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 0.5.sp,
                        ),
                        color = theme.inkSoft,
                    )
                }
            }

            // Voice Stage Channel
            item {
                val vKey = "${selectedSpaceKey}-voice"
                val vMembers = voiceRooms[vKey].orEmpty()
                ChannelRow(
                    iconVector = Lucide.volume2,
                    title = "Voice Stage",
                    badge = vMembers.size,
                    isSelected = false,
                    theme = theme,
                    accent = arta.accent,
                    onClick = {
                        onOpenVoiceStage(vKey, "${currentSpace?.name ?: ""} Stage", selectedSpaceKey.orEmpty())
                    },
                )
            }

            // Cinema Channel
            item {
                ChannelRow(
                    iconVector = Lucide.clapperboard,
                    title = "Cinema Mode (Watch Together)",
                    badge = 0,
                    isSelected = false,
                    theme = theme,
                    accent = arta.accent,
                    onClick = {
                        currentSpace?.let { space ->
                            onOpenChat(
                                space.room,
                                ChatRowView(
                                    key = space.room,
                                    roomId = space.room,
                                    name = space.name,
                                    avatarUrl = space.avatarUrl,
                                    verified = false,
                                    isRoom = true,
                                    lastBody = "",
                                    lastAt = "",
                                    lastMine = false,
                                    lastReadAt = null,
                                    unreadCount = 0,
                                ),
                            )
                        }
                    },
                )
            }
        }
    }
}
