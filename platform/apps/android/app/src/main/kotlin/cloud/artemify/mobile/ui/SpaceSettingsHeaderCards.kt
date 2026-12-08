package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SpaceInfo

internal fun LazyListScope.spaceHeroAndManagementSections(
    info: SpaceInfo?,
    kind: String,
    slug: String,
    canManage: Boolean,
    busy: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    adminsCount: Int,
    rolesCount: Int,
    bansCount: Int,
    onPickAvatar: () -> Unit,
    onEditName: (String) -> Unit,
    onEditDescription: (String) -> Unit,
    onVisibilityChanged: (Boolean) -> Unit,
    onCopyInvite: () -> Unit,
    onOpenRoles: () -> Unit,
    onOpenBans: () -> Unit,
    onOpenSlowMode: () -> Unit,
    onOpenWelcome: () -> Unit,
    onLiveToggle: (Boolean) -> Unit,
) {
    // HERO PROFILE CARD
    item {
        val space = info
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(theme.panel)
                .border(1.dp, theme.hairline, RoundedCornerShape(18.dp))
                .padding(vertical = 18.dp, horizontal = 16.dp),
        ) {
            Box(contentAlignment = Alignment.Center) {
                ChatAvatar(
                    url = space?.avatarUrl.orEmpty(),
                    name = space?.name ?: slug,
                    size = 80.dp,
                    theme = theme,
                    onClick = if (canManage) {
                        { if (!busy) onPickAvatar() }
                    } else null,
                )
                if (canManage) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .size(26.dp)
                            .clip(CircleShape)
                            .background(accent)
                            .clickable { if (!busy) onPickAvatar() },
                    ) {
                        Icon(
                            imageVector = ArtaIcons.edit3,
                            contentDescription = "Change photo",
                            tint = Color.White,
                            modifier = Modifier.size(14.dp),
                        )
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(enabled = canManage && !busy) {
                        onEditName(space?.name ?: "")
                    }
                    .padding(horizontal = 8.dp, vertical = 2.dp),
            ) {
                Text(
                    text = space?.name ?: slug,
                    style = ArtaTypography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    color = theme.ink,
                )
                if (canManage) {
                    Spacer(Modifier.width(6.dp))
                    Icon(
                        imageVector = ArtaIcons.edit3,
                        contentDescription = "Edit name",
                        tint = accent,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
            Text(
                text = (if (info?.visibility == "private") "Private " else "Public ") +
                    (if (kind == "channels") "channel" else "group") + " · @" + slug,
                style = ArtaTypography.labelMedium,
                color = theme.inkSoft,
            )
            Spacer(Modifier.height(8.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(theme.wall.copy(alpha = 0.5f))
                    .clickable(enabled = canManage && !busy) {
                        onEditDescription(space?.description.orEmpty())
                    }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(
                        text = "Description",
                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                        color = theme.inkSoft,
                    )
                    Text(
                        text = space?.description.orEmpty().ifEmpty { if (canManage) "Tap to add description..." else "No description" },
                        style = ArtaTypography.bodyMedium,
                        color = if (space?.description.isNullOrEmpty()) theme.inkSoft.copy(alpha = 0.6f) else theme.ink,
                    )
                }
                if (canManage) {
                    Icon(
                        imageVector = ArtaIcons.edit3,
                        contentDescription = "Edit description",
                        tint = accent.copy(alpha = 0.7f),
                        modifier = Modifier.size(14.dp),
                    )
                }
            }
        }
    }

    // SECTION: SETTINGS (Visibility + Invite Link)
    item {
        SettingsGroupCard(theme = theme) {
            SettingsItem(
                icon = if (info?.visibility == "private") ArtaIcons.lock else ArtaIcons.compass,
                label = "Public " + (if (kind == "channels") "Channel" else "Group"),
                subtitle = if (info?.visibility == "private") "Only invited members can join" else "Listed in Explore & search for everyone",
                theme = theme,
                accent = accent,
                enabled = canManage && !busy,
                trailing = {
                    Switch(
                        checked = info?.visibility?.let { it != "private" } ?: true,
                        onCheckedChange = onVisibilityChanged,
                        enabled = canManage && !busy,
                        colors = SwitchDefaults.colors(checkedTrackColor = accent),
                    )
                },
            )
            SettingsDivider(theme)
            SettingsItem(
                icon = ArtaIcons.link,
                label = "Invite Link",
                subtitle = "artemify.cloud/" + slug,
                value = "Copy",
                theme = theme,
                accent = accent,
                onClick = onCopyInvite,
            )
        }
    }

    // SECTION: MANAGEMENT (Admins, Roles, Bans, SlowMode, Welcome, Live)
    if (canManage) {
        item {
            Text(
                text = "MANAGEMENT",
                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, letterSpacing = 1.sp),
                color = theme.inkSoft,
                modifier = Modifier.padding(start = 6.dp, top = 4.dp, bottom = 2.dp),
            )
        }
        item {
            SettingsGroupCard(theme = theme) {
                SettingsItem(
                    icon = ArtaIcons.shield,
                    label = "Administrators",
                    value = "$adminsCount",
                    theme = theme,
                    accent = accent,
                    onClick = onOpenRoles,
                )
                SettingsDivider(theme)
                SettingsItem(
                    icon = ArtaIcons.sliders,
                    label = "Manage Roles",
                    value = if (rolesCount == 0) "Default" else "$rolesCount",
                    theme = theme,
                    accent = accent,
                    onClick = onOpenRoles,
                )
                SettingsDivider(theme)
                SettingsItem(
                    icon = ArtaIcons.userStroke,
                    label = "Banned Members",
                    value = if (bansCount == 0) "None" else "$bansCount",
                    theme = theme,
                    accent = accent,
                    onClick = onOpenBans,
                )
                SettingsDivider(theme)
                SettingsItem(
                    icon = ArtaIcons.flame,
                    label = "Slow Mode",
                    value = when (info?.slowModeSeconds ?: 0) {
                        0 -> "Off"
                        10 -> "10s"
                        30 -> "30s"
                        60 -> "1m"
                        300 -> "5m"
                        900 -> "15m"
                        3600 -> "1h"
                        else -> "${info?.slowModeSeconds}s"
                    },
                    theme = theme,
                    accent = accent,
                    onClick = onOpenSlowMode,
                )
                SettingsDivider(theme)
                SettingsItem(
                    icon = ArtaIcons.messageCircle,
                    label = "Welcome Message",
                    value = if (info?.welcomeMessage.isNullOrEmpty()) "Off" else "On",
                    theme = theme,
                    accent = accent,
                    onClick = onOpenWelcome,
                )
                SettingsDivider(theme)
                SettingsItem(
                    icon = ArtaIcons.bell,
                    label = "Live Stream",
                    subtitle = if (info?.liveActive == true) "Live now: ${info?.liveTitle.orEmpty().ifEmpty { "No title" }}" else "Broadcast voice or video",
                    theme = theme,
                    accent = accent,
                    trailing = {
                        Switch(
                            checked = info?.liveActive == true,
                            onCheckedChange = onLiveToggle,
                            enabled = !busy,
                            colors = SwitchDefaults.colors(checkedTrackColor = accent),
                        )
                    },
                )
            }
        }
    }
}
