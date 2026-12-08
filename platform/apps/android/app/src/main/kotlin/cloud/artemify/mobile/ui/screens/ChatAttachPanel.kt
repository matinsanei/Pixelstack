package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.ChatUiTheme
import cloud.artemify.mobile.ui.Lucide

private data class AttachActionItem(
    val id: String,
    val title: String,
    val icon: ImageVector,
    val iconBg: Color,
)

/**
 * In-place attachment panel rendered right below the chat input bar (like emoji panel)
 * with direct action buttons, no search bar, and no tabs.
 */
@Composable
internal fun ChatAttachPanel(
    keyboardHeight: Dp,
    theme: ChatUiTheme,
    arta: ArtaColors,
    onPickPhoto: () -> Unit,
    onPickCamera: () -> Unit,
    onPickDoc: () -> Unit,
    onPickMusic: () -> Unit,
    onSelectFormKind: (String) -> Unit,
    onPickLocation: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val items = listOf(
        AttachActionItem("photo", "Gallery", Lucide.film, Color(0xFF3B82F6)),
        AttachActionItem("camera", "Camera", ArtaIcons.camera, Color(0xFF10B981)),
        AttachActionItem("doc", "File", Lucide.folder, Color(0xFF8B5CF6)),
        AttachActionItem("music", "Music", Lucide.music, Color(0xFFEC4899)),
        AttachActionItem("poll", "Poll", ArtaIcons.poll, Color(0xFFF59E0B)),
        AttachActionItem("check", "Checklist", ArtaIcons.checklist, Color(0xFF06B6D4)),
        AttachActionItem("article", "Article", ArtaIcons.article, Color(0xFF6366F1)),
        AttachActionItem("location", "Location", ArtaIcons.locationPin, Color(0xFFEF4444)),
    )

    Column(
        modifier = modifier
            .fillMaxWidth()
            .height(keyboardHeight.coerceIn(220.dp, 340.dp))
            .background(theme.panel)
            .padding(horizontal = 14.dp, vertical = 8.dp),
    ) {
        LazyVerticalGrid(
            columns = GridCells.Fixed(4),
            modifier = Modifier.fillMaxWidth().weight(1f),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
            contentPadding = PaddingValues(vertical = 10.dp),
        ) {
            items(count = items.size, key = { items[it].id }) { idx ->
                val action = items[idx]
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .clickable {
                            when (action.id) {
                                "photo" -> onPickPhoto()
                                "camera" -> onPickCamera()
                                "doc" -> onPickDoc()
                                "music" -> onPickMusic()
                                "poll" -> onSelectFormKind("poll")
                                "check" -> onSelectFormKind("check")
                                "article" -> onSelectFormKind("article")
                                "location" -> onPickLocation()
                            }
                        }
                        .padding(vertical = 6.dp),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(action.iconBg.copy(alpha = 0.16f))
                            .border(1.2.dp, action.iconBg.copy(alpha = 0.4f), CircleShape),
                    ) {
                        Icon(
                            imageVector = action.icon,
                            contentDescription = action.title,
                            tint = action.iconBg,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = action.title,
                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Medium),
                        color = theme.ink,
                        fontSize = 11.5.sp,
                        textAlign = TextAlign.Center,
                        maxLines = 1,
                    )
                }
            }
        }
    }
}
