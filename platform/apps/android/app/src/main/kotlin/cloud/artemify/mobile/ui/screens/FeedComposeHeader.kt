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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile

/**
 * FeedComposeTopBar — Close button, Write/Preview switcher pill, and Publish action button.
 */
@Composable
internal fun FeedComposeTopBar(
    isPreview: Boolean,
    onTogglePreview: (Boolean) -> Unit,
    ready: Boolean,
    submitting: Boolean,
    uploading: Boolean,
    onDismiss: () -> Unit,
    onPublish: () -> Unit,
) {
    val arta = LocalArta.current

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(if (arta.isDark) Color(0x1AFFFFFF) else Color(0xFFF1F2F5))
                .clickable(onClick = onDismiss),
            contentAlignment = Alignment.Center,
        ) {
            Icon(ArtaIcons.close, "Cancel", tint = arta.textHandle, modifier = Modifier.size(17.dp))
        }

        Spacer(Modifier.width(12.dp))

        // Mode Switcher Pill (Write / Preview)
        Row(
            modifier = Modifier
                .clip(RoundedCornerShape(18.dp))
                .background(if (arta.isDark) Color(0xFF1B1B1F) else Color(0xFFECECEF))
                .padding(3.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(15.dp))
                    .background(if (!isPreview) if (arta.isDark) Color(0xFF26262B) else Color.White else Color.Transparent)
                    .clickable { onTogglePreview(false) }
                    .padding(horizontal = 12.dp, vertical = 5.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "Write",
                    style = ArtaTypography.labelMedium.copy(
                        fontWeight = if (!isPreview) FontWeight.Bold else FontWeight.Medium,
                        fontSize = 12.5.sp,
                    ),
                    color = if (!isPreview) arta.textPrimary else arta.textHandle,
                )
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(15.dp))
                    .background(if (isPreview) if (arta.isDark) Color(0xFF26262B) else Color.White else Color.Transparent)
                    .clickable { onTogglePreview(true) }
                    .padding(horizontal = 12.dp, vertical = 5.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "Preview",
                    style = ArtaTypography.labelMedium.copy(
                        fontWeight = if (isPreview) FontWeight.Bold else FontWeight.Medium,
                        fontSize = 12.5.sp,
                    ),
                    color = if (isPreview) arta.textPrimary else arta.textHandle,
                )
            }
        }

        Spacer(Modifier.weight(1f))

        // Publish Button
        val publishBtnShape = RoundedCornerShape(12.dp)
        Box(
            modifier = Modifier
                .shadow(
                    elevation = if (ready) 3.dp else 0.dp,
                    shape = publishBtnShape,
                    clip = false,
                )
                .clip(publishBtnShape)
                .background(
                    if (ready) arta.accent else if (arta.isDark) Color(0xFF26262B) else Color(0xFFE4E4E7),
                )
                .clickable(enabled = ready, onClick = onPublish)
                .padding(horizontal = 18.dp, vertical = 8.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = when {
                    submitting -> "Posting..."
                    uploading -> "Uploading..."
                    else -> "Publish"
                },
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.5.sp),
                color = if (ready) Color.White else arta.textHandle,
            )
        }
    }
}

/**
 * FeedComposeAuthorRow — Author avatar, name, handle, and Markdown badge.
 */
@Composable
internal fun FeedComposeAuthorRow(me: SocialProfile) {
    val arta = LocalArta.current

    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.padding(vertical = 4.dp),
    ) {
        SocialAvatar(
            url = me.avatarUrl,
            username = me.username,
            displayName = me.displayName,
            sizeDp = 38,
        )
        Spacer(Modifier.width(10.dp))
        Column {
            Text(
                me.displayName.ifBlank { "@" + me.username },
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 14.5.sp),
                color = arta.textPrimary,
            )
            Text(
                "@" + me.username,
                style = ArtaTypography.labelSmall,
                color = arta.textHandle,
            )
        }
        Spacer(Modifier.weight(1f))
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .background(if (arta.isDark) Color(0x1FFFFFFF) else Color(0xFFF1F2F5))
                .padding(horizontal = 8.dp, vertical = 3.dp),
        ) {
            Text(
                "Markdown Enabled",
                style = ArtaTypography.labelSmall.copy(fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold),
                color = arta.textHandle,
            )
        }
    }
}
