package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.GroupRoom

internal fun LazyListScope.spaceRoomsSection(
    rooms: List<GroupRoom>,
    canManage: Boolean,
    busy: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    onAddRoom: () -> Unit,
    onRenameRoom: (GroupRoom) -> Unit,
    onDeleteRoom: (GroupRoom) -> Unit,
) {
    item {
        Text(
            text = "DISCUSSION ROOMS (${rooms.size})",
            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, letterSpacing = 1.sp),
            color = theme.inkSoft,
            modifier = Modifier.padding(start = 6.dp, top = 4.dp, bottom = 2.dp),
        )
    }
    item {
        SettingsGroupCard(theme = theme) {
            if (canManage) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(enabled = !busy) { onAddRoom() }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(accent.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.plus,
                            contentDescription = null,
                            tint = accent,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Text(
                        text = "Add Room",
                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = accent,
                    )
                }
                if (rooms.isNotEmpty()) {
                    SettingsDivider(theme)
                }
            }
            rooms.forEachIndexed { index, room ->
                val voice = room.isVoice()
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                ) {
                    Text(
                        text = if (voice) "\uD83D\uDD08" else "#",
                        style = ArtaTypography.titleMedium,
                        color = accent,
                        modifier = Modifier.width(24.dp),
                    )
                    Column(Modifier.weight(1f)) {
                        Text(room.name, style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium), color = theme.ink)
                        Text(room.slug, style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    }
                    if (canManage) {
                        Text(
                            text = "Rename",
                            color = accent,
                            style = ArtaTypography.labelMedium,
                            modifier = Modifier
                                .clickable(enabled = !busy) { onRenameRoom(room) }
                                .padding(6.dp),
                        )
                        Text(
                            text = "Delete",
                            color = Danger,
                            style = ArtaTypography.labelMedium,
                            modifier = Modifier
                                .clickable(enabled = !busy) { onDeleteRoom(room) }
                                .padding(6.dp),
                        )
                    }
                }
                if (index < rooms.lastIndex) {
                    SettingsDivider(theme)
                }
            }
        }
    }
}
