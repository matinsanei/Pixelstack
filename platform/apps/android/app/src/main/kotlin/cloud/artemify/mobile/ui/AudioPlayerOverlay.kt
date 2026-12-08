package cloud.artemify.mobile.ui

import android.content.Context
import android.media.AudioManager
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import coil.compose.AsyncImage
import java.util.Locale
import kotlin.math.exp
import kotlin.math.roundToInt
import kotlinx.coroutines.launch
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.AudioPlayerDockMode

/**
 * Audio / Music player inspired by React Bits Elastic Slider (https://reactbits.dev/components/elastic-slider).
 * Strictly solid dark aesthetic — NO GRADIENTS used anywhere!
 * Features:
 *  1. FLOATING: exact React Bits player layout with square artwork, title & subtitle,
 *     rubber-band elastic seek slider, Lucide SVG transport controls (raised button), volume slider,
 *     and two header keys (dock to top & close).
 *  2. DOCKED_TOP: compact Telegram-style audio bar pinned below status bar with play/pause,
 *     title/subtitle, micro progress line, expand-to-floating key, and close key.
 */
@Composable
fun AudioPlayerGlobalHost() {
    val currentUrl = ChatAudioPlayer.currentUrl ?: return
    if (ChatAudioPlayer.isDismissed) return

    val context = LocalContext.current
    val density = LocalDensity.current
    val config = LocalConfiguration.current

    val screenWidthPx = with(density) { config.screenWidthDp.dp.toPx() }
    val screenHeightPx = with(density) { config.screenHeightDp.dp.toPx() }

    val dockMode = ChatAudioPlayer.dockMode
    val isPlaying = ChatAudioPlayer.isPlaying
    val title = ChatAudioPlayer.title.ifBlank { if (ChatAudioPlayer.isVoice) "Voice Note" else "Cirrus" }
    val performer = ChatAudioPlayer.performer.ifBlank { if (ChatAudioPlayer.isVoice) "Voice Message" else "Open Skies" }

    val curMs = ChatAudioPlayer.currentPositionMs
    val durMs = ChatAudioPlayer.durationMs
    val curSec = curMs / 1000
    val durSec = (durMs / 1000).coerceAtLeast(0)

    // System Media Volume Handler
    val audioManager = remember { context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager }
    val maxVol = remember { (audioManager?.getStreamMaxVolume(AudioManager.STREAM_MUSIC) ?: 15).toFloat() }
    var currentVol by remember {
        mutableFloatStateOf((audioManager?.getStreamVolume(AudioManager.STREAM_MUSIC) ?: 8).toFloat())
    }

    // Solid Luxury Dark Theme Palette (ZERO GRADIENTS)
    val cardBackground = Color(0xFF16151A)
    val cardBorder = Color(0xFF26252C)
    val trackBackground = Color(0xFF383742)
    val trackFill = Color(0xFFFFFFFF)
    val textPrimary = Color(0xFFFFFFFF)
    val textSecondary = Color(0xFF8E8D96)
    val raisedButtonBackground = Color(0xFF2E2C36)
    val raisedButtonBorder = Color(0xFF3D3B48)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .zIndex(98f),
    ) {
        if (dockMode == AudioPlayerDockMode.DOCKED_TOP) {
            // ══════════════════════════════════════════════════════════════════════════════
            // MODE 1: DOCKED TOP (compact minimal bar at top of screen)
            // ══════════════════════════════════════════════════════════════════════════════
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 10.dp, vertical = 4.dp),
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = cardBackground,
                    border = BorderStroke(1.dp, cardBorder),
                    shadowElevation = 12.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth()
                                .padding(horizontal = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            // Play / Pause Button with exact user SVG
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(raisedButtonBackground)
                                    .border(1.dp, raisedButtonBorder, RoundedCornerShape(8.dp))
                                    .clickable {
                                        if (isPlaying) ChatAudioPlayer.pause()
                                        else ChatAudioPlayer.resume()
                                    },
                            ) {
                                if (isPlaying) LucidePauseIcon(sizeDp = 13.dp, color = textPrimary)
                                else LucidePlayIcon(sizeDp = 13.dp, color = textPrimary)
                            }

                            Spacer(Modifier.width(10.dp))

                            // Clickable title & artist (taps expand into the full React Bits player)
                            Row(
                                modifier = Modifier
                                    .weight(1f)
                                    .clickable {
                                        ChatAudioPlayer.dockMode = AudioPlayerDockMode.FLOATING
                                    },
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = title,
                                    style = ArtaTypography.bodyMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    fontSize = 13.sp,
                                )
                                Text(
                                    text = "  —  $performer",
                                    style = ArtaTypography.labelSmall,
                                    color = textSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    fontSize = 11.5.sp,
                                )
                            }

                            Spacer(Modifier.width(8.dp))

                            // Key 1: Pop out / Expand into Floating React Bits Player
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .clickable {
                                        ChatAudioPlayer.dockMode = AudioPlayerDockMode.FLOATING
                                    },
                            ) {
                                Icon(
                                    ArtaIcons.resize,
                                    contentDescription = "Expand Player",
                                    tint = textSecondary,
                                    modifier = Modifier.size(15.dp),
                                )
                            }

                            // Key 2: Close / Dismiss
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .clickable {
                                        ChatAudioPlayer.dismiss()
                                    },
                            ) {
                                Icon(
                                    ArtaIcons.close,
                                    contentDescription = "Close",
                                    tint = textSecondary,
                                    modifier = Modifier.size(15.dp),
                                )
                            }
                        }

                        // Bottom Telegram-style Progress Line
                        val progress = if (durMs > 0) (curMs.toFloat() / durMs).coerceIn(0f, 1f) else 0f
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(2.dp)
                                .background(trackBackground),
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(progress)
                                    .fillMaxHeight()
                                    .background(trackFill),
                            )
                        }
                    }
                }
            }
        } else {
            // ══════════════════════════════════════════════════════════════════════════════
            // MODE 2: FLOATING ELASTIC PLAYER
            // ══════════════════════════════════════════════════════════════════════════════
            val cardWidthDp = (config.screenWidthDp.dp - 24.dp).coerceAtMost(380.dp)
            val cardWidthPx = with(density) { cardWidthDp.toPx() }
            val cardHeightPx = with(density) { 170.dp.toPx() }

            Box(
                modifier = Modifier
                    .offset {
                        IntOffset(
                            ChatAudioPlayer.offsetX.roundToInt(),
                            ChatAudioPlayer.offsetY.roundToInt(),
                        )
                    }
                    .pointerInput(Unit) {
                        detectDragGestures { change, dragAmount ->
                            change.consume()
                            val maxX = (screenWidthPx - cardWidthPx).coerceAtLeast(0f)
                            val maxY = (screenHeightPx - cardHeightPx).coerceAtLeast(0f)
                            ChatAudioPlayer.offsetX = (ChatAudioPlayer.offsetX + dragAmount.x).coerceIn(0f, maxX)
                            ChatAudioPlayer.offsetY = (ChatAudioPlayer.offsetY + dragAmount.y).coerceIn(0f, maxY)
                        }
                    },
            ) {
                Surface(
                    shape = RoundedCornerShape(22.dp),
                    color = cardBackground,
                    border = BorderStroke(1.dp, cardBorder),
                    shadowElevation = 24.dp,
                    modifier = Modifier.width(cardWidthDp),
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        // ── Left: Square Album Artwork (rounded corners ~16dp) ─────────
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(118.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color(0xFF222129)),
                        ) {
                            // Dark sky / cloud photo or album cover matching user screenshot
                            AlbumArtCover(
                                isVoice = ChatAudioPlayer.isVoice,
                                modifier = Modifier.fillMaxSize(),
                            )
                        }

                        Spacer(Modifier.width(14.dp))

                        // ── Right: Meta, Seek Elastic Slider, Transport & Volume ──────
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.Center,
                        ) {
                            // Header Row: Title & Subtitle + Top Action Keys (Dock & Close)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.Top,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = title,
                                        style = ArtaTypography.titleMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        fontSize = 16.sp,
                                    )
                                    Spacer(Modifier.height(1.dp))
                                    Text(
                                        text = performer,
                                        style = ArtaTypography.labelSmall,
                                        color = textSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        fontSize = 12.sp,
                                    )
                                }

                                // Two Keys: Dock to top & Close
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    // Key 1: Switch from floating mode to compact docked top bar
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .size(26.dp)
                                            .clip(CircleShape)
                                            .clickable {
                                                ChatAudioPlayer.dockMode = AudioPlayerDockMode.DOCKED_TOP
                                            },
                                    ) {
                                        Icon(
                                            ArtaIcons.dockTop,
                                            contentDescription = "Dock to Top",
                                            tint = textSecondary,
                                            modifier = Modifier.size(15.dp),
                                        )
                                    }

                                    // Key 2: Close
                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .size(26.dp)
                                            .clip(CircleShape)
                                            .clickable {
                                                ChatAudioPlayer.dismiss()
                                            },
                                    ) {
                                        Icon(
                                            ArtaIcons.close,
                                            contentDescription = "Close",
                                            tint = textSecondary,
                                            modifier = Modifier.size(15.dp),
                                        )
                                    }
                                }
                            }

                            Spacer(Modifier.height(8.dp))

                            // ── Seek Elastic Slider (React Bits Physics) ──────────────
                            val curProgressSec = curSec.toFloat()
                            val totalSec = durSec.toFloat().coerceAtLeast(1f)

                            SolidElasticSlider(
                                value = curProgressSec,
                                minValue = 0f,
                                maxValue = totalSec,
                                thickness = 4.dp,
                                activeThickness = 8.dp,
                                maxStretch = 45f,
                                trackColor = trackBackground,
                                rangeColor = trackFill,
                                thumbColor = Color.White,
                                onValueChange = { newSec ->
                                    ChatAudioPlayer.seekTo((newSec * 1000).roundToInt())
                                },
                            )

                            // ── Times Row: elapsed (3:37) and remaining (-0:00) ───────
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 1.dp, vertical = 2.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = formatClock(curSec),
                                    style = ArtaTypography.labelSmall,
                                    color = textSecondary,
                                    fontSize = 11.sp,
                                )
                                val remainingSec = (durSec - curSec).coerceAtLeast(0)
                                Text(
                                    text = "−" + formatClock(remainingSec),
                                    style = ArtaTypography.labelSmall,
                                    color = textSecondary,
                                    fontSize = 11.sp,
                                )
                            }

                            Spacer(Modifier.height(6.dp))

                            // ── Bottom Row: Transport Controls + Volume Slider ────────
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                // Previous Icon (|◀)
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(28.dp)
                                        .clip(CircleShape)
                                        .clickable { ChatAudioPlayer.seekRelative(-10_000) },
                                ) {
                                    LucideSkipBackIcon(sizeDp = 18.dp, color = textPrimary)
                                }

                                Spacer(Modifier.width(6.dp))

                                // Raised Squircle Play / Pause Button with exact user SVGs!
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(width = 44.dp, height = 40.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(raisedButtonBackground)
                                        .border(1.dp, raisedButtonBorder, RoundedCornerShape(12.dp))
                                        .clickable {
                                            if (isPlaying) ChatAudioPlayer.pause()
                                            else ChatAudioPlayer.resume()
                                        },
                                ) {
                                    if (isPlaying) {
                                        LucidePauseIcon(sizeDp = 18.dp, color = textPrimary)
                                    } else {
                                        LucidePlayIcon(sizeDp = 18.dp, color = textPrimary)
                                    }
                                }

                                Spacer(Modifier.width(6.dp))

                                // Next Icon (▶|)
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(28.dp)
                                        .clip(CircleShape)
                                        .clickable { ChatAudioPlayer.seekRelative(10_000) },
                                ) {
                                    LucideSkipForwardIcon(sizeDp = 18.dp, color = textPrimary)
                                }

                                Spacer(Modifier.weight(1f))

                                // Volume low icon
                                LucideVolumeLowIcon(sizeDp = 15.dp, color = textSecondary)

                                Spacer(Modifier.width(5.dp))

                                // Volume Elastic Slider (width ~62dp)
                                Box(modifier = Modifier.width(64.dp)) {
                                    SolidElasticSlider(
                                        value = currentVol,
                                        minValue = 0f,
                                        maxValue = maxVol,
                                        thickness = 3.5.dp,
                                        activeThickness = 7.dp,
                                        maxStretch = 25f,
                                        trackColor = trackBackground,
                                        rangeColor = textSecondary,
                                        thumbColor = Color.White,
                                        onValueChange = { newVol ->
                                            currentVol = newVol
                                            audioManager?.setStreamVolume(
                                                AudioManager.STREAM_MUSIC,
                                                newVol.roundToInt(),
                                                0,
                                            )
                                        },
                                    )
                                }

                                Spacer(Modifier.width(5.dp))

                                // Volume high icon
                                LucideVolumeHighIcon(sizeDp = 15.dp, color = textSecondary)
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Pure Solid Color ElasticSlider (ZERO GRADIENTS).
 * Implements React Bits physics:
 *   rubber(distance, limit) = 2 * (1 / (1 + exp(-distance / limit)) - 0.5) * limit
 *   and spring wobble snapback upon release.
 */
