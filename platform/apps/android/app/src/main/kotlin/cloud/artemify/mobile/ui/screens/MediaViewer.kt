package cloud.artemify.mobile.ui

import android.net.Uri
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import coil.request.ImageRequest
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * MediaViewer — full-screen high-performance image viewer overlay.
 * Features:
 * - Fluid pinch-to-zoom (up to 5x) with bounds checking
 * - Double-tap to instantly zoom into details (2.75x) or reset to 1x
 * - Drag-down or drag-up dismiss gesture with dynamic backdrop dimming
 * - Smooth HorizontalPager support for multiple images
 * - Discrete controls overlay (tap to toggle) with close button & page index
 */
@Composable
fun MediaViewer(
    images: List<String>,
    startAt: Int,
    onDismiss: () -> Unit,
) {
    if (images.isEmpty()) return

    val arta = LocalArta.current
    val backdrop = remember { Animatable(0f) }
    var showControls by remember { mutableStateOf(true) }
    var currentScale by remember { mutableFloatStateOf(1f) }
    var currentDragY by remember { mutableFloatStateOf(0f) }

    LaunchedEffect(Unit) {
        backdrop.animateTo(1f, tween(durationMillis = 200))
    }

    val safeStart = startAt.coerceIn(images.indices)
    val pagerState = rememberPagerState(initialPage = safeStart, pageCount = { images.size })

    // If current image is zoomed in, system back button zooms it out first.
    // Otherwise, system back dismisses the full-screen viewer.
    val isZoomed = currentScale > 1.05f

    val dismissWithFade = {
        onDismiss()
    }

    BackHandler {
        if (isZoomed) {
            currentScale = 1f
        } else {
            dismissWithFade()
        }
    }

    // Dynamic background scrim fades as the user pulls down to dismiss
    val dragFraction = (abs(currentDragY) / 500f).coerceIn(0f, 0.75f)
    val scrimAlpha = (1f - dragFraction) * backdrop.value * 0.94f

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = scrimAlpha)),
    ) {
        HorizontalPager(
            state = pagerState,
            userScrollEnabled = !isZoomed,
            modifier = Modifier.fillMaxSize(),
        ) { page ->
            ZoomableMediaPage(
                imageUrl = images[page],
                pageIndex = page,
                onDismiss = onDismiss,
                onScaleChanged = { scale ->
                    if (page == pagerState.currentPage) {
                        currentScale = scale
                    }
                },
                onDragYChanged = { dragY ->
                    if (page == pagerState.currentPage) {
                        currentDragY = dragY
                    }
                },
                onToggleControls = {
                    showControls = !showControls
                },
            )
        }

        // Top bar overlay (Back/Close, Page counter, Done action)
        AnimatedVisibility(
            visible = showControls,
            enter = fadeIn(tween(160)),
            exit = fadeOut(tween(140)),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                // Sleek circular close button
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(Color(0x66000000))
                        .border(1.dp, Color(0x33FFFFFF), CircleShape)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            onClick = onDismiss,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.close,
                        contentDescription = "Close",
                        tint = Color.White,
                        modifier = Modifier.size(18.dp),
                    )
                }

                // Page indicator (e.g. 2 / 5)
                if (images.size > 1) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color(0x66000000))
                            .border(1.dp, Color(0x22FFFFFF), RoundedCornerShape(20.dp))
                            .padding(horizontal = 14.dp, vertical = 6.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "${pagerState.currentPage + 1} / ${images.size}",
                            style = ArtaTypography.labelMedium,
                            color = Color.White,
                            fontSize = 13.sp,
                        )
                    }
                } else {
                    Box(Modifier.size(38.dp))
                }

                // Done button pill
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(20.dp))
                        .background(Color(0xF2FFFFFF))
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            onClick = onDismiss,
                        )
                        .padding(horizontal = 16.dp, vertical = 7.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "Done",
                        style = ArtaTypography.labelMedium,
                        color = Color.Black,
                        fontSize = 13.sp,
                    )
                }
            }
        }
    }
}

