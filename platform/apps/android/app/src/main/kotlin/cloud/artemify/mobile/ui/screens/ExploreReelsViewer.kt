package cloud.artemify.mobile.ui.screens

import android.media.MediaPlayer
import android.net.Uri
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.FeedSort
import cloud.artemify.mobile.data.SocialComment
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.feedFeedPage
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.SharePostSheet
import cloud.artemify.mobile.ui.SocialAvatar
import cloud.artemify.mobile.ui.VerifiedBadge
import cloud.artemify.mobile.ui.isVideoAttachment
import cloud.artemify.mobile.ui.rememberShimmerBrush
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.util.Locale

/**
 * ExploreReelsViewer — 100% immersive Instagram Reels / TikTok full-screen viewer.
 *
 * Distinct features:
 * - Completely separate from Feed (NO PostCard / Twitter feed reused).
 * - Full-screen vertical snapping pager (`VerticalPager`).
 * - Author profile replaces the top navbar (Back + Avatar + Name + Verified + Profile pill + Mute).
 * - Full un-cropped media display (`ContentScale.Fit`) with pinch-to-zoom support.
 * - Unified connected compound action dock (Buttons + Add comment bar seamlessly joined in one frosted card).
 * - Audio unmuted by default in Explore reels.
 * - Double-tap to Upvote with heart pop animation.
 * - Infinite smart suggestion algorithm: as user flicks down, new explore recommendations
 *   are dynamically fetched and appended.
 */
