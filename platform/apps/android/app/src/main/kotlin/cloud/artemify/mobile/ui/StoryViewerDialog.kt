package cloud.artemify.mobile.ui

import android.net.Uri
import android.widget.Toast
import android.widget.VideoView
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SpaceStory
import cloud.artemify.mobile.data.timeAgo
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * Fullscreen Telegram/Instagram style Story Viewer Dialog.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoryViewerDialog(
    stories: List<SpaceStory>,
    initialAuthor: String,
    myUsername: String?,
    onDismiss: () -> Unit,
    onDeleteStory: (String) -> Unit,
    onAddStory: () -> Unit = {},
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var fetchedStories by remember { mutableStateOf<List<SpaceStory>?>(null) }
    LaunchedEffect(initialAuthor) {
        val clean = initialAuthor.removePrefix("@").lowercase()
        if (stories.none { it.authorUsername.removePrefix("@").equals(clean, ignoreCase = true) }) {
            val res = AppGraph.api.getStoriesFeed(author = clean)
            if (!res.isNullOrEmpty()) {
                StoriesStore.setStories(res)
                fetchedStories = res
            }
        }
    }

    val allVisibleStories = remember(stories, fetchedStories) {
        (stories + (fetchedStories ?: emptyList())).distinctBy { it.id }
    }

    // Group all stories by author
    val authorGroups = remember(allVisibleStories) {
        val map = linkedMapOf<String, MutableList<SpaceStory>>()
        for (s in allVisibleStories) {
            map.getOrPut(s.authorUsername) { mutableListOf() }.add(s)
        }
        map.map { (uname, list) ->
            StoryAuthorGroup(
                authorUsername = uname,
                authorDisplayName = list.first().authorDisplayName.orEmpty().ifBlank { "@$uname" },
                authorAvatarUrl = list.first().authorAvatarUrl,
                stories = list,
            )
        }
    }

    var groupIndex by remember(authorGroups, initialAuthor) {
        val idx = authorGroups.indexOfFirst { it.authorUsername.equals(initialAuthor, ignoreCase = true) }
        mutableIntStateOf(if (idx >= 0) idx else 0)
    }
    var storyIndex by remember(groupIndex) { mutableIntStateOf(0) }
    var isPaused by remember { mutableStateOf(false) }
    var showViewsSheet by remember { mutableStateOf(false) }
    var replyText by remember { mutableStateOf("") }
    var sendingReply by remember { mutableStateOf(false) }

    val currentGroup = authorGroups.getOrNull(groupIndex)
    if (currentGroup == null || currentGroup.stories.isEmpty()) {
        LaunchedEffect(Unit) { onDismiss() }
        return
    }

    val currentStory = currentGroup.stories.getOrNull(storyIndex) ?: currentGroup.stories.first()
    val isMine = currentStory.authorUsername.equals(myUsername.orEmpty(), ignoreCase = true)

    // Resolve media url & type
    val media = currentStory.media.firstOrNull()
    val mediaUrl = when {
        media == null || media.url.isNullOrBlank() -> null
        media.url.startsWith("http://") || media.url.startsWith("https://") -> media.url
        media.url.startsWith("/") -> "https://api.artemify.cloud" + media.url
        else -> "https://api.artemify.cloud/" + media.url
    }
    val isVideo = media != null && mediaUrl != null && (
        (media.mime?.startsWith("video") == true) ||
            mediaUrl.contains(".mp4", ignoreCase = true) ||
            mediaUrl.contains(".webm", ignoreCase = true) ||
            mediaUrl.contains(".mov", ignoreCase = true)
    )

    // Mark viewed
    LaunchedEffect(currentStory.id) {
        StoriesStore.markViewed(currentStory.id)
        AppGraph.api.markStoryViewed(currentStory.id)
    }

    // Story progress tracking:
    // For photos/text: driven by Animatable timer
    val photoProgress = remember { Animatable(0f) }
    // For video: driven by actual VideoView playback position (stays 0 while buffering)
    var videoProgress by remember(currentStory.id) { mutableFloatStateOf(0f) }
    var videoViewRef by remember(currentStory.id) { mutableStateOf<VideoView?>(null) }

    fun nextStory() {
        videoViewRef?.stopPlayback()
        videoViewRef = null
        if (storyIndex < currentGroup.stories.lastIndex) {
            storyIndex++
        } else if (groupIndex < authorGroups.lastIndex) {
            groupIndex++
            storyIndex = 0
        } else {
            onDismiss()
        }
    }

    fun prevStory() {
        videoViewRef?.stopPlayback()
        videoViewRef = null
        if (storyIndex > 0) {
            storyIndex--
        } else if (groupIndex > 0) {
            groupIndex--
            val prevGroup = authorGroups[groupIndex]
            storyIndex = prevGroup.stories.lastIndex
        }
    }

    // Reset photo timer when switching stories
    LaunchedEffect(currentStory.id) {
        photoProgress.snapTo(0f)
    }

    // Photo / text story progress timer
    LaunchedEffect(currentStory.id, isPaused, isVideo) {
        if (!isVideo && !isPaused) {
            val photoDurationMs = when {
                currentStory.durationMs != null && currentStory.durationMs > 1000 -> currentStory.durationMs.coerceIn(2000L, 15000L)
                else -> 6000L
            }
            val remaining = (1f - photoProgress.value).coerceIn(0f, 1f)
            val duration = (photoDurationMs * remaining).toInt().coerceAtLeast(200)
            photoProgress.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = duration, easing = LinearEasing),
            )
            if (photoProgress.value >= 1f) {
                nextStory()
            }
        }
    }

    // Video story progress tracker (polls currentPosition only while actually playing!)
    LaunchedEffect(currentStory.id, isPaused, isVideo, videoViewRef) {
        if (isVideo) {
            while (isActive) {
                val vv = videoViewRef
                if (vv != null && !isPaused) {
                    val dur = vv.duration
                    val cur = vv.currentPosition
                    if (dur > 0 && vv.isPlaying) {
                        videoProgress = (cur.toFloat() / dur.toFloat()).coerceIn(0f, 1f)
                    }
                }
                delay(50)
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        val animScale = remember { Animatable(0.93f) }
        val animAlpha = remember { Animatable(0f) }
        val dragOffset = remember { Animatable(0f) }
        LaunchedEffect(Unit) {
            launch { animScale.animateTo(1f, tween(220, easing = FastOutSlowInEasing)) }
            launch { animAlpha.animateTo(1f, tween(200, easing = LinearEasing)) }
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black)
                .graphicsLayer {
                    scaleX = animScale.value
                    scaleY = animScale.value
                    alpha = animAlpha.value
                },
        ) {
            // Main content with fluid horizontal translation
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        val off = dragOffset.value
                        translationX = off
                        val frac = (kotlin.math.abs(off) / 800f).coerceIn(0f, 0.25f)
                        scaleX = 1f - frac * 0.4f
                        scaleY = 1f - frac * 0.4f
                        alpha = (1f - frac * 1.2f).coerceIn(0.4f, 1f)
                    },
            ) {
                if (isVideo) {
                    key(currentStory.id) {
                        DisposableEffect(currentStory.id) {
                            onDispose {
                                videoViewRef?.stopPlayback()
                                videoViewRef = null
                            }
                        }
                        AndroidView(
                            factory = { ctx ->
                                VideoView(ctx).apply {
                                    videoViewRef = this
                                    isClickable = false
                                    isFocusable = false
                                    setVideoURI(Uri.parse(mediaUrl))
                                    setOnPreparedListener { mp ->
                                        mp.isLooping = false
                                        if (!isPaused) {
                                            start()
                                        }
                                    }
                                    setOnCompletionListener {
                                        nextStory()
                                    }
                                    setOnErrorListener { _, _, _ ->
                                        nextStory()
                                        true
                                    }
                                }
                            },
                            update = { vv ->
                                videoViewRef = vv
                                if (isPaused) {
                                    if (vv.isPlaying) vv.pause()
                                } else {
                                    if (!vv.isPlaying && vv.duration > 0 && vv.currentPosition < vv.duration) {
                                        vv.start()
                                    }
                                }
                            },
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                } else if (mediaUrl != null) {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        AsyncImage(
                            model = mediaUrl,
                            contentDescription = "Story media",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                } else {
                    // Artistic text-only story card
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(Color(0xFF2C0B4F), Color(0xFF6B11B0), Color(0xFF9E0059)),
                                ),
                            )
                            .padding(horizontal = 32.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = currentStory.body,
                            style = ArtaTypography.titleLarge.copy(fontSize = 24.sp, fontWeight = FontWeight.Bold),
                            color = Color.White,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }

            // Gesture & Swipe overlay (sits OVER media to capture all touches, hold-to-pause & horizontal swipes)
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(currentStory.id) {
                        detectTapGestures(
                            onPress = {
                                isPaused = true
                                val released = tryAwaitRelease()
                                isPaused = false
                            },
                            onTap = { offset ->
                                val screenWidth = size.width
                                if (offset.x < screenWidth * 0.35f) {
                                    prevStory()
                                } else {
                                    nextStory()
                                }
                            },
                        )
                    }
                    .draggable(
                        orientation = Orientation.Horizontal,
                        state = rememberDraggableState { delta ->
                            scope.launch {
                                dragOffset.snapTo(dragOffset.value + delta)
                            }
                        },
                        onDragStarted = {
                            isPaused = true
                        },
                        onDragStopped = { velocity ->
                            isPaused = false
                            scope.launch {
                                val currentVal = dragOffset.value
                                if (currentVal < -100f || velocity < -400f) {
                                    dragOffset.animateTo(-1200f, tween(160, easing = FastOutSlowInEasing))
                                    nextStory()
                                    dragOffset.snapTo(0f)
                                } else if (currentVal > 100f || velocity > 400f) {
                                    dragOffset.animateTo(1200f, tween(160, easing = FastOutSlowInEasing))
                                    prevStory()
                                    dragOffset.snapTo(0f)
                                } else {
                                    dragOffset.animateTo(0f, spring(stiffness = 500f, dampingRatio = 0.8f))
                                }
                            }
                        },
                    ),
            )

            // Top scrim & overlay
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.TopCenter)
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Black.copy(alpha = 0.75f), Color.Transparent),
                        ),
                    )
                    .statusBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                // Segmented progress bars
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    currentGroup.stories.forEachIndexed { idx, _ ->
                        val currentProg = if (isVideo) videoProgress else photoProgress.value
                        val segProgress = when {
                            idx < storyIndex -> 1f
                            idx == storyIndex -> currentProg
                            else -> 0f
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(2.5.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(Color.White.copy(alpha = 0.35f)),
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(segProgress)
                                    .height(2.5.dp)
                                    .background(Color.White),
                            )
                        }
                    }
                }

                // Header row
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    SocialAvatar(
                        url = currentGroup.authorAvatarUrl.orEmpty(),
                        username = currentGroup.authorUsername,
                        displayName = currentGroup.authorDisplayName,
                        sizeDp = 36,
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = currentGroup.authorDisplayName,
                                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                                color = Color.White,
                                maxLines = 1,
                            )
                            if (currentGroup.authorVerified || currentStory.authorVerified) {
                                Spacer(Modifier.width(4.dp))
                                VerifiedBadge(size = 14)
                            }
                        }
                        Text(
                            text = timeAgo(currentStory.createdAt),
                            style = ArtaTypography.labelSmall,
                            color = Color.White.copy(alpha = 0.7f),
                        )
                    }

                    // Actions if owner: Add another story (+) and Delete
                    if (isMine) {
                        IconButton(onClick = {
                            onDismiss()
                            onAddStory()
                        }) {
                            Icon(
                                imageVector = ArtaIcons.plus,
                                contentDescription = "Add another story",
                                tint = Color.White,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                        IconButton(onClick = {
                            scope.launch {
                                if (AppGraph.api.deleteStory(currentStory.id)) {
                                    onDeleteStory(currentStory.id)
                                    Toast.makeText(context, "Story deleted", Toast.LENGTH_SHORT).show()
                                    nextStory()
                                }
                            }
                        }) {
                            Icon(
                                imageVector = ArtaIcons.trash,
                                contentDescription = "Delete story",
                                tint = Color.White,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }

                    // Close button
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Close",
                            tint = Color.White,
                            modifier = Modifier.size(22.dp),
                        )
                    }
                }
            }

            // Bottom overlay: Caption and Views / Quick Reply
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .align(Alignment.BottomCenter)
                    .background(
                        Brush.verticalGradient(
                            listOf(Color.Transparent, Color.Black.copy(alpha = 0.85f)),
                        ),
                    )
                    .navigationBarsPadding()
                    .imePadding()
                    .padding(horizontal = 16.dp, vertical = 22.dp),
            ) {
                // Caption if media story has text
                if (media != null && currentStory.body.isNotBlank()) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.Black.copy(alpha = 0.55f))
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                    ) {
                        Text(
                            text = currentStory.body,
                            style = ArtaTypography.bodyMedium,
                            color = Color.White,
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                }

                // If owner: "👁 Views" button
                if (isMine) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(50))
                            .background(Color.White.copy(alpha = 0.18f))
                            .clickable {
                                isPaused = true
                                showViewsSheet = true
                            }
                            .padding(vertical = 10.dp),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.eye,
                            contentDescription = "Views",
                            tint = Color.White,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Story Views",
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = Color.White,
                        )
                    }
                } else {
                    // Quick reaction emojis
                    val quickEmojis = listOf("❤️", "🔥", "😂", "😮", "👏", "😍")
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            quickEmojis.forEach { emoji ->
                                Box(
                                    modifier = Modifier
                                        .size(42.dp)
                                        .clip(CircleShape)
                                        .background(Color.White.copy(alpha = 0.18f))
                                        .clickable(enabled = !sendingReply) {
                                            scope.launch {
                                                sendingReply = true
                                                try {
                                                    val mediaLabel = when {
                                                        isVideo -> "[Video Story]"
                                                        mediaUrl != null -> "[Photo Story]"
                                                        currentStory.body.isNotEmpty() -> currentStory.body.take(40)
                                                        else -> "Story"
                                                    }
                                                    val msg = "> Story (@${currentGroup.authorUsername})\n> $mediaLabel\n$emoji"
                                                    AppGraph.api.sendDm(currentGroup.authorUsername, msg)
                                                    Toast.makeText(context, "$emoji sent!", Toast.LENGTH_SHORT).show()
                                                } catch (err: Exception) {
                                                    Toast.makeText(context, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                                                } finally {
                                                    sendingReply = false
                                                }
                                            }
                                        },
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(emoji, fontSize = 21.sp)
                                }
                            }
                        }

                        // Sleek glass pill reply field
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(44.dp)
                                    .clip(CircleShape)
                                    .background(Color.Black.copy(alpha = 0.45f))
                                    .border(1.dp, Color.White.copy(alpha = 0.35f), CircleShape)
                                    .padding(horizontal = 16.dp),
                                contentAlignment = Alignment.CenterStart,
                            ) {
                                if (replyText.isEmpty()) {
                                    Text(
                                        "Reply to @${currentGroup.authorUsername}...",
                                        color = Color.White.copy(alpha = 0.6f),
                                        fontSize = 14.sp,
                                    )
                                }
                                BasicTextField(
                                    value = replyText,
                                    onValueChange = { replyText = it },
                                    singleLine = true,
                                    textStyle = androidx.compose.ui.text.TextStyle(
                                        color = Color.White,
                                        fontSize = 14.sp,
                                    ),
                                    cursorBrush = SolidColor(Color.White),
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                            if (replyText.isNotBlank()) {
                                Spacer(Modifier.width(8.dp))
                                Box(
                                    modifier = Modifier
                                        .size(44.dp)
                                        .clip(CircleShape)
                                        .background(LocalArta.current.accent)
                                        .clickable(enabled = !sendingReply) {
                                            val textToSend = replyText.trim()
                                            if (textToSend.isNotEmpty()) {
                                                scope.launch {
                                                    sendingReply = true
                                                    try {
                                                        val mediaLabel = when {
                                                            isVideo -> "[Video Story]"
                                                            mediaUrl != null -> "[Photo Story]"
                                                            currentStory.body.isNotEmpty() -> currentStory.body.take(40)
                                                            else -> "Story"
                                                        }
                                                        val msg = "> Story (@${currentGroup.authorUsername})\n> $mediaLabel\n$textToSend"
                                                        AppGraph.api.sendDm(currentGroup.authorUsername, msg)
                                                        Toast.makeText(context, "Reply sent!", Toast.LENGTH_SHORT).show()
                                                        replyText = ""
                                                    } catch (err: Exception) {
                                                        Toast.makeText(context, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                                                    } finally {
                                                        sendingReply = false
                                                    }
                                                }
                                            }
                                        },
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = ArtaIcons.send,
                                        contentDescription = "Send",
                                        tint = Color.White,
                                        modifier = Modifier.size(19.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Story Views sheet
    if (showViewsSheet) {
        StoryViewsSheet(
            storyId = currentStory.id,
            onDismiss = {
                showViewsSheet = false
                isPaused = false
            },
        )
    }
}
