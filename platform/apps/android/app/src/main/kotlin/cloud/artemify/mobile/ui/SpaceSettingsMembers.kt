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
import cloud.artemify.mobile.data.SpaceMember

internal fun LazyListScope.spaceMembersSection(
    kind: String,
    members: List<SpaceMember>,
    canManage: Boolean,
    busy: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    onAddMember: () -> Unit,
    onSelectMember: (SpaceMember) -> Unit,
) {
    item {
        Text(
            text = if (kind == "channels") "SUBSCRIBERS (${members.size})" else "MEMBERS (${members.size})",
            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, letterSpacing = 1.sp),
            color = theme.inkSoft,
            modifier = Modifier.padding(start = 6.dp, top = 4.dp, bottom = 2.dp),
        )
    }
    item {
        SettingsGroupCard(theme = theme) {
            // "+ Add Member" at the top of the card!
            if (canManage) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(enabled = !busy) { onAddMember() }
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
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = if (kind == "channels") "Add Subscriber" else "Add Member",
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = accent,
                        )
                        Text(
                            text = "Add friends from recent chats or username",
                            style = ArtaTypography.labelSmall,
                            color = theme.inkSoft,
                        )
                    }
                    Icon(
                        imageVector = ArtaIcons.chevronRight,
                        contentDescription = null,
                        tint = accent.copy(alpha = 0.7f),
                        modifier = Modifier.size(16.dp),
                    )
                }
                if (members.isNotEmpty()) {
                    SettingsDivider(theme)
                }
            }

            // Member items
            members.forEachIndexed { index, member ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelectMember(member) }
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                ) {
                    SocialAvatar(
                        url = "",
                        username = member.username,
                        displayName = member.displayName,
                        sizeDp = 38,
                    )
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = member.displayName.ifEmpty { "@" + member.username },
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                            color = theme.ink,
                            maxLines = 1,
                        )
                        Text(
                            text = "@" + member.username,
                            style = ArtaTypography.labelSmall,
                            color = theme.inkSoft,
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        when (member.role) {
                            "owner" -> Text(
                                "Owner",
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = accent,
                            )
                            "admin" -> Text(
                                "Admin",
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = accent.copy(alpha = 0.85f),
                            )
                        }
                        if (!member.tag.isNullOrEmpty()) {
                            Text(
                                text = member.tag,
                                style = ArtaTypography.labelSmall,
                                color = theme.inkSoft,
                            )
                        }
                    }
                    Spacer(Modifier.width(4.dp))
                    Icon(
                        imageVector = ArtaIcons.chevronRight,
                        contentDescription = null,
                        tint = theme.inkSoft.copy(alpha = 0.4f),
                        modifier = Modifier.size(14.dp),
                    )
                }
                if (index < members.lastIndex) {
                    SettingsDivider(theme)
                }
            }
        }
    }
}