@Composable
fun SolidElasticSlider(
    value: Float,
    minValue: Float = 0f,
    maxValue: Float = 100f,
    thickness: Dp = 4.dp,
    activeThickness: Dp = 8.dp,
    maxStretch: Float = 45f,
    trackColor: Color = Color(0xFF383742),
    rangeColor: Color = Color(0xFFFFFFFF),
    thumbColor: Color = Color(0xFFFFFFFF),
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
) {
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()

    var isDragging by remember { mutableStateOf(false) }
    val stretchAnim = remember { Animatable(0f) }

    val span = (maxValue - minValue).coerceAtLeast(0.001f)
    val currentClamped = value.coerceIn(minValue, maxValue)
    val fraction = ((currentClamped - minValue) / span).coerceIn(0f, 1f)

    val animatedThickness by animateDpAsState(
        targetValue = if (isDragging) activeThickness else thickness,
        animationSpec = spring(dampingRatio = 0.65f, stiffness = Spring.StiffnessMediumLow),
        label = "thickness",
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(24.dp)
            .pointerInput(span) {
                detectTapGestures { offset ->
                    val w = size.width.toFloat()
                    if (w > 0f) {
                        val tapFraction = (offset.x / w).coerceIn(0f, 1f)
                        onValueChange(minValue + tapFraction * span)
                    }
                }
            }
            .pointerInput(span) {
                detectDragGestures(
                    onDragStart = {
                        isDragging = true
                    },
                    onDragEnd = {
                        isDragging = false
                        scope.launch {
                            stretchAnim.animateTo(
                                targetValue = 0f,
                                animationSpec = spring(
                                    dampingRatio = 0.50f, // Exact React Bits bounce = 0.5
                                    stiffness = Spring.StiffnessLow,
                                ),
                            )
                        }
                    },
                    onDragCancel = {
                        isDragging = false
                        scope.launch {
                            stretchAnim.animateTo(
                                targetValue = 0f,
                                animationSpec = spring(
                                    dampingRatio = 0.50f,
                                    stiffness = Spring.StiffnessLow,
                                ),
                            )
                        }
                    },
                    onDrag = { change, _ ->
                        change.consume()
                        val w = size.width.toFloat()
                        if (w > 0f) {
                            val x = change.position.x
                            val maxStretchPx = with(density) { maxStretch.dp.toPx() }

                            // React Bits rubber-band formula
                            val currentStretch = when {
                                x < 0f -> -rubber(-x, maxStretchPx)
                                x > w -> rubber(x - w, maxStretchPx)
                                else -> 0f
                            }
                            scope.launch {
                                stretchAnim.snapTo(currentStretch)
                            }

                            val newFraction = (x / w).coerceIn(0f, 1f)
                            onValueChange(minValue + newFraction * span)
                        }
                    },
                )
            },
        contentAlignment = Alignment.CenterStart,
    ) {
        val currentStretch = stretchAnim.value
        val thicknessPx = with(density) { animatedThickness.toPx() }
        val radiusPx = thicknessPx / 2f
        val thumbRadiusPx = with(density) { (animatedThickness + 4.dp).toPx() } / 2f

        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val midY = size.height / 2f

            // 1. Inactive Track Rail (Solid Color)
            val trackLeft = if (currentStretch < 0f) currentStretch else 0f
            val trackRight = if (currentStretch > 0f) w + currentStretch else w

            drawRoundRect(
                color = trackColor,
                topLeft = Offset(trackLeft, midY - thicknessPx / 2f),
                size = Size((trackRight - trackLeft).coerceAtLeast(1f), thicknessPx),
                cornerRadius = CornerRadius(radiusPx, radiusPx),
            )

            // 2. Active Range Fill (Solid Color)
            val fillRight = (w * fraction + currentStretch).coerceIn(0f, trackRight)
            if (fillRight > trackLeft) {
                drawRoundRect(
                    color = rangeColor,
                    topLeft = Offset(trackLeft, midY - thicknessPx / 2f),
                    size = Size((fillRight - trackLeft).coerceAtLeast(1f), thicknessPx),
                    cornerRadius = CornerRadius(radiusPx, radiusPx),
                )
            }

            // 3. Thumb Handle (Solid White)
            val thumbCenterX = (w * fraction + currentStretch).coerceIn(trackLeft, trackRight)
            drawCircle(
                color = thumbColor,
                radius = thumbRadiusPx,
                center = Offset(thumbCenterX, midY),
            )
        }
    }
}

