package cloud.artemify.mobile.ui

import android.media.MediaPlayer
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import cloud.artemify.mobile.data.AppGraph
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt



/**
 * App-wide persistent cinema player overlay.
 * Lives at the root of AppShell so the stream stays alive across chat switches,
 * messages tabs, explore, and feed without restarting or disappearing!
 */
@Composable
fun CinemaPlayerGlobalHost() {
    val currentCinema = CinemaSessionManager.state ?: return
    if (CinemaSessionManager.isDismissed) return

    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val density = LocalDensity.current
    val config = LocalConfiguration.current

    var isPlaying by remember(currentCinema.url) { mutableStateOf(currentCinema.isPlaying) }
    var hasError by remember(currentCinema.url) { mutableStateOf(false) }
    var errorDetails by remember(currentCinema.url) { mutableStateOf<String?>(null) }
    var showControls by remember { mutableStateOf(true) }
    var showHostCloseDialog by remember { mutableStateOf(false) }

    var videoViewRef by remember { mutableStateOf<VideoView?>(null) }
    var mediaPlayerRef by remember { mutableStateOf<MediaPlayer?>(null) }

    var currentPositionMs by remember { mutableIntStateOf(0) }
    var durationMs by remember { mutableIntStateOf(0) }
    var isSeeking by remember { mutableStateOf(false) }
    var seekPositionMs by remember { mutableFloatStateOf(0f) }

    var hostLivePositionMs by remember(currentCinema.url) {
        mutableIntStateOf(CinemaSessionManager.lastPlaybackPositionMs)
    }
    var isViewerLive by remember(currentCinema.url) { mutableStateOf(true) }
    var isBuffering by remember { mutableStateOf(false) }

    var resolvedUrl by remember(currentCinema.url) { mutableStateOf<String?>(null) }
    var isResolving by remember(currentCinema.url) { mutableStateOf(true) }

    val mode = CinemaSessionManager.mode
    val isLeader = CinemaSessionManager.isLeader

    CinemaSyncEffects(
        context = context,
        isLeader = isLeader,
        isPlaying = isPlaying,
        isSeeking = isSeeking,
        isViewerLive = isViewerLive,
        mediaPlayerRef = mediaPlayerRef,
        videoViewRef = videoViewRef,
        currentPositionMs = currentPositionMs,
        onBufferingChange = { isBuffering = it },
        onPositionChange = { currentPositionMs = it },
        onHostLivePositionChange = { hostLivePositionMs = it },
        onPlayStateChange = { isPlaying = it },
    )

    // Resolve stream redirects
    LaunchedEffect(currentCinema.url) {
        isResolving = true
        hasError = false
        errorDetails = null
        val finalUrl = resolveStreamUrlDirect(currentCinema.url)
        resolvedUrl = finalUrl
        isResolving = false
    }

    // Auto-hide controls timer: 3.5 seconds while playing
    LaunchedEffect(showControls, isPlaying, isSeeking) {
        if (showControls && isPlaying && !isSeeking) {
            delay(3500)
            showControls = false
        }
    }

    // Live position ticker
    LaunchedEffect(isPlaying, isSeeking) {
        while (true) {
            if (!isSeeking) {
                runCatching {
                    val mp = mediaPlayerRef
                    val vv = videoViewRef
                    val pos = mp?.currentPosition ?: vv?.currentPosition ?: 0
                    val dur = mp?.duration ?: vv?.duration ?: 0
                    if (pos >= 0) currentPositionMs = pos
                    if (dur > 0) durationMs = dur
                    // Keep the resume point warm for mode switches (floating <-> fullscreen)
                    if (pos > 0) CinemaSessionManager.lastPlaybackPositionMs = pos
                }
            }
            delay(400)
        }
    }

    // Fullscreen Back gesture exits back to floating/docked
    if (mode == CinemaPlayerMode.FULLSCREEN) {
        BackHandler {
            CinemaSessionManager.mode = CinemaPlayerMode.FLOATING
        }
    }

    // Immersive fullscreen: hide status bar (clock, battery) + navigation bars,
    // restore them for every other mode. Transient bars come back on swipe.
    val view = LocalView.current
    DisposableEffect(mode) {
        val window = (context as? android.app.Activity)?.window
        val controller = window?.let { WindowCompat.getInsetsController(it, view) }
        if (mode == CinemaPlayerMode.FULLSCREEN && controller != null) {
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.navigationBars())
        } else {
            controller?.show(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.navigationBars())
        }
        onDispose {
            controller?.show(WindowInsetsCompat.Type.statusBars() or WindowInsetsCompat.Type.navigationBars())
        }
    }

    // Orientation-aware fullscreen layout: portrait stacks the live chat under the
    // video, landscape uses a YouTube-style toggleable chat sidebar.
    val isLandscape = config.orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE
    var landscapeChatOpen by remember { mutableStateOf(true) }

    // Host close confirmation dialog
    if (showHostCloseDialog) {
        CinemaHostCloseDialog(
            onDismiss = { showHostCloseDialog = false },
            onEndForEveryone = {
                showHostCloseDialog = false
                val kind = CinemaSessionManager.spaceKind
                val slug = CinemaSessionManager.spaceSlug
                scope.launch {
                    runCatching { AppGraph.api.stopCinema(kind, slug) }
                }
                CinemaSessionManager.stop()
            },
            onCloseForMe = {
                showHostCloseDialog = false
                CinemaSessionManager.dismissForMe()
            },
        )
    }

    val screenWidthPx = with(density) { config.screenWidthDp.dp.toPx() }
    val screenHeightPx = with(density) { config.screenHeightDp.dp.toPx() }
    val floatingWidthDp = CinemaSessionManager.floatingWidthDp.dp
    val floatingWidthPx = with(density) { floatingWidthDp.toPx() }

    fun jumpToLive() {
        val targetMs = hostLivePositionMs.coerceAtLeast(0)
        runCatching {
            mediaPlayerRef?.seekTo(targetMs)
            videoViewRef?.seekTo(targetMs)
            if (!isPlaying) {
                mediaPlayerRef?.start() ?: videoViewRef?.start()
            }
        }
        currentPositionMs = targetMs
        isPlaying = true
        isViewerLive = true
    }

    // Toggle Play/Pause reliably using both MediaPlayer and VideoView
    fun togglePlay() {
        val mp = mediaPlayerRef
        val vv = videoViewRef
        if (isPlaying) {
            runCatching { mp?.pause() ?: vv?.pause() }
            isPlaying = false
            if (isLeader) {
                val posSec = ((mp?.currentPosition ?: vv?.currentPosition ?: currentPositionMs) / 1000.0).coerceAtLeast(0.0)
                scope.launch {
                    runCatching {
                        AppGraph.api.syncCinema(CinemaSessionManager.spaceKind, CinemaSessionManager.spaceSlug, false, posSec)
                    }
                }
            } else {
                isViewerLive = false
            }
        } else {
            runCatching { mp?.start() ?: vv?.start() }
            isPlaying = true
            if (isLeader) {
                val posSec = ((mp?.currentPosition ?: vv?.currentPosition ?: currentPositionMs) / 1000.0).coerceAtLeast(0.0)
                scope.launch {
                    runCatching {
                        AppGraph.api.syncCinema(CinemaSessionManager.spaceKind, CinemaSessionManager.spaceSlug, true, posSec)
                    }
                }
            }
        }
    }

    // Root container modifier depending on mode
    val outerBoxModifier = when (mode) {
        CinemaPlayerMode.FULLSCREEN -> {
            Modifier
                .fillMaxSize()
                .zIndex(115f)
                .background(Color.Black)
        }
        CinemaPlayerMode.DOCKED_TOP -> {
            Modifier
                .fillMaxWidth()
                .zIndex(105f)
                .statusBarsPadding()
                .padding(top = 8.dp) // Gap from top so it NEVER goes under status bar, clock, or notch!
        }
        CinemaPlayerMode.FLOATING -> {
            Modifier
                .zIndex(105f)
                .offset {
                    IntOffset(
                        CinemaSessionManager.offsetX.roundToInt().coerceIn(0, (screenWidthPx - floatingWidthPx).toInt().coerceAtLeast(0)),
                        CinemaSessionManager.offsetY.roundToInt().coerceIn(60, (screenHeightPx - 300).toInt().coerceAtLeast(60)),
                    )
                }
                .width(floatingWidthDp)
        }
    }

    val cardShape = when (mode) {
        CinemaPlayerMode.FULLSCREEN -> RoundedCornerShape(0.dp)
        CinemaPlayerMode.DOCKED_TOP -> RoundedCornerShape(0.dp)
        CinemaPlayerMode.FLOATING -> RoundedCornerShape(14.dp)
    }

    Box(modifier = outerBoxModifier) {
        Surface(
            shape = cardShape,
            color = Color(0xFF141416),
            border = if (mode == CinemaPlayerMode.FLOATING) androidx.compose.foundation.BorderStroke(1.dp, Color(0xFF2E2E34)) else null,
            shadowElevation = if (mode == CinemaPlayerMode.FLOATING) 12.dp else 0.dp,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(Modifier.fillMaxWidth()) {
                // Top Draggable Header (Only in Floating PiP Mode)
                if (mode == CinemaPlayerMode.FLOATING) {
                    CinemaFloatingHeader(
                        title = currentCinema.title,
                        isLeader = isLeader,
                        isViewerLive = isViewerLive,
                        onJumpToLive = { jumpToLive() },
                        onDockTop = { CinemaSessionManager.mode = CinemaPlayerMode.DOCKED_TOP },
                        onCycleSize = { CinemaSessionManager.cycleFloatingSize() },
                        onFullscreen = { CinemaSessionManager.mode = CinemaPlayerMode.FULLSCREEN },
                        onClose = {
                            if (isLeader) showHostCloseDialog = true
                            else CinemaSessionManager.dismissForMe()
                        },
                    )
                }

                // Video Container — in fullscreen portrait it sits on top (16:9) with
                // the live chat below; in landscape it fills the screen with an
                // optional YouTube-style chat sidebar on the end side.
                val videoModifier = when {
                    mode == CinemaPlayerMode.FULLSCREEN && isLandscape ->
                        Modifier.fillMaxSize().background(Color.Black)
                    mode == CinemaPlayerMode.FULLSCREEN ->
                        Modifier.fillMaxWidth().aspectRatio(16f / 9f).background(Color.Black)
                    else ->
                        Modifier.fillMaxWidth().aspectRatio(16f / 9f).background(Color.Black)
                }

                val videoTapModifier = if (mode == CinemaPlayerMode.FLOATING) {
                    // Floating PiP: tap toggles controls, double-tap cycles window size.
                    Modifier.pointerInput(Unit) {
                        detectTapGestures(
                            onTap = { showControls = !showControls },
                            onDoubleTap = { CinemaSessionManager.cycleFloatingSize() },
                        )
                    }
                } else {
                    Modifier.clickable { showControls = !showControls }
                }

                Box(
                    modifier = videoModifier.then(videoTapModifier),
                    contentAlignment = Alignment.Center,
                ) {
                    CinemaVideoSurface(
                        isResolving = isResolving,
                        resolvedUrl = resolvedUrl,
                        isBuffering = isBuffering,
                        hasError = hasError,
                        errorDetails = errorDetails,
                        isPlaying = isPlaying,
                        hostLivePositionMs = hostLivePositionMs,
                        onVideoViewReady = { videoViewRef = it },
                        onMediaPlayerReady = { mediaPlayerRef = it },
                        onPlaybackError = { err ->
                            hasError = true
                            errorDetails = err
                        },
                        onBufferingChange = { isBuffering = it },
                        onDurationKnown = { durationMs = it },
                        onPositionRestored = { currentPositionMs = it },
                        onHostLivePositionInit = { hostLivePositionMs = it },
                    )

                    // ── Animated Controls Overlay ────────────────────
                    val controlsAlpha by animateFloatAsState(
                        targetValue = if (showControls && !hasError && !isResolving) 1f else 0f,
                        label = "controlsAlpha",
                    )
                    if (controlsAlpha > 0f) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .graphicsLayer { alpha = controlsAlpha }
                                .background(Color.Black.copy(alpha = 0.5f)),
                        ) {
                            // Top Bar (In Docked Top and Fullscreen)
                            CinemaPlayerTopBar(
                                mode = mode,
                                title = currentCinema.title,
                                isLeader = isLeader,
                                isViewerLive = isViewerLive,
                                hostLivePositionMs = hostLivePositionMs,
                                currentPositionMs = currentPositionMs,
                                isLandscape = isLandscape,
                                landscapeChatOpen = landscapeChatOpen,
                                hasRoomRef = CinemaSessionManager.roomRef.isNotBlank(),
                                onJumpToLive = { jumpToLive() },
                                onBack = { CinemaSessionManager.mode = CinemaPlayerMode.FLOATING },
                                onFloatingMode = { CinemaSessionManager.mode = CinemaPlayerMode.FLOATING },
                                onDockTopMode = {
                                    CinemaSessionManager.mode = if (mode == CinemaPlayerMode.DOCKED_TOP) CinemaPlayerMode.FLOATING else CinemaPlayerMode.DOCKED_TOP
                                },
                                onFullscreenMode = {
                                    CinemaSessionManager.mode = if (mode == CinemaPlayerMode.FULLSCREEN) CinemaPlayerMode.FLOATING else CinemaPlayerMode.FULLSCREEN
                                },
                                onToggleLandscapeChat = { landscapeChatOpen = !landscapeChatOpen },
                                onClose = {
                                    if (isLeader) showHostCloseDialog = true
                                    else CinemaSessionManager.dismissForMe()
                                },
                            )

                            CinemaBottomControls(
                                mode = mode,
                                isPlaying = isPlaying,
                                isLeader = isLeader,
                                isSeeking = isSeeking,
                                currentPositionMs = currentPositionMs,
                                durationMs = durationMs,
                                seekPositionMs = seekPositionMs,
                                onTogglePlay = { togglePlay() },
                                onSeekValueChange = { frac ->
                                    if (durationMs > 0 && isLeader) {
                                        isSeeking = true
                                        seekPositionMs = frac * durationMs
                                    }
                                },
                                onSeekFinished = {
                                    if (durationMs > 0 && isLeader) {
                                        val newMs = seekPositionMs.toInt()
                                        isBuffering = true
                                        runCatching {
                                            mediaPlayerRef?.seekTo(newMs)
                                            videoViewRef?.seekTo(newMs)
                                        }
                                        currentPositionMs = newMs
                                        isSeeking = false
                                        val posSec = (newMs / 1000.0).coerceAtLeast(0.0)
                                        scope.launch {
                                            runCatching {
                                                AppGraph.api.syncCinema(CinemaSessionManager.spaceKind, CinemaSessionManager.spaceSlug, isPlaying, posSec)
                                            }
                                        }
                                    }
                                },
                                onFullscreen = { CinemaSessionManager.mode = CinemaPlayerMode.FULLSCREEN },
                            )
                        }
                    }

                    // Landscape fullscreen: YouTube-style chat sidebar over the end side
                    if (mode == CinemaPlayerMode.FULLSCREEN && isLandscape &&
                        landscapeChatOpen && CinemaSessionManager.roomRef.isNotBlank()
                    ) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterEnd)
                                .fillMaxHeight()
                                .width(300.dp)
                                .background(Color(0xFF0F0F11))
                                .zIndex(3f),
                        ) {
                            CinemaLiveChat(isSidebar = true, onClose = { landscapeChatOpen = false })
                        }
                    }
                }

                // Portrait fullscreen: live chat fills the black area under the video
                if (mode == CinemaPlayerMode.FULLSCREEN && !isLandscape &&
                    CinemaSessionManager.roomRef.isNotBlank()
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .background(Color(0xFF0F0F11)),
                    ) {
                        CinemaLiveChat(isSidebar = false)
                    }
                }
            }
        }
    }
}