/**
 * ZoomableMediaPage handles pinch, double-tap zoom, pan bounds, and pull-to-dismiss.
 */
@Composable
private fun ZoomableMediaPage(
    imageUrl: String,
    pageIndex: Int,
    onDismiss: () -> Unit,
    onScaleChanged: (Float) -> Unit,
    onDragYChanged: (Float) -> Unit,
    onToggleControls: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val scaleAnim = remember { Animatable(1f) }
    val offsetXAnim = remember { Animatable(0f) }
    val offsetYAnim = remember { Animatable(0f) }
    val dragYAnim = remember { Animatable(0f) }
    var viewSize by remember { mutableStateOf(IntSize.Zero) }

    LaunchedEffect(scaleAnim.value) {
        onScaleChanged(scaleAnim.value)
    }

    LaunchedEffect(dragYAnim.value) {
        onDragYChanged(dragYAnim.value)
    }

    // Reset zoom when back pressed if zoomed in
    BackHandler(enabled = scaleAnim.value > 1.05f) {
        scope.launch {
            scaleAnim.animateTo(1f, spring(stiffness = Spring.StiffnessMediumLow))
            offsetXAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow))
            offsetYAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow))
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .onSizeChanged { viewSize = it }
            .pointerInput(pageIndex) {
                detectTapGestures(
                    onDoubleTap = { tapOffset ->
                        scope.launch {
                            if (scaleAnim.value > 1.05f) {
                                // Reset to normal size
                                launch { scaleAnim.animateTo(1f, spring(stiffness = Spring.StiffnessMediumLow)) }
                                launch { offsetXAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow)) }
                                launch { offsetYAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow)) }
                                launch { dragYAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow)) }
                            } else {
                                // Zoom into tapped coordinate at 2.75x
                                val targetScale = 2.75f
                                val cx = viewSize.width / 2f
                                val cy = viewSize.height / 2f
                                val targetOffsetX = (cx - tapOffset.x) * (targetScale - 1f)
                                val targetOffsetY = (cy - tapOffset.y) * (targetScale - 1f)
                                val maxX = ((viewSize.width * (targetScale - 1f)) / 2f).coerceAtLeast(0f)
                                val maxY = ((viewSize.height * (targetScale - 1f)) / 2f).coerceAtLeast(0f)

                                launch { scaleAnim.animateTo(targetScale, spring(stiffness = Spring.StiffnessMediumLow)) }
                                launch { offsetXAnim.animateTo(targetOffsetX.coerceIn(-maxX, maxX), spring(stiffness = Spring.StiffnessMediumLow)) }
                                launch { offsetYAnim.animateTo(targetOffsetY.coerceIn(-maxY, maxY), spring(stiffness = Spring.StiffnessMediumLow)) }
                            }
                        }
                    },
                    onTap = {
                        onToggleControls()
                    },
                )
            }
            .pointerInput(pageIndex) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    var panAccum = Offset.Zero

                    do {
                        val event = awaitPointerEvent()
                        val canceled = event.changes.any { it.isConsumed }
                        if (!canceled) {
                            val zoom = event.calculateZoom()
                            val pan = event.calculatePan()

                            if (zoom != 1f || pan != Offset.Zero) {
                                val currentScale = scaleAnim.value
                                if (currentScale > 1.05f || event.changes.size > 1) {
                                    // Pinch zoom or pan while zoomed in
                                    val newScale = (currentScale * zoom).coerceIn(0.85f, 6f)
                                    val maxX = ((viewSize.width * (newScale - 1f)) / 2f).coerceAtLeast(0f)
                                    val maxY = ((viewSize.height * (newScale - 1f)) / 2f).coerceAtLeast(0f)

                                    scope.launch {
                                        scaleAnim.snapTo(newScale)
                                        offsetXAnim.snapTo((offsetXAnim.value + pan.x).coerceIn(-maxX, maxX))
                                        offsetYAnim.snapTo((offsetYAnim.value + pan.y).coerceIn(-maxY, maxY))
                                    }
                                    event.changes.forEach { it.consume() }
                                } else if (currentScale <= 1.05f && event.changes.size == 1) {
                                    // At 1x: check if user is dragging vertically to pull-to-dismiss
                                    panAccum += pan
                                    if (abs(panAccum.y) > abs(panAccum.x) * 1.2f && abs(panAccum.y) > 10f) {
                                        scope.launch {
                                            dragYAnim.snapTo(dragYAnim.value + pan.y)
                                        }
                                        event.changes.forEach { it.consume() }
                                    }
                                }
                            }
                        }
                    } while (!canceled && event.changes.any { it.pressed })

                    // Touch up: spring back or trigger dismiss
                    val finalScale = scaleAnim.value
                    if (finalScale < 1f) {
                        scope.launch {
                            scaleAnim.animateTo(1f, spring(stiffness = Spring.StiffnessMediumLow))
                            offsetXAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow))
                            offsetYAnim.animateTo(0f, spring(stiffness = Spring.StiffnessMediumLow))
                        }
                    } else if (finalScale > 5f) {
                        scope.launch {
                            scaleAnim.animateTo(5f, spring(stiffness = Spring.StiffnessMediumLow))
                        }
                    }

                    if (abs(dragYAnim.value) > 160f) {
                        scope.launch {
                            val target = if (dragYAnim.value > 0) 1200f else -1200f
                            dragYAnim.animateTo(target, tween(180))
                            onDismiss()
                        }
                    } else if (dragYAnim.value != 0f) {
                        scope.launch {
                            dragYAnim.animateTo(
                                0f,
                                spring(
                                    stiffness = Spring.StiffnessMediumLow,
                                    dampingRatio = Spring.DampingRatioMediumBouncy,
                                ),
                            )
                        }
                    }
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        val isVideo = isVideoAttachment(imageUrl)
        if (isVideo) {
            var isPlaying by remember { mutableStateOf(true) }
            var videoViewRef by remember { mutableStateOf<VideoView?>(null) }
            DisposableEffect(imageUrl) {
                onDispose {
                    videoViewRef?.stopPlayback()
                    videoViewRef = null
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        translationY = dragYAnim.value
                    },
                contentAlignment = Alignment.Center,
            ) {
                AndroidView(
                    factory = { ctx ->
                        VideoView(ctx).apply {
                            setOnErrorListener { _, _, _ ->
                                runCatching { stopPlayback() }
                                true
                            }
                            val headers = mutableMapOf<String, String>()
                            headers["User-Agent"] = "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
                            if (imageUrl.contains("aparat.com")) {
                                headers["Referer"] = "https://www.aparat.com/"
                            }
                            runCatching {
                                setVideoURI(Uri.parse(imageUrl), headers)
                            }
                            setOnPreparedListener { mp ->
                                runCatching {
                                    mp.isLooping = true
                                    start()
                                    isPlaying = true
                                }
                            }
                            videoViewRef = this
                        }
                    },
                    modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f),
                )
                Box(
                    modifier = Modifier
                        .size(68.dp)
                        .clip(CircleShape)
                        .background(Color.Black.copy(alpha = if (isPlaying) 0.05f else 0.65f))
                        .clickable {
                            videoViewRef?.let { vv ->
                                if (vv.isPlaying) {
                                    vv.pause()
                                    isPlaying = false
                                } else {
                                    vv.start()
                                    isPlaying = true
                                }
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    if (!isPlaying) {
                        Icon(
                            imageVector = ArtaIcons.play,
                            contentDescription = "Play",
                            tint = Color.White,
                            modifier = Modifier.size(34.dp),
                        )
                    }
                }
            }
        } else {
            AsyncImage(
                model = ImageRequest.Builder(LocalContext.current)
                    .data(imageUrl)
                    .crossfade(180)
                    .build(),
                contentDescription = "Image $pageIndex",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        scaleX = scaleAnim.value
                        scaleY = scaleAnim.value
                        translationX = offsetXAnim.value
                        translationY = offsetYAnim.value + dragYAnim.value
                    },
            )
        }
    }
}