@Composable
fun ExploreReelsViewer(
    posts: List<SocialPost>,
    initialIndex: Int,
    onBack: () -> Unit,
    onOpenProfile: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    BackHandler(onBack = onBack)

    var postList by remember(posts) { mutableStateOf(posts) }
    var savedIds by remember { mutableStateOf(setOf<String>()) }
    // Default UNMUTED audio as requested
    var isMuted by rememberSaveable { mutableStateOf(false) }
    var commentPost by remember { mutableStateOf<SocialPost?>(null) }
    var sharePost by remember { mutableStateOf<SocialPost?>(null) }
    var isLoadingMore by remember { mutableStateOf(false) }
    var nextCursor by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    val initialPage = initialIndex.coerceIn(0, (postList.size - 1).coerceAtLeast(0))
    val pagerState = rememberPagerState(
        initialPage = initialPage,
        pageCount = { postList.size },
    )

    // ── Smart Suggestion Algorithm ──
    LaunchedEffect(pagerState.currentPage) {
        if (pagerState.currentPage >= postList.size - 3 && !isLoadingMore && postList.isNotEmpty()) {
            isLoadingMore = true
            scope.launch(Dispatchers.IO) {
                try {
                    val suggested = AppGraph.api.exploreFeed(limit = 24)
                    val existingIds = postList.map { it.id }.toSet()
                    val fresh = suggested.filter { it.id !in existingIds }
                    if (fresh.isNotEmpty()) {
                        postList = postList + fresh
                    } else {
                        val hotFeed = AppGraph.api.feedFeedPage(sort = FeedSort.HOT, cursor = nextCursor, limit = 20)
                        nextCursor = hotFeed.nextCursor
                        val hotFresh = hotFeed.posts.filter { it.id !in existingIds }
                        if (hotFresh.isNotEmpty()) {
                            postList = postList + hotFresh
                        }
                    }
                } catch (_: Exception) {
                } finally {
                    isLoadingMore = false
                }
            }
        }
    }

    fun applyVote(postId: String) {
        val wasVoted = postList.firstOrNull { it.id == postId }?.hasVoted ?: return
        postList = postList.map { p ->
            if (p.id == postId) {
                p.copy(hasVoted = !wasVoted, voteCount = p.voteCount + (if (wasVoted) -1 else 1))
            } else p
        }
        cloud.artemify.mobile.data.FeedCache.updateVote(postId, !wasVoted, if (wasVoted) -1 else 1)
        scope.launch {
            try {
                AppGraph.api.toggleVote(postId)
            } catch (_: Exception) {
                postList = postList.map { p ->
                    if (p.id == postId) {
                        p.copy(hasVoted = wasVoted, voteCount = p.voteCount + (if (wasVoted) 1 else -1))
                    } else p
                }
            }
        }
    }

    fun applySave(postId: String) {
        val wasSaved = postId in savedIds
        savedIds = if (wasSaved) savedIds - postId else savedIds + postId
        scope.launch {
            try {
                AppGraph.api.toggleSave(postId)
            } catch (_: Exception) {
                savedIds = if (wasSaved) savedIds + postId else savedIds - postId
            }
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(Color.Black),
    ) {
        VerticalPager(
            state = pagerState,
            modifier = Modifier.fillMaxSize(),
            key = { index -> postList.getOrNull(index)?.id ?: index.toString() },
        ) { page ->
            val post = postList.getOrNull(page)
            if (post != null) {
                ReelPageItem(
                    post = post,
                    isActive = (page == pagerState.currentPage),
                    isSaved = post.id in savedIds,
                    isMuted = isMuted,
                    onToggleMute = { isMuted = !isMuted },
                    onBack = onBack,
                    onVote = { applyVote(post.id) },
                    onSave = { applySave(post.id) },
                    onComment = { commentPost = post },
                    onShare = { sharePost = post },
                    onOpenProfile = onOpenProfile,
                )
            }
        }

        // ── Comment Bottom Sheet ──
        commentPost?.let { p ->
            ReelCommentsSheet(
                post = p,
                onDismiss = { commentPost = null },
                onOpenProfile = onOpenProfile,
            )
        }

        // ── Enterprise Share Sheet ──
        sharePost?.let { p ->
            SharePostSheet(
                post = p,
                onDismiss = { sharePost = null },
            )
        }
    }
}

/**
 * Individual full-screen Reel / TikTok slide.
 */
@Composable
private fun ReelPageItem(
    post: SocialPost,
    isActive: Boolean,
    isSaved: Boolean,
    isMuted: Boolean,
    onToggleMute: () -> Unit,
    onBack: () -> Unit,
    onVote: () -> Unit,
    onSave: () -> Unit,
    onComment: () -> Unit,
    onShare: () -> Unit,
    onOpenProfile: (String) -> Unit,
) {
    val firstMedia = post.media.firstOrNull()
    val mediaUrl = firstMedia?.url.orEmpty()
    val isVideo = firstMedia != null && (isVideoAttachment(mediaUrl, firstMedia.mime))
    val heartPop = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    var captionExpanded by remember { mutableStateOf(false) }

    // Pinch-to-zoom state for full un-cropped images
    var zoomScale by remember { mutableFloatStateOf(1f) }
    var panOffset by remember { mutableStateOf(Offset.Zero) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .pointerInput(post.id) {
                detectTapGestures(
                    onDoubleTap = {
                        onVote()
                        scope.launch {
                            heartPop.snapTo(0f)
                            heartPop.animateTo(
                                1f,
                                tween(durationMillis = 500, easing = LinearOutSlowInEasing),
                            )
                        }
                    },
                    onTap = {
                        if (isVideo) {
                            onToggleMute()
                        }
                    },
                )
            },
    ) {
        // ── 1. Full Un-cropped Media (ContentScale.Fit: NOTHING is cut off) ──
        if (isVideo && mediaUrl.isNotEmpty()) {
            ReelVideoPlayer(
                videoUrl = mediaUrl,
                isActive = isActive,
                isMuted = isMuted,
                modifier = Modifier.fillMaxSize(),
            )
        } else if (mediaUrl.isNotEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(post.id) {
                        awaitEachGesture {
                            awaitFirstDown(requireUnconsumed = false)
                            do {
                                val event = awaitPointerEvent()
                                val activePointers = event.changes.filter { it.pressed }
                                if (activePointers.size >= 2 || zoomScale > 1.05f) {
                                    val zoom = event.calculateZoom()
                                    val pan = event.calculatePan()
                                    val newScale = (zoomScale * zoom).coerceIn(1f, 4f)
                                    zoomScale = newScale
                                    if (newScale > 1f) {
                                        panOffset += pan
                                    } else {
                                        panOffset = Offset.Zero
                                    }
                                    event.changes.forEach { it.consume() }
                                }
                            } while (event.changes.any { it.pressed })

                            // On gesture release, animate back to 1x scale smoothly
                            if (zoomScale != 1f || panOffset != Offset.Zero) {
                                scope.launch {
                                    androidx.compose.animation.core.animate(
                                        initialValue = zoomScale,
                                        targetValue = 1f,
                                        animationSpec = tween(durationMillis = 200),
                                    ) { value, _ -> zoomScale = value }
                                }
                                scope.launch {
                                    androidx.compose.animation.core.animate(
                                        initialValue = 1f,
                                        targetValue = 0f,
                                        animationSpec = tween(durationMillis = 200),
                                    ) { value, _ ->
                                        panOffset = Offset(panOffset.x * value, panOffset.y * value)
                                    }
                                }
                            }
                        }
                    },
                contentAlignment = Alignment.Center,
            ) {
                AsyncImage(
                    model = mediaUrl,
                    contentDescription = null,
                    // ContentScale.Fit ensures full 100% picture is visible with NO cutting off
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer {
                            scaleX = zoomScale
                            scaleY = zoomScale
                            translationX = panOffset.x
                            translationY = panOffset.y
                        },
                )
            }
        } else {
            // Text-driven reel card background
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF121217))
                    .padding(32.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = post.body,
                    style = ArtaTypography.titleMedium.copy(fontSize = 19.sp, lineHeight = 28.sp),
                    color = Color.White,
                )
            }
        }

        // ── 2. Double-tap Heart Pulse Animation ──
        if (heartPop.value > 0f && heartPop.value < 1f) {
            val scale = 0.5f + heartPop.value * 1.1f
            val alpha = (1f - heartPop.value).coerceIn(0f, 1f)
            Icon(
                imageVector = ArtaIcons.heartFill,
                contentDescription = null,
                tint = Color(0xFFFF2A85).copy(alpha = alpha),
                modifier = Modifier
                    .size(90.dp)
                    .align(Alignment.Center)
                    .graphicsLayer {
                        scaleX = scale
                        scaleY = scale
                    },
            )
        }

        // ── 3. Top Profile Bar (Replaces Navbar as requested) ──
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // Back button
            IconButton(
                onClick = onBack,
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.50f)),
            ) {
                Icon(
                    imageVector = ArtaIcons.arrowLeft,
                    contentDescription = "Back",
                    tint = Color.White,
                    modifier = Modifier.size(20.dp),
                )
            }

            Spacer(Modifier.width(8.dp))

            // Author Profile Header
            Row(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(50))
                    .background(Color.Black.copy(alpha = 0.50f))
                    .clickable { onOpenProfile(post.authorUsername) }
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SocialAvatar(
                    url = post.authorAvatarUrl,
                    username = post.authorUsername,
                    displayName = post.authorDisplayName,
                    sizeDp = 32,
                )
                Spacer(Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = post.authorDisplayName.ifBlank { "@" + post.authorUsername },
                            style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
                            color = Color.White,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (post.authorVerified) {
                            Spacer(Modifier.width(3.dp))
                            VerifiedBadge(size = 13)
                        }
                    }
                    Text(
                        text = "@" + post.authorUsername,
                        style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                        color = Color.White.copy(alpha = 0.70f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(Modifier.width(6.dp))
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color(0x33FFFFFF))
                        .border(1.dp, Color.White.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                        .padding(horizontal = 9.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = "Profile",
                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 11.sp),
                        color = Color.White,
                    )
                }
            }

            Spacer(Modifier.width(8.dp))

            // Mute / Unmute audio button
            if (isVideo) {
                IconButton(
                    onClick = onToggleMute,
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = 0.50f)),
                ) {
                    Icon(
                        imageVector = if (isMuted) ArtaIcons.volumeOff else ArtaIcons.volume,
                        contentDescription = "Mute",
                        tint = Color.White,
                        modifier = Modifier.size(19.dp),
                    )
                }
            }
        }

        // ── 4. Bottom Content Overlay with Unified Connected Action Dock ──
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .align(Alignment.BottomCenter)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.Black.copy(alpha = 0.40f),
                            Color.Black.copy(alpha = 0.92f),
                        ),
                    ),
                )
                .navigationBarsPadding()
                .padding(bottom = 6.dp),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp),
            ) {
                // Post Caption / Body
                if (post.body.isNotEmpty()) {
                    Text(
                        text = post.body,
                        style = ArtaTypography.bodyMedium.copy(fontSize = 13.5.sp),
                        color = Color.White.copy(alpha = 0.95f),
                        maxLines = if (captionExpanded) Int.MAX_VALUE else 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.clickable { captionExpanded = !captionExpanded },
                    )
                    Spacer(Modifier.height(10.dp))
                }

                // ── The User's Unified Connected Action Dock (matching sketch in uploaded image) ──
                // Connected pod: Top buttons island seamlessly sitting on top of the wide comment pill
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    // Upper Island: The 4 Action buttons (Upvote, Comment, Share, Bookmark)
                    Row(
                        modifier = Modifier
                            .clip(
                                RoundedCornerShape(
                                    topStart = 24.dp,
                                    topEnd = 24.dp,
                                    bottomStart = 0.dp,
                                    bottomEnd = 0.dp,
                                ),
                            )
                            .background(Color(0xD9181822)) // frosted dark glass surface
                            .border(
                                width = 1.dp,
                                color = Color(0x33FFFFFF),
                                shape = RoundedCornerShape(
                                    topStart = 24.dp,
                                    topEnd = 24.dp,
                                    bottomStart = 0.dp,
                                    bottomEnd = 0.dp,
                                ),
                            )
                            .padding(horizontal = 16.dp, vertical = 7.dp),
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        // 1. Upvote Button
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .clickable { onVote() }
                                .padding(horizontal = 6.dp, vertical = 4.dp),
                        ) {
                            Icon(
                                imageVector = if (post.hasVoted) ArtaIcons.arrowUpFill else ArtaIcons.arrowUp,
                                contentDescription = "Upvote",
                                tint = if (post.hasVoted) Color(0xFFFF2A85) else Color.White,
                                modifier = Modifier.size(20.dp),
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = formatCount(post.voteCount),
                                color = if (post.hasVoted) Color(0xFFFF2A85) else Color.White,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }

                        // 2. Comments Button
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .clickable { onComment() }
                                .padding(horizontal = 6.dp, vertical = 4.dp),
                        ) {
                            Icon(
                                imageVector = ArtaIcons.messageCircle,
                                contentDescription = "Comment",
                                tint = Color.White,
                                modifier = Modifier.size(19.dp),
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = formatCount(post.commentCount),
                                color = Color.White,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }

                        // 3. Share Button
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .clickable { onShare() },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = ArtaIcons.share2,
                                contentDescription = "Share",
                                tint = Color.White,
                                modifier = Modifier.size(17.dp),
                            )
                        }

                        // 4. Bookmark / Save Button
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .clickable { onSave() },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = if (isSaved) ArtaIcons.bookmarkFill else ArtaIcons.bookmark,
                                contentDescription = "Save",
                                tint = if (isSaved) Color(0xFFFFC107) else Color.White,
                                modifier = Modifier.size(17.dp),
                            )
                        }
                    }

                    // Lower Part: Wide "Add comment…" pill seamlessly attached directly under the island
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(22.dp))
                            .background(Color(0xD9181822))
                            .border(
                                width = 1.dp,
                                color = Color(0x33FFFFFF),
                                shape = RoundedCornerShape(22.dp),
                            )
                            .clickable { onComment() }
                            .padding(horizontal = 16.dp, vertical = 11.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "Add comment…",
                                color = Color.White.copy(alpha = 0.70f),
                                fontSize = 13.5.sp,
                                modifier = Modifier.weight(1f),
                            )
                            Icon(
                                imageVector = ArtaIcons.send,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.45f),
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Dedicated Full-bleed Video Player for Reels with default UNMUTED audio.
 */
