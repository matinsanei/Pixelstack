package cloud.artemify.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.RoomEntry
import cloud.artemify.mobile.data.SocialConversation
import cloud.artemify.mobile.data.SocialProfile

/**
 * Left navigation rail for MessagesScreen (Discord / JetBrains style docked rail).
 * Houses DM switch, Space/Group icons, unread badges, and bottom user profile button.
 */
@Composable
internal fun MessagesNavRail(
    rooms: List<RoomEntry>,
    selectedSpaceKey: String?,
    onSelectSpaceKey: (String) -> Unit,
    conversations: List<SocialConversation>?,
    theme: ChatUiTheme,
    arta: ArtaColors,
    contentPadding: PaddingValues,
    myProfile: SocialProfile?,
    meName: String?,
    onProfileClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val railBg = Color.Transparent
    val activeIndicatorColor = if (theme.dark) Color.White else Color(0xFF1E1F22)
    val serverGroups = remember(rooms) {
        rooms.filter { it.room.startsWith("g:") || it.room.startsWith("c:") }.distinctBy { it.room }
    }
    val isDmsSelected = selectedSpaceKey == null || selectedSpaceKey == "dms"
    val totalDmUnread = remember(conversations) {
        conversations.orEmpty().sumOf { it.unreadCount }
    }

    Column(
        modifier = modifier
            .width(68.dp)
            .fillMaxHeight()
            .background(railBg)
            .padding(
                top = contentPadding.calculateTopPadding() + 6.dp,
                bottom = contentPadding.calculateBottomPadding() + 10.dp,
            ),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // Direct Messages (DMs) Icon Button (Top of rail)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(54.dp),
            contentAlignment = Alignment.Center,
        ) {
            if (isDmsSelected) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .width(4.dp)
                        .height(38.dp)
                        .clip(RoundedCornerShape(topEnd = 4.dp, bottomEnd = 4.dp))
                        .background(activeIndicatorColor)
                )
            }

            val dmBg = if (isDmsSelected) arta.accent else if (theme.dark) Color(0xFF313338) else Color(0xFFFFFFFF)
            val dmBorder = if (!isDmsSelected && !theme.dark) BorderStroke(1.dp, Color(0xFFD0D3D8)) else null
            Surface(
                shape = RoundedCornerShape(if (isDmsSelected) 16.dp else 24.dp),
                color = dmBg,
                border = dmBorder,
                modifier = Modifier
                    .size(48.dp)
                    .clickable { onSelectSpaceKey("dms") },
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Lucide.messageSquare,
                        contentDescription = "Direct Messages",
                        tint = if (isDmsSelected) Color.White else if (theme.dark) theme.inkSoft else Color(0xFF1E1F22),
                        modifier = Modifier.size(22.dp),
                    )
                }
            }

            if (totalDmUnread > 0 && !isDmsSelected) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(end = 6.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFFEF4444))
                        .padding(horizontal = 5.dp, vertical = 1.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (totalDmUnread > 99) "99+" else totalDmUnread.toString(),
                        color = Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }

        Spacer(Modifier.height(4.dp))

        // Divider line
        Box(
            modifier = Modifier
                .width(32.dp)
                .height(2.dp)
                .clip(RoundedCornerShape(1.dp))
                .background(if (theme.dark) Color(0xFF35363C) else Color(0xFFD0D0D5))
        )

        Spacer(Modifier.height(6.dp))

        // Scrollable Server / Space List
        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(serverGroups, key = { it.room }) { server ->
                val isSelected = selectedSpaceKey == server.room
                val unreadInGroup = 0
                val customIconId = remember(server.room) { ChatCustomizationStore.getSpaceIcon(context, server.room) }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    if (isSelected) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterStart)
                                .width(4.dp)
                                .height(38.dp)
                                .clip(RoundedCornerShape(topEnd = 4.dp, bottomEnd = 4.dp))
                                .background(activeIndicatorColor)
                        )
                    }

                    val itemBg = if (isSelected) {
                        if (theme.dark) Color(0xFF35373C) else Color(0xFFFFFFFF)
                    } else {
                        if (theme.dark) Color(0xFF313338) else Color(0xFFFFFFFF)
                    }
                    val itemBorder = if (isSelected) {
                        BorderStroke(1.5.dp, arta.accent)
                    } else {
                        if (theme.dark) null else BorderStroke(1.dp, Color(0xFFD0D3D8))
                    }

                    Surface(
                        shape = RoundedCornerShape(if (isSelected) 16.dp else 24.dp),
                        color = itemBg,
                        border = itemBorder,
                        modifier = Modifier
                            .size(48.dp)
                            .clickable { onSelectSpaceKey(server.room) },
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            if (customIconId != null) {
                                Icon(
                                    imageVector = Lucide.getIconById(customIconId),
                                    contentDescription = server.name,
                                    tint = if (isSelected) arta.accent else if (theme.dark) Color.White else Color(0xFF1E1F22),
                                    modifier = Modifier.size(24.dp),
                                )
                            } else if (server.avatarUrl.isNotBlank()) {
                                AsyncImage(
                                    model = server.avatarUrl,
                                    contentDescription = server.name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize(),
                                )
                            } else {
                                val cleanName = server.name.filter { it.isLetterOrDigit() || it.isWhitespace() }
                                val initials = cleanName
                                    .split(" ", "-", "_")
                                    .filter { it.isNotBlank() }
                                    .mapNotNull { it.firstOrNull()?.uppercase() }
                                    .take(2)
                                    .joinToString("")
                                    .ifBlank {
                                        server.name.firstOrNull { it.isLetterOrDigit() }?.uppercase() ?: "A"
                                    }
                                Text(
                                    text = initials,
                                    color = if (isSelected) arta.accent else if (theme.dark) Color.White else Color(0xFF1E1F22),
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }

                    if (unreadInGroup > 0) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomEnd)
                                .padding(end = 6.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color(0xFFEF4444))
                                .padding(horizontal = 5.dp, vertical = 1.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = if (unreadInGroup > 99) "99+" else unreadInGroup.toString(),
                                color = Color.White,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                    }
                }
            }
        }

        // Bottom of rail: User Avatar with online status dot
        Box(
            modifier = Modifier
                .padding(vertical = 4.dp)
                .size(48.dp)
                .clickable { onProfileClick() },
            contentAlignment = Alignment.Center,
        ) {
            if (!myProfile?.avatarUrl.isNullOrBlank()) {
                AsyncImage(
                    model = myProfile?.avatarUrl,
                    contentDescription = myProfile?.displayName,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .then(if (!theme.dark) Modifier.border(1.dp, Color(0xFFD0D3D8), CircleShape) else Modifier),
                )
            } else {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(CircleShape)
                        .background(if (theme.dark) Color(0xFF2B2D31) else Color(0xFFFFFFFF))
                        .then(if (!theme.dark) Modifier.border(1.dp, Color(0xFFD0D3D8), CircleShape) else Modifier),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = (myProfile?.displayName ?: meName ?: "U").firstOrNull()?.uppercase() ?: "U",
                        color = if (theme.dark) Color.White else Color(0xFF1E1F22),
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .offset(x = 1.dp, y = 1.dp)
                    .size(11.dp)
                    .clip(CircleShape)
                    .background(railBg)
                    .padding(1.5.dp)
                    .clip(CircleShape)
                    .background(Color(0xFF22C55E)),
            )
        }
    }
}
