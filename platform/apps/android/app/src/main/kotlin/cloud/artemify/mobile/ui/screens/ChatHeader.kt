package cloud.artemify.mobile.ui

import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.timeAgo

/**
 * Floating header bar for ChatScreen: frosted wallpaper pill, back button,
 * avatar + name + status, voice stage toggle, search button, and more menu.
 */
@Composable
internal fun ChatFloatingHeader(
    theme: ChatUiTheme,
    arta: ArtaColors,
    doodleTheme: ChatUiTheme,
    doodleTile: ImageBitmap,
    doodleTint: Color?,
    doodleEnabled: Boolean,
    isRoom: Boolean,
    avatarUrl: String,
    effectiveHeader: String,
    username: String,
    typing: Boolean,
    peerProfile: SocialProfile?,
    hasVoiceActive: Boolean,
    inChatSearchOpen: Boolean,
    onBack: () -> Unit,
    onOpenProfile: () -> Unit,
    onOpenSpaceSettings: () -> Unit,
    onVoiceStageClick: () -> Unit,
    onToggleSearch: () -> Unit,
    onHeaderMenuClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val openStoryViewer = LocalStoryViewer.current

    Box(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = 8.dp, vertical = 6.dp),
    ) {
        Box(
            modifier = Modifier
                .matchParentSize()
                .clip(RoundedCornerShape(50))
                .background(theme.panel.copy(alpha = 0.22f)),
        ) {
            Canvas(Modifier.matchParentSize().blur(14.dp)) {
                drawDoodleTile(
                    base = doodleTheme.wall,
                    tile = doodleTile,
                    tint = doodleTint,
                    enabled = doodleEnabled,
                )
            }
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .clickable { onBack() },
            ) {
                Icon(
                    imageVector = ArtaIcons.chevronRight,
                    contentDescription = "Back",
                    tint = theme.ink,
                    modifier = Modifier
                        .rotate(180f)
                        .size(20.dp),
                )
            }
            Spacer(Modifier.width(4.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .clickable {
                        if (isRoom) onOpenSpaceSettings() else onOpenProfile()
                    }
                    .padding(horizontal = 4.dp, vertical = 2.dp),
            ) {
                ChatAvatar(
                    url = avatarUrl,
                    name = effectiveHeader,
                    size = 38.dp,
                    theme = theme,
                    username = if (isRoom) null else username,
                    onClick = {
                        if (isRoom) onOpenSpaceSettings() else onOpenProfile()
                    },
                    onOpenStory = { openStoryViewer(it) },
                )
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        effectiveHeader,
                        style = ArtaTypography.titleSmall,
                        color = theme.ink,
                        maxLines = 1,
                        overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                    )
                    Text(
                        when {
                            typing -> "typing…"
                            isRoom -> "tap for group / channel info"
                            peerProfile?.online == true -> "online"
                            peerProfile?.lastSeen != null ->
                                ("last seen " + timeAgo(peerProfile.lastSeen ?: "")).trim()
                            else -> "last seen recently"
                        },
                        style = ArtaTypography.labelMedium,
                        color = if (typing) arta.accent else theme.inkSoft,
                        maxLines = 1,
                    )
                }
            }
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(
                        if (hasVoiceActive) Color(0xFF10B981).copy(alpha = 0.22f)
                        else Color.Transparent
                    )
                    .clickable { onVoiceStageClick() }
                    .padding(6.dp),
            ) {
                Icon(
                    imageVector = if (isRoom) ArtaIcons.volume else ArtaIcons.phone,
                    contentDescription = "Voice Stage",
                    tint = if (hasVoiceActive) Color(0xFF10B981) else theme.ink,
                    modifier = Modifier.size(20.dp),
                )
            }
            Spacer(Modifier.width(2.dp))
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .clickable { onToggleSearch() }
                    .padding(6.dp),
            ) {
                Icon(
                    imageVector = ArtaIcons.search,
                    contentDescription = "Search messages",
                    tint = if (inChatSearchOpen) arta.accent else theme.ink,
                    modifier = Modifier.size(19.dp),
                )
            }
            Spacer(Modifier.width(2.dp))
            Text(
                "⋮",
                color = theme.ink,
                fontSize = 20.sp,
                modifier = Modifier
                    .clip(CircleShape)
                    .clickable { onHeaderMenuClick() }
                    .padding(8.dp),
            )
        }
    }
}

/**
 * In-chat search bar overlay.
 */
@Composable
internal fun ChatInChatSearchBar(
    query: String,
    onQueryChange: (String) -> Unit,
    onClose: () -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(if (theme.dark) Color(0xFF222428) else Color(0xFFF1F2F4))
            .border(1.dp, theme.hairline, RoundedCornerShape(12.dp))
            .padding(horizontal = 10.dp, vertical = 6.dp),
    ) {
        Icon(
            imageVector = ArtaIcons.search,
            contentDescription = null,
            tint = arta.accent,
            modifier = Modifier.size(17.dp),
        )
        Spacer(Modifier.width(8.dp))
        BasicTextField(
            value = query,
            onValueChange = onQueryChange,
            singleLine = true,
            textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink, fontSize = 14.sp),
            modifier = Modifier.weight(1f),
            decorationBox = { innerTextField ->
                if (query.isEmpty()) {
                    Text(
                        "Search messages...",
                        style = ArtaTypography.bodyMedium,
                        color = theme.inkSoft,
                        fontSize = 14.sp,
                    )
                }
                innerTextField()
            },
        )
        if (query.isNotEmpty()) {
            Icon(
                imageVector = ArtaIcons.close,
                contentDescription = "Clear",
                tint = theme.inkSoft,
                modifier = Modifier
                    .size(18.dp)
                    .clickable { onQueryChange("") },
            )
            Spacer(Modifier.width(6.dp))
        }
        Text(
            "Done",
            fontSize = 12.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = arta.accent,
            modifier = Modifier
                .clickable { onClose() }
                .padding(horizontal = 4.dp, vertical = 2.dp),
        )
    }
}

/**
 * Top bar displayed when multiple messages are selected.
 */
@Composable
internal fun ChatSelectionTopBar(
    selectedCount: Int,
    onCancel: () -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp),
    ) {
        Text(
            if (selectedCount == 0) "Select messages" else "$selectedCount selected",
            style = ArtaTypography.titleSmall,
            color = theme.ink,
            modifier = Modifier.weight(1f),
        )
        Text(
            "Cancel",
            style = ArtaTypography.labelLarge,
            color = arta.accent,
            modifier = Modifier.clickable { onCancel() },
        )
    }
}

/**
 * Pinned message bar card at the top of the chat list.
 */
@Composable
internal fun ChatPinnedBar(
    pinned: String,
    theme: ChatUiTheme,
    arta: ArtaColors,
    onClick: () -> Unit,
    onUnpin: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 4.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(theme.panel.copy(alpha = 0.85f))
            .clickable { onClick() },
    ) {
        Box(
            Modifier
                .width(3.dp)
                .height(34.dp)
                .background(arta.accent),
        )
        Spacer(Modifier.width(8.dp))
        Column(Modifier.weight(1f).padding(vertical = 6.dp)) {
            Text("Pinned message", style = ArtaTypography.labelMedium, color = arta.accent, maxLines = 1)
            Text(pinnedPreview(pinned), style = ArtaTypography.labelMedium, color = theme.inkSoft, maxLines = 1)
        }
        Text(
            "✕",
            color = theme.inkSoft,
            fontSize = 15.sp,
            modifier = Modifier
                .clip(CircleShape)
                .clickable { onUnpin() }
                .padding(6.dp),
        )
    }
}
