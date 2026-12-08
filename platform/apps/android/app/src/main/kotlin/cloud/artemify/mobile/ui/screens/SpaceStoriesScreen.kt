package cloud.artemify.mobile.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Person
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SpaceStory
import cloud.artemify.mobile.data.StoryViewerEntry
import cloud.artemify.mobile.ui.ArtaTypography
import coil.compose.AsyncImage
import kotlinx.coroutines.launch

/**
 * Horizontal story tray (Telegram channel/group stories parity).
 * Shown at the top of a space's room list / info area when stories exist
 * or when the viewer has manage_story permission.
 */
@Composable
fun SpaceStoriesTray(
    kind: String,
    slug: String,
    myUsername: String,
    canManageStory: Boolean,
    isDark: Boolean,
    accent: Color,
) {
    val scope = rememberCoroutineScope()
    var stories by remember { mutableStateOf<List<SpaceStory>>(emptyList()) }
    var viewerOpen by remember { mutableStateOf(false) }
    var viewerStart by remember { mutableStateOf(0) }
    var loaded by remember { mutableStateOf(false) }

    LaunchedEffect(kind, slug) {
        stories = AppGraph.api.getSpaceStories(kind, slug).orEmpty()
        loaded = true
    }

    if (!loaded || (stories.isEmpty() && !canManageStory)) return

    LazyRow(
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
    ) {
        if (canManageStory) {
            item {
                StoryRing(
                    avatarUrl = null,
                    label = "Add Story",
                    hasUnseen = false,
                    isAddButton = true,
                    accent = accent,
                    isDark = isDark,
                    onClick = { /* TODO: open story composer */ },
                )
            }
        }
        items(stories, key = { it.id }) { story ->
            val idx = stories.indexOf(story)
            StoryRing(
                avatarUrl = story.authorAvatarUrl,
                label = "@" + story.authorUsername,
                hasUnseen = true,
                isAddButton = false,
                accent = accent,
                isDark = isDark,
                onClick = {
                    viewerStart = idx
                    viewerOpen = true
                },
            )
        }
    }

    if (viewerOpen && stories.isNotEmpty()) {
        StoryViewer(
            stories = stories,
            initialIndex = viewerStart.coerceIn(0, stories.lastIndex),
            myUsername = myUsername,
            canManageStory = canManageStory,
            accent = accent,
            onDismiss = { viewerOpen = false },
            onDelete = { storyId ->
                scope.launch {
                    AppGraph.api.deleteStory(storyId)
                    stories = stories.filter { it.id != storyId }
                    if (stories.isEmpty()) viewerOpen = false
                }
            },
        )
    }
}

@Composable
private fun StoryRing(
    avatarUrl: String?,
    label: String,
    hasUnseen: Boolean,
    isAddButton: Boolean,
    accent: Color,
    isDark: Boolean,
    onClick: () -> Unit,
) {
    val ringColor = if (hasUnseen && !isAddButton) accent else Color.Gray.copy(alpha = 0.4f)
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier.clickable { onClick() },
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(60.dp)
                .background(ringColor, CircleShape)
                .padding(2.dp),
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .fillMaxSize()
                    .background(if (isDark) Color(0xFF1A1A1A) else Color.White, CircleShape)
                    .padding(2.dp),
            ) {
                if (isAddButton) {
                    Icon(Icons.Default.Add, contentDescription = "Add Story", tint = accent, modifier = Modifier.size(28.dp))
                } else if (!avatarUrl.isNullOrEmpty()) {
                    AsyncImage(
                        model = avatarUrl,
                        contentDescription = label,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize().clip(CircleShape),
                    )
                } else {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.fillMaxSize().background(accent.copy(alpha = 0.2f), CircleShape),
                    ) {
                        Text(label.trimStart('@').take(1).uppercase(), color = accent, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                    }
                }
            }
        }
        Spacer(Modifier.height(4.dp))
        Text(
            label,
            style = ArtaTypography.labelSmall,
            color = if (isDark) Color.White.copy(alpha = 0.8f) else Color.Black.copy(alpha = 0.7f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.widthIn(max = 64.dp),
            textAlign = TextAlign.Center,
        )
    }
}

// ── Story Viewer (fullscreen) ───────────────────────────────────────────────