/**
 * Rubber resistance function: limit > 0 ? 2 * (1 / (1 + exp(-distance / limit)) - 0.5) * limit : 0
 */
private fun rubber(distance: Float, limit: Float): Float {
    if (limit <= 0f) return 0f
    return 2f * (1f / (1f + exp(-distance / limit)) - 0.5f) * limit
}

private fun formatClock(sec: Int): String {
    val s = sec.coerceAtLeast(0)
    return String.format(Locale.US, "%d:%02d", s / 60, s % 60)
}

/**
 * Album art display matching the user's screenshot (night sky / clouds).
 */
@Composable
private fun AlbumArtCover(
    isVoice: Boolean,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height

        // Deep blue night sky background (Solid color)
        drawRect(Color(0xFF142036))

        // Subtle cloud-like soft atmospheric patches (Solid dark blues with alpha)
        drawCircle(
            color = Color(0xFF1D3557).copy(alpha = 0.7f),
            radius = w * 0.45f,
            center = Offset(w * 0.35f, h * 0.40f),
        )
        drawCircle(
            color = Color(0xFF2B4764).copy(alpha = 0.5f),
            radius = w * 0.40f,
            center = Offset(w * 0.70f, h * 0.30f),
        )
        drawCircle(
            color = Color(0xFF18283F).copy(alpha = 0.8f),
            radius = w * 0.50f,
            center = Offset(w * 0.50f, h * 0.80f),
        )
        // Crescent moon / star touch
        drawCircle(
            color = Color(0xFFE2E8F0).copy(alpha = 0.85f),
            radius = w * 0.08f,
            center = Offset(w * 0.28f, h * 0.32f),
        )
        drawCircle(
            color = Color(0xFF142036),
            radius = w * 0.075f,
            center = Offset(w * 0.30f, h * 0.30f),
        )
    }
}

