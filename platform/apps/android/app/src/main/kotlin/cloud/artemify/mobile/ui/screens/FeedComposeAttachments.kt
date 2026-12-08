package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

/**
 * FeedComposeAttachmentsRow — Horizontal scrollable list of picked image/video attachments.
 */
@Composable
internal fun FeedComposeAttachmentsRow(
    attached: List<FeedAttach>,
    onEdit: (FeedAttach) -> Unit,
    onRemove: (FeedAttach) -> Unit,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current

    Row(
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
    ) {
        attached.forEach { item ->
            Box(
                Modifier
                    .size(76.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .border(1.dp, arta.border, RoundedCornerShape(12.dp))
                    .clickable { onEdit(item) },
            ) {
                AsyncImage(
                    model = item.uri,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
                // Edit chip overlay
                Box(
                    Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .background(Color(0xCC000000))
                        .padding(vertical = 3.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(ArtaIcons.edit3, "Edit", tint = Color.White, modifier = Modifier.size(10.dp))
                        Spacer(Modifier.width(3.dp))
                        Text("Edit", style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, color = Color.White))
                    }
                }
                // Remove button
                Box(
                    Modifier
                        .align(Alignment.TopEnd)
                        .padding(4.dp)
                        .size(20.dp)
                        .clip(CircleShape)
                        .background(Color(0xCC000000))
                        .clickable { onRemove(item) },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(ArtaIcons.close, null, tint = Color.White, modifier = Modifier.size(10.dp))
                }
            }
        }
    }
}

/**
 * FeedComposeBottomBar — Add media button, Video button, and Character counter.
 */
@Composable
internal fun FeedComposeBottomBar(
    attachedCount: Int,
    charCount: Int,
    onPickMedia: () -> Unit,
    onPickVideo: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current

    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .clip(RoundedCornerShape(10.dp))
                .background(if (arta.isDark) Color(0x1AFFFFFF) else Color(0xFFF1F2F5))
                .clickable(enabled = attachedCount < 4, onClick = onPickMedia)
                .padding(horizontal = 14.dp, vertical = 9.dp),
        ) {
            Icon(ArtaIcons.photoImg, null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
            Spacer(Modifier.width(6.dp))
            Text(
                "Add Media ($attachedCount/4)",
                style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp),
                color = arta.textPrimary,
            )
        }

        Spacer(Modifier.width(8.dp))

        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .clip(RoundedCornerShape(10.dp))
                .background(if (arta.isDark) Color(0x1AFFFFFF) else Color(0xFFF1F2F5))
                .clickable(enabled = attachedCount < 4, onClick = onPickVideo)
                .padding(horizontal = 12.dp, vertical = 9.dp),
        ) {
            Icon(ArtaIcons.play, null, tint = arta.textPrimary, modifier = Modifier.size(15.dp))
            Spacer(Modifier.width(6.dp))
            Text(
                "Video",
                style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp),
                color = arta.textPrimary,
            )
        }

        Spacer(Modifier.weight(1f))

        if (charCount > 0 || attachedCount > 0) {
            Text(
                "$charCount chars",
                style = ArtaTypography.labelSmall,
                color = arta.textHandle,
            )
        }
    }
}
