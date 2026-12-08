package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.StoryViewerEntry
import cloud.artemify.mobile.data.timeAgo

/**
 * Story Views BottomSheet — list of viewers who watched the story.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoryViewsSheet(
    storyId: String,
    onDismiss: () -> Unit,
) {
    val arta = LocalArta.current
    var viewers by remember { mutableStateOf<List<StoryViewerEntry>?>(null) }
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(storyId) {
        try {
            viewers = AppGraph.api.getStoryViews(storyId) ?: emptyList()
        } catch (_: Exception) {
            viewers = emptyList()
        } finally {
            loading = false
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = if (arta.isDark) Color(0xFF18181B) else Color(0xFFFFFFFF),
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .navigationBarsPadding()
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "Story Views (${viewers?.size ?: 0})",
                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                    modifier = Modifier.weight(1f),
                )
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = ArtaIcons.close,
                        contentDescription = "Close",
                        tint = arta.textHandle,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }

            when {
                loading -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(140.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(24.dp), color = arta.accent)
                    }
                }
                viewers.isNullOrEmpty() -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 32.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "No views yet",
                            style = ArtaTypography.bodyMedium,
                            color = arta.textHandle,
                        )
                    }
                }
                else -> {
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 340.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(viewers.orEmpty(), key = { it.username }) { viewer ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (arta.isDark) Color(0xFF232327) else Color(0xFFF4F4F5))
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                            ) {
                                SocialAvatar(
                                    url = viewer.avatarUrl.orEmpty(),
                                    username = viewer.username,
                                    displayName = viewer.displayName.orEmpty(),
                                    sizeDp = 38,
                                )
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = viewer.displayName.orEmpty().ifBlank { "@" + viewer.username },
                                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                                        color = arta.textPrimary,
                                        maxLines = 1,
                                    )
                                    Text(
                                        text = "@" + viewer.username,
                                        style = ArtaTypography.labelSmall,
                                        color = arta.textHandle,
                                    )
                                }
                                viewer.viewedAt?.let { viewedAt ->
                                    Text(
                                        text = timeAgo(viewedAt),
                                        style = ArtaTypography.labelSmall,
                                        color = arta.textHandle,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
