package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ChatActionSheet(
    target: ChatRowView,
    isPinned: Boolean,
    isArchived: Boolean,
    isMuted: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onTogglePin: () -> Unit,
    onToggleArchive: () -> Unit,
    onToggleMute: () -> Unit,
    onToggleRead: () -> Unit,
    onToggleBlock: (() -> Unit)? = null,
    onDeleteChat: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = theme.panel,
        tonalElevation = 6.dp,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Chat header preview
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(theme.wall.copy(alpha = 0.6f))
                    .padding(12.dp),
            ) {
                RowAvatar(target, theme)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            target.name,
                            style = ArtaTypography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            color = theme.ink,
                            maxLines = 1,
                        )
                        if (target.verified) {
                            Spacer(Modifier.width(5.dp))
                            VerifiedBadge(size = 15)
                        }
                    }
                    Text(
                        if (target.isRoom) "Group / Channel" else "@" + target.key,
                        style = ArtaTypography.labelMedium,
                        color = theme.inkSoft,
                    )
                }
            }

            // Actions container
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(theme.wall)
                    .border(1.dp, theme.hairline, RoundedCornerShape(16.dp)),
            ) {
                // Pin / Unpin
                ChatActionItem(
                    icon = ArtaIcons.pin,
                    title = if (isPinned) "Unpin from top" else "Pin to top",
                    tint = if (isPinned) accent else theme.ink,
                    theme = theme,
                    onClick = {
                        onDismiss()
                        onTogglePin()
                    },
                )
                Box(Modifier.fillMaxWidth().height(1.dp).background(theme.hairline.copy(alpha = 0.5f)))

                // Archive / Unarchive
                ChatActionItem(
                    icon = ArtaIcons.archive,
                    title = if (isArchived) "Unarchive chat" else "Archive chat",
                    tint = if (isArchived) accent else theme.ink,
                    theme = theme,
                    onClick = {
                        onDismiss()
                        onToggleArchive()
                    },
                )
                Box(Modifier.fillMaxWidth().height(1.dp).background(theme.hairline.copy(alpha = 0.5f)))

                // Mute / Unmute
                ChatActionItem(
                    icon = ArtaIcons.bell,
                    title = if (isMuted) "Unmute notifications" else "Mute notifications",
                    tint = theme.ink,
                    theme = theme,
                    onClick = {
                        onDismiss()
                        onToggleMute()
                    },
                )
                Box(Modifier.fillMaxWidth().height(1.dp).background(theme.hairline.copy(alpha = 0.5f)))

                // Mark as read / unread
                ChatActionItem(
                    icon = ArtaIcons.check,
                    title = if (target.unreadCount > 0) "Mark as read" else "Mark as unread",
                    tint = theme.ink,
                    theme = theme,
                    onClick = {
                        onDismiss()
                        onToggleRead()
                    },
                )

                // Block (if direct chat)
                if (onToggleBlock != null && !target.isRoom) {
                    Box(Modifier.fillMaxWidth().height(1.dp).background(theme.hairline.copy(alpha = 0.5f)))
                    ChatActionItem(
                        icon = ArtaIcons.shield,
                        title = "Block user",
                        tint = Color(0xFFEF4444),
                        theme = theme,
                        onClick = {
                            onDismiss()
                            onToggleBlock()
                        },
                    )
                }

                // Delete / Clear history
                Box(Modifier.fillMaxWidth().height(1.dp).background(theme.hairline.copy(alpha = 0.5f)))
                ChatActionItem(
                    icon = ArtaIcons.trash,
                    title = if (target.isRoom) "Leave room" else "Delete chat",
                    tint = Color(0xFFEF4444),
                    theme = theme,
                    onClick = {
                        onDismiss()
                        onDeleteChat()
                    },
                )
            }
        }
    }
}

@Composable
private fun ChatActionItem(
    icon: ImageVector,
    title: String,
    tint: Color,
    theme: ChatUiTheme,
    onClick: () -> Unit,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 13.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(20.dp),
        )
        Spacer(Modifier.width(14.dp))
        Text(
            title,
            style = ArtaTypography.bodyMedium,
            fontWeight = FontWeight.Medium,
            color = tint,
            fontSize = 15.sp,
        )
    }
}