@Composable
private fun ReelVideoPlayer(
    videoUrl: String,
    isActive: Boolean,
    isMuted: Boolean,
    modifier: Modifier = Modifier,
) {
    var isPrepared by remember { mutableStateOf(false) }
    var videoViewRef by remember { mutableStateOf<VideoView?>(null) }
    var mediaPlayerRef by remember { mutableStateOf<MediaPlayer?>(null) }

    DisposableEffect(videoUrl) {
        onDispose {
            runCatching { videoViewRef?.stopPlayback() }
            mediaPlayerRef = null
            videoViewRef = null
        }
    }

    LaunchedEffect(isActive, isPrepared) {
        val vv = videoViewRef ?: return@LaunchedEffect
        if (isPrepared) {
            if (isActive) {
                if (!vv.isPlaying) vv.start()
            } else {
                if (vv.isPlaying) vv.pause()
            }
        }
    }

    LaunchedEffect(isMuted, mediaPlayerRef) {
        mediaPlayerRef?.let { mp ->
            val vol = if (isMuted) 0f else 1f
            runCatching { mp.setVolume(vol, vol) }
        }
    }

    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        if (!isPrepared) {
            val shimmer = rememberShimmerBrush()
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(shimmer),
            )
        }

        AndroidView(
            factory = { ctx ->
                VideoView(ctx).apply {
                    setOnErrorListener { _, _, _ ->
                        runCatching { stopPlayback() }
                        true
                    }
                    val headers = mutableMapOf<String, String>()
                    headers["User-Agent"] = "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36"
                    runCatching {
                        setVideoURI(Uri.parse(videoUrl), headers)
                    }
                    setOnPreparedListener { mp ->
                        mediaPlayerRef = mp
                        isPrepared = true
                        runCatching {
                            mp.isLooping = true
                            val vol = if (isMuted) 0f else 1f
                            mp.setVolume(vol, vol)
                            if (isActive) mp.start()
                        }
                    }
                    videoViewRef = this
                }
            },
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer { alpha = if (isPrepared && isActive) 1f else 0f },
        )
    }
}