@Composable
private fun StoryViewer(
    stories: List<SpaceStory>,
    initialIndex: Int,
    myUsername: String,
    canManageStory: Boolean,
    accent: Color,
    onDismiss: () -> Unit,
    onDelete: (String) -> Unit,
) {
    val scope = rememberCoroutineScope()
    var current by remember { mutableStateOf(initialIndex) }
    val story = stories.getOrNull(current) ?: return
    val progress = remember(current) { Animatable(0f) }
    var showViewers by remember { mutableStateOf(false) }
    val isOwn = story.authorUsername == myUsername
    val duration = 5000L

    LaunchedEffect(current) {
        scope.launch {
            runCatching { AppGraph.api.markStoryViewed(story.id) }
        }
        progress.snapTo(0f)
        progress.animateTo(1f, animationSpec = tween(duration.toInt(), easing = LinearEasing))
        if (current < stories.lastIndex) current++ else onDismiss()
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnClickOutside = false),
    ) {
        Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {

            // Story media or text
            val media = story.media.firstOrNull()
            if (media != null) {
                AsyncImage(
                    model = media.url,
                    contentDescription = "Story",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.fillMaxSize(),
                )
            } else if (story.body.isNotEmpty()) {
                Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
                    Text(story.body, color = Color.White, fontSize = 22.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(32.dp))
                }
            }

            // Top gradient
            Box(
                modifier = Modifier.fillMaxWidth().height(140.dp)
                    .background(Brush.verticalGradient(listOf(Color.Black.copy(alpha = 0.65f), Color.Transparent))),
            )

            // Progress + header
            Column(modifier = Modifier.align(Alignment.TopCenter).fillMaxWidth().padding(top = 50.dp, start = 12.dp, end = 12.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(3.dp), modifier = Modifier.fillMaxWidth()) {
                    stories.forEachIndexed { idx, _ ->
                        Box(modifier = Modifier.weight(1f).height(2.dp).clip(RoundedCornerShape(1.dp)).background(Color.White.copy(alpha = 0.35f))) {
                            val fill = when { idx < current -> 1f; idx == current -> progress.value; else -> 0f }
                            Box(modifier = Modifier.fillMaxHeight().fillMaxWidth(fill).background(Color.White))
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    if (!story.authorAvatarUrl.isNullOrEmpty()) {
                        AsyncImage(model = story.authorAvatarUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(32.dp).clip(CircleShape))
                        Spacer(Modifier.width(8.dp))
                    }
                    Column(Modifier.weight(1f)) {
                        Text("@" + story.authorUsername, color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Text(formatStoryTime(story.createdAt), color = Color.White.copy(alpha = 0.7f), fontSize = 11.sp)
                    }
                    IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White) }
                }
            }

            // Bottom: caption + action buttons
            Column(
                modifier = Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                    .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.6f))))
                    .padding(16.dp),
            ) {
                if (story.body.isNotEmpty() && story.media.isNotEmpty()) {
                    Text(story.body, color = Color.White, fontSize = 14.sp)
                    Spacer(Modifier.height(8.dp))
                }
                if (isOwn || canManageStory) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        IconButton(onClick = { showViewers = true }) {
                            Icon(Icons.Default.Person, contentDescription = "Viewers", tint = Color.White)
                        }
                        IconButton(onClick = { onDelete(story.id) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color.White)
                        }
                    }
                }
            }

            // Tap zones: left = prev, right = next
            Row(modifier = Modifier.fillMaxSize()) {
                Box(modifier = Modifier.weight(1f).fillMaxHeight().clickable(
                    indication = null, interactionSource = remember { MutableInteractionSource() }
                ) { scope.launch { progress.snapTo(0f) }; if (current > 0) current-- else onDismiss() })
                Box(modifier = Modifier.weight(1f).fillMaxHeight().clickable(
                    indication = null, interactionSource = remember { MutableInteractionSource() }
                ) { scope.launch { progress.snapTo(0f) }; if (current < stories.lastIndex) current++ else onDismiss() })
            }
        }
    }

    if (showViewers) {
        StoryViewersSheet(storyId = story.id, accent = accent, onDismiss = { showViewers = false })
    }
}

// ── Story Viewers Bottom Sheet ──────────────────────────────────────────────

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun StoryViewersSheet(
    storyId: String,
    accent: Color,
    onDismiss: () -> Unit,
) {
    var viewers by remember { mutableStateOf<List<StoryViewerEntry>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }

    LaunchedEffect(storyId) {
        viewers = AppGraph.api.getStoryViews(storyId).orEmpty()
        loading = false
    }

    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Color(0xFF1A1A1A)) {
        Column(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
            Text("Viewed by ${viewers.size}", style = ArtaTypography.titleMedium, color = Color.White)
            Spacer(Modifier.height(12.dp))
            if (loading) {
                CircularProgressIndicator(color = accent, modifier = Modifier.align(Alignment.CenterHorizontally))
            } else if (viewers.isEmpty()) {
                Text("No views yet.", style = ArtaTypography.bodyMedium, color = Color.Gray)
            } else {
                viewers.forEach { v ->
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.size(36.dp).background(accent.copy(alpha = 0.2f), CircleShape)) {
                            Text(v.username.take(1).uppercase(), color = accent, fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(v.displayName.orEmpty().ifEmpty { "@" + v.username }, style = ArtaTypography.bodyMedium, color = Color.White)
                            Text("@" + v.username, style = ArtaTypography.labelSmall, color = Color.Gray)
                        }
                        Text(formatStoryTime(v.viewedAt.orEmpty()), style = ArtaTypography.labelSmall, color = Color.Gray)
                    }
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}

private fun formatStoryTime(iso: String): String {
    if (iso.isEmpty()) return ""
    return try {
        val instant = java.time.Instant.parse(iso)
        val diff = System.currentTimeMillis() - instant.toEpochMilli()
        when {
            diff < 60_000 -> "just now"
            diff < 3_600_000 -> "${diff / 60_000}m ago"
            diff < 86_400_000 -> "${diff / 3_600_000}h ago"
            else -> "${diff / 86_400_000}d ago"
        }
    } catch (_: Exception) { "" }
}
