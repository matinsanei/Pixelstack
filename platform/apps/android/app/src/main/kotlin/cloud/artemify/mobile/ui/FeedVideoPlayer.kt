package cloud.artemify.mobile.ui

import android.media.MediaPlayer
import android.net.Uri
import android.widget.VideoView
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Ambient post ID that is currently centered in the viewport for video autoplay.
 */
val LocalActivePostId = compositionLocalOf<String?> { null }

/**
 * FeedVideoPlayer — Instagram-style inline feed video player:
 * - Autoplays when post enters center (~60%) of viewport.
 * - Pauses automatically when scrolled away.
 * - Always shows video thumbnail/first-frame preview as background so it's never black/empty.
 * - Single-tap toggles pause/play with a brief visual feedback badge.
 * - Double-tap triggers upvote with animated heart pop.
 * - Mute/unmute button in bottom corner (default muted like Instagram).
 * - No permanent static play icon.
 */
@Composable
fun FeedVideoPlayer(
    videoUrl: String,
    thumbUrl: String?,
    postId: String,
    onDoubleTapVote: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    // Read the ambient active post HERE (deep in the tree) so that when the
    // centered post changes only the video cells recompose — not every card.
    val isActive = LocalActivePostId.current == postId

    var isPrepared by remember { mutableStateOf(false) }
    var isMuted by rememberSaveable { mutableStateOf(false) }
    var userPaused by rememberSaveable(videoUrl) { mutableStateOf(false) }
    var showControlFeedback by remember { mutableStateOf<Boolean?>(null) } // true=play, false=pause

    var videoViewRef by remember { mutableStateOf<VideoView?>(null) }
    var mediaPlayerRef by remember { mutableStateOf<MediaPlayer?>(null) }

    // PERF CRITICAL: the native VideoView (and its MediaPlayer buffer) is only
    // created after the post has actually reached the viewport center. Before
    // that we render just the poster frame — otherwise every video that merely
    // gets composed ahead of the viewport spawns a full media pipeline, and a
    // video-heavy feed chokes the UI thread (the old lag root cause).
    var everActive by remember(videoUrl) { mutableStateOf(false) }
    LaunchedEffect(isActive) {
        if (isActive) everActive = true
    }

    val shouldPlay = isActive && !userPaused
    val heart = remember { Animatable(0f) }

    // When active state changes: if scrolled away, reset userPaused to false for next appearance
    LaunchedEffect(isActive) {
        if (!isActive) {
            videoViewRef?.pause()
        } else if (!userPaused && isPrepared) {
            videoViewRef?.start()
        }
    }

    // React to shouldPlay
    LaunchedEffect(shouldPlay, isPrepared) {
        val vv = videoViewRef ?: return@LaunchedEffect
        if (isPrepared) {
            if (shouldPlay) {
                if (!vv.isPlaying) {
                    vv.start()
                }
            } else {
                if (vv.isPlaying) {
                    vv.pause()
                }
            }
        }
    }

    // Apply mute/volume to MediaPlayer
    LaunchedEffect(isMuted, mediaPlayerRef) {
        mediaPlayerRef?.let { mp ->
            val vol = if (isMuted) 0f else 1f
            runCatching { mp.setVolume(vol, vol) }
        }
    }

    // Hide tap control feedback after 650ms
    LaunchedEffect(showControlFeedback) {
        if (showControlFeedback != null) {
            delay(650)
            showControlFeedback = null
        }
    }

    val lifecycleOwner = androidx.lifecycle.compose.LocalLifecycleOwner.current
    DisposableEffect(lifecycleOwner) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_PAUSE ||
                event == androidx.lifecycle.Lifecycle.Event.ON_STOP
            ) {
                videoViewRef?.pause()
            } else if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) {
                if (shouldPlay && isPrepared) {
                    videoViewRef?.start()
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    DisposableEffect(videoUrl) {
        onDispose {
            runCatching { videoViewRef?.stopPlayback() }
            mediaPlayerRef = null
            videoViewRef = null
        }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .clip(RoundedCornerShape(12.dp))
            .background(arta.surfaceMuted)
            .pointerInput(videoUrl, shouldPlay) {
                detectTapGestures(
                    onTap = {
                        // Single-tap: Toggle pause / resume
                        if (shouldPlay) {
                            userPaused = true
                            videoViewRef?.pause()
                            showControlFeedback = false
                        } else {
                            userPaused = false
                            videoViewRef?.start()
                            showControlFeedback = true
                        }
                    },
                    onDoubleTap = {
                        // Double-tap: Upvote (like) + animated heart pop
                        onDoubleTapVote()
                        scope.launch {
                            heart.snapTo(0f)
                            heart.animateTo(
                                1f,
                                tween(durationMillis = 550, easing = LinearOutSlowInEasing),
                            )
                        }
                    },
                )
            },
        contentAlignment = Alignment.Center,
    ) {
        // ── 1. Video Thumbnail / Skeleton Backdrop ──
        val hasStaticThumb = !thumbUrl.isNullOrEmpty() && !isVideoAttachment(thumbUrl)
        if (hasStaticThumb) {
            AsyncImage(
                model = thumbUrl,
                contentDescription = "Video preview",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            // Elegant shimmer skeleton placeholder when video has no thumbnail
            val shimmer = rememberShimmerBrush()
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(shimmer),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.play,
                    contentDescription = null,
                    tint = Color.White.copy(alpha = 0.35f),
                    modifier = Modifier.size(38.dp),
                )
            }
        }

        // ── 2. Native Video Surface (lazily attached — poster-only before activation) ──
        if (everActive) {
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
                                if (shouldPlay) {
                                    start()
                                }
                            }
                        }
                        videoViewRef = this
                    }
                },
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        // Keep VideoView transparent until isPrepared so the thumbnail
                        // remains seamlessly visible without black frame tearing
                        alpha = if (isPrepared && shouldPlay) 1f else 0f
                    },
            )
        }

        // ── 3. Quick Tap Feedback Indicator (Play / Pause) ──
        showControlFeedback?.let { isPlayingFeedback ->
            Box(
                modifier = Modifier
                    .size(54.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.65f))
                    .border(1.5.dp, Color.White.copy(alpha = 0.8f), CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (isPlayingFeedback) ArtaIcons.play else ArtaIcons.pause,
                    contentDescription = if (isPlayingFeedback) "Playing" else "Paused",
                    tint = Color.White,
                    modifier = Modifier.size(24.dp).then(if (isPlayingFeedback) Modifier.offset(x = 1.dp) else Modifier),
                )
            }
        }

        // ── 4. Double-Tap Heart Upvote Animation ──
        if (heart.value > 0f && heart.value < 1f) {
            Icon(
                imageVector = ArtaIcons.heartFill,
                contentDescription = "Upvoted",
                tint = Color(0xFFFF3366),
                modifier = Modifier
                    .size(72.dp)
                    .graphicsLayer {
                        val t = heart.value
                        scaleX = 0.7f + 0.45f * t
                        scaleY = 0.7f + 0.45f * t
                        alpha = (1f - t)
                    },
            )
        }

        // ── 5. Mute / Unmute Button (Bottom Right) ──
        Box(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(10.dp)
                .size(32.dp)
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.6f))
                .clickable {
                    isMuted = !isMuted
                },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = if (isMuted) ArtaIcons.volumeOff else ArtaIcons.volume,
                contentDescription = if (isMuted) "Unmute" else "Mute",
                tint = Color.White,
                modifier = Modifier.size(15.dp),
            )
        }
    }
}