/**
 * Reels Comments Bottom Sheet.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ReelCommentsSheet(
    post: SocialPost,
    onDismiss: () -> Unit,
    onOpenProfile: (String) -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val arta = LocalArta.current
    var comments by remember { mutableStateOf<List<SocialComment>?>(null) }
    var inputDraft by remember { mutableStateOf("") }
    var isSending by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(post.id) {
        try {
            comments = AppGraph.api.postComments(post.id)
        } catch (_: Exception) {
            comments = emptyList()
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color(0xFF18181F),
        contentColor = Color.White,
        modifier = Modifier.imePadding(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 320.dp, max = 560.dp)
                .padding(bottom = 16.dp),
        ) {
            Text(
                text = "Comments (${comments?.size ?: post.commentCount})",
                style = ArtaTypography.titleMedium,
                color = Color.White,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .align(Alignment.CenterHorizontally)
                    .padding(vertical = 12.dp),
            )

            // Comments List
            if (comments == null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator(
                        color = arta.accent,
                        modifier = Modifier.size(32.dp),
                    )
                }
            } else if (comments!!.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "No comments yet. Start the conversation!",
                        color = Color(0xFFA1A1AA),
                        fontSize = 13.5.sp,
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    items(comments!!, key = { it.id }) { c ->
                        Row(verticalAlignment = Alignment.Top) {
                            SocialAvatar(
                                url = c.authorAvatarUrl,
                                username = c.authorUsername,
                                displayName = c.authorDisplayName,
                                sizeDp = 34,
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(
                                    text = "@" + c.authorUsername,
                                    style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                    color = Color.White,
                                )
                                Spacer(Modifier.height(2.dp))
                                Text(
                                    text = c.body,
                                    style = ArtaTypography.bodyMedium,
                                    color = Color(0xFFE4E4E8),
                                )
                            }
                        }
                    }
                }
            }

            // Input Row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = inputDraft,
                    onValueChange = { inputDraft = it },
                    placeholder = { Text("Add comment…", color = Color(0xFF71717A)) },
                    singleLine = true,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = arta.accent,
                        unfocusedBorderColor = Color(0xFF27272A),
                        focusedContainerColor = Color(0xFF121217),
                        unfocusedContainerColor = Color(0xFF121217),
                    ),
                    shape = RoundedCornerShape(24.dp),
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(8.dp))
                TextButton(
                    enabled = inputDraft.trim().isNotEmpty() && !isSending,
                    onClick = {
                        val text = inputDraft.trim()
                        if (text.isNotEmpty() && !isSending) {
                            isSending = true
                            scope.launch {
                                try {
                                    val created = AppGraph.api.createComment(post.id, text)
                                    comments = (comments ?: emptyList()) + created
                                    inputDraft = ""
                                } catch (_: Exception) {
                                } finally {
                                    isSending = false
                                }
                            }
                        }
                    },
                ) {
                    Text(
                        text = if (isSending) "…" else "Post",
                        color = if (inputDraft.trim().isNotEmpty()) arta.accent else Color(0xFF71717A),
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
    }
}

private fun formatCount(count: Int): String {
    return when {
        count >= 1_000_000 -> String.format(Locale.US, "%.1fM", count / 1_000_000f)
        count >= 1_000 -> String.format(Locale.US, "%.1fK", count / 1_000f)
        else -> count.toString()
    }
}