// ══════════════════════════════════════════════════════════════════════════════════
// LUCIDE SVG ICONS PROVIDED BY USER (Pure Stroke = 2, Fill = None)
// ══════════════════════════════════════════════════════════════════════════════════

/**
 * Exact Lucide Play SVG provided by user:
 * <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>
 */
@Composable
private fun LucidePlayIcon(sizeDp: Dp, color: Color) {
    val vector = remember {
        androidx.compose.ui.graphics.vector.ImageVector.Builder(
            name = "lucidePlay",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(
                "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
            ).toNodes(),
            stroke = androidx.compose.ui.graphics.SolidColor(Color.White),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    Icon(
        imageVector = vector,
        contentDescription = "Play",
        tint = color,
        modifier = Modifier.size(sizeDp),
    )
}

/**
 * Exact Lucide Pause SVG provided by user:
 * <rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/>
 */
@Composable
private fun LucidePauseIcon(sizeDp: Dp, color: Color) {
    val vector = remember {
        androidx.compose.ui.graphics.vector.ImageVector.Builder(
            name = "lucidePause",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(
                "M15 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M6 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"
            ).toNodes(),
            stroke = androidx.compose.ui.graphics.SolidColor(Color.White),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    Icon(
        imageVector = vector,
        contentDescription = "Pause",
        tint = color,
        modifier = Modifier.size(sizeDp),
    )
}

/**
 * Lucide skip-back icon (|◀):
 * <polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>
 */
@Composable
private fun LucideSkipBackIcon(sizeDp: Dp, color: Color) {
    Canvas(Modifier.size(sizeDp)) {
        val s = size.width / 24f
        val strokeW = 1.8f * s
        val stroke = Stroke(width = strokeW, cap = StrokeCap.Round, join = StrokeJoin.Round)

        // Line |
        drawLine(
            color = color,
            start = Offset(5f * s, 5f * s),
            end = Offset(5f * s, 19f * s),
            strokeWidth = strokeW,
            cap = StrokeCap.Round,
        )

        // Triangle ◀
        val triangle = Path().apply {
            moveTo(19f * s, 4f * s)
            lineTo(9f * s, 12f * s)
            lineTo(19f * s, 20f * s)
            close()
        }
        drawPath(triangle, color, style = stroke)
    }
}

/**
 * Lucide skip-forward icon (▶|):
 * <polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>
 */
@Composable
private fun LucideSkipForwardIcon(sizeDp: Dp, color: Color) {
    Canvas(Modifier.size(sizeDp)) {
        val s = size.width / 24f
        val strokeW = 1.8f * s
        val stroke = Stroke(width = strokeW, cap = StrokeCap.Round, join = StrokeJoin.Round)

        // Triangle ▶
        val triangle = Path().apply {
            moveTo(5f * s, 4f * s)
            lineTo(15f * s, 12f * s)
            lineTo(5f * s, 20f * s)
            close()
        }
        drawPath(triangle, color, style = stroke)

        // Line |
        drawLine(
            color = color,
            start = Offset(19f * s, 5f * s),
            end = Offset(19f * s, 19f * s),
            strokeWidth = strokeW,
            cap = StrokeCap.Round,
        )
    }
}

/**
 * Lucide volume-1 (low volume) icon:
 * <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
 */
@Composable
private fun LucideVolumeLowIcon(sizeDp: Dp, color: Color) {
    Canvas(Modifier.size(sizeDp)) {
        val s = size.width / 24f
        val strokeW = 1.75f * s
        val stroke = Stroke(width = strokeW, cap = StrokeCap.Round, join = StrokeJoin.Round)

        val speaker = Path().apply {
            moveTo(11f * s, 5f * s)
            lineTo(6f * s, 9f * s)
            lineTo(2f * s, 9f * s)
            lineTo(2f * s, 15f * s)
            lineTo(6f * s, 15f * s)
            lineTo(11f * s, 19f * s)
            close()
        }
        drawPath(speaker, color, style = stroke)

        // Wave arc
        val wave = Path().apply {
            moveTo(15.54f * s, 8.46f * s)
            cubicTo(17.5f * s, 10.42f * s, 17.5f * s, 13.58f * s, 15.54f * s, 15.53f * s)
        }
        drawPath(wave, color, style = stroke)
    }
}

/**
 * Lucide volume-2 (high volume) icon:
 * <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
 */
@Composable
private fun LucideVolumeHighIcon(sizeDp: Dp, color: Color) {
    Canvas(Modifier.size(sizeDp)) {
        val s = size.width / 24f
        val strokeW = 1.75f * s
        val stroke = Stroke(width = strokeW, cap = StrokeCap.Round, join = StrokeJoin.Round)

        val speaker = Path().apply {
            moveTo(11f * s, 5f * s)
            lineTo(6f * s, 9f * s)
            lineTo(2f * s, 9f * s)
            lineTo(2f * s, 15f * s)
            lineTo(6f * s, 15f * s)
            lineTo(11f * s, 19f * s)
            close()
        }
        drawPath(speaker, color, style = stroke)

        // Inner wave
        val innerWave = Path().apply {
            moveTo(15.54f * s, 8.46f * s)
            cubicTo(17.5f * s, 10.42f * s, 17.5f * s, 13.58f * s, 15.54f * s, 15.53f * s)
        }
        drawPath(innerWave, color, style = stroke)

        // Outer wave
        val outerWave = Path().apply {
            moveTo(19.07f * s, 4.93f * s)
            cubicTo(23f * s, 8.86f * s, 23f * s, 15.14f * s, 19.07f * s, 19.07f * s)
        }
        drawPath(outerWave, color, style = stroke)
    }
}
