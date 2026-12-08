package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.GroupRoom
import cloud.artemify.mobile.data.RtFrame

/** Text/voice discriminator: voice rooms carry the "-voice" slug suffix. */
internal fun GroupRoom.isVoice(): Boolean = slug.endsWith("-voice")

/** Generic model for an item on the right-side Discord rail. */
data class RailTile(
    val key: String,
    val name: String,
    val isVoice: Boolean,
    val isGroup: Boolean = false,
    val parentRoom: String = "",
)

/**
 * Discord-style right rail for group threads & main messages list:
 * text/voice room tiles with clean Discord squircle morphing and active pill indicators.
 * Voice tiles open the voice stage sheet; text tiles swap the chat pane.
 * Features an optional "+" tile at top for creating rooms/voice channels.
 */
@Composable
internal fun SpaceRail(
    tiles: List<RailTile>,
    voiceMembers: Map<String, List<RtFrame.VoiceMemberView>>,
    theme: ChatUiTheme,
    accent: Color,
    activeRoom: String,
    onAddRoom: (() -> Unit)? = null,
    onOpenText: (String) -> Unit,
    onToggleVoice: (String, Boolean) -> Unit,
    onOpenVoiceStage: ((roomKey: String, roomName: String, parentRoom: String) -> Unit)? = null,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(theme.panel.copy(alpha = 0.96f))
            .border(1.dp, theme.hairline, RoundedCornerShape(22.dp))
            .padding(vertical = 8.dp),
    ) {
        if (onAddRoom != null) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(accent.copy(alpha = 0.08f))
                        .border(1.2.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                        .clickable(
                            indication = null,
                            interactionSource = remember { MutableInteractionSource() },
                            onClick = onAddRoom,
                        ),
                ) {
                    Icon(
                        imageVector = ArtaIcons.plus,
                        contentDescription = "Create channel",
                        tint = accent,
                        modifier = Modifier.size(19.dp),
                    )
                }
            }

            Box(
                Modifier
                    .width(24.dp)
                    .height(1.dp)
                    .background(theme.hairline.copy(alpha = 0.7f))
            )
        }

        tiles.take(12).forEach { tile ->
            val voice = tile.isVoice
            val roomKey = tile.key
            val memberCount = voiceMembers[roomKey]?.size ?: 0
            val isVoiceJoined = voice && memberCount > 0
            val isActive = (!voice && activeRoom == roomKey) || isVoiceJoined
            val tileShape = RoundedCornerShape(if (isActive) 12.dp else 16.dp)

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                contentAlignment = Alignment.Center,
            ) {
                // Active indicator pill on left edge (aligned without shifting button center)
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .width(3.dp)
                        .height(if (isActive) 26.dp else 0.dp)
                        .clip(RoundedCornerShape(topEnd = 3.dp, bottomEnd = 3.dp))
                        .background(
                            when {
                                isVoiceJoined -> Color(0xFF10B981)
                                isActive -> accent
                                else -> Color.Transparent
                            }
                        ),
                )

                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(tileShape)
                        .background(
                            when {
                                isVoiceJoined -> Color(0xFF10B981).copy(alpha = 0.14f)
                                isActive -> accent.copy(alpha = 0.14f)
                                else -> theme.panel
                            }
                        )
                        .border(
                            1.2.dp,
                            when {
                                isVoiceJoined -> Color(0xFF10B981)
                                isActive -> accent
                                else -> theme.hairline
                            },
                            tileShape,
                        )
                        .clickable(
                            indication = null,
                            interactionSource = remember { MutableInteractionSource() },
                        ) {
                            if (voice) {
                                if (onOpenVoiceStage != null) {
                                    onOpenVoiceStage(roomKey, tile.name, tile.parentRoom)
                                } else {
                                    onToggleVoice(roomKey, !isVoiceJoined)
                                }
                            } else if (activeRoom != roomKey) {
                                onOpenText(roomKey)
                            }
                        },
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        when {
                            voice -> {
                                Icon(
                                    imageVector = ArtaIcons.volume,
                                    contentDescription = "Voice channel",
                                    tint = when {
                                        isVoiceJoined -> Color(0xFF10B981)
                                        isActive -> accent
                                        else -> theme.ink
                                    },
                                    modifier = Modifier.size(19.dp),
                                )
                            }
                            tile.isGroup -> {
                                Text(
                                    tile.name.firstOrNull()?.uppercase() ?: "G",
                                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    color = if (isActive) accent else theme.ink,
                                )
                            }
                            else -> {
                                Icon(
                                    imageVector = ArtaIcons.hash,
                                    contentDescription = "Text channel",
                                    tint = if (isActive) accent else theme.ink,
                                    modifier = Modifier.size(17.dp),
                                )
                            }
                        }

                        if (!tile.isGroup && tile.name.isNotEmpty()) {
                            Text(
                                tile.name.take(4),
                                fontSize = 8.5.sp,
                                fontWeight = FontWeight.Medium,
                                color = if (isActive) accent else theme.inkSoft,
                                maxLines = 1,
                            )
                        }
                    }

                    if (voice && memberCount > 0) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .offset(x = 1.dp, y = (-1).dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(Color(0xFF10B981))
                                .padding(horizontal = 3.dp, vertical = 0.5.dp),
                        ) {
                            Text(
                                "$memberCount",
                                fontSize = 7.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                            )
                        }
                    }
                }
            }
        }
    }
}

/** Backward-compatible overload for group-scoped calls. */
@Composable
internal fun SpaceRail(
    rooms: List<GroupRoom>,
    voiceMembers: Map<String, List<RtFrame.VoiceMemberView>>,
    theme: ChatUiTheme,
    accent: Color,
    activeRoom: String,
    onOpenText: (String) -> Unit,
    onToggleVoice: (String, Boolean) -> Unit,
) {
    SpaceRail(
        tiles = rooms.map { RailTile(it.room, it.name, it.isVoice()) },
        voiceMembers = voiceMembers,
        theme = theme,
        accent = accent,
        activeRoom = activeRoom,
        onAddRoom = null,
        onOpenText = onOpenText,
        onToggleVoice = onToggleVoice,
    )
}
