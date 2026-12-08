package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun CinemaHostCloseDialog(
    onDismiss: () -> Unit,
    onEndForEveryone: () -> Unit,
    onCloseForMe: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text("Cinema Session Active", color = Color.White, fontWeight = FontWeight.Bold)
        },
        text = {
            Text(
                "Do you want to end this synchronized stream for everyone in the room, or just close the player on your device?",
                color = Color(0xFFA1A1AA),
                fontSize = 13.sp,
            )
        },
        confirmButton = {
            TextButton(onClick = onEndForEveryone) {
                Text("End for Everyone", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            Row {
                TextButton(onClick = onCloseForMe) {
                    Text("Close for Me", color = Color(0xFFE11D48), fontWeight = FontWeight.SemiBold)
                }
                Spacer(Modifier.width(8.dp))
                TextButton(onClick = onDismiss) {
                    Text("Cancel", color = Color(0xFFA1A1AA))
                }
            }
        },
        containerColor = Color(0xFF1E1E22),
    )
}

@Composable
fun CinemaFloatingHeader(
    title: String,
    isLeader: Boolean,
    isViewerLive: Boolean,
    onJumpToLive: () -> Unit,
    onDockTop: () -> Unit,
    onCycleSize: () -> Unit,
    onFullscreen: () -> Unit,
    onClose: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF1C1C20))
            .pointerInput(Unit) {
                // One finger drags the card; two fingers pinch-resize it.
                detectTransformGestures { _, pan, zoom, _ ->
                    if (zoom != 1f) {
                        CinemaSessionManager.floatingWidthDp =
                            (CinemaSessionManager.floatingWidthDp * zoom).coerceIn(200f, 380f)
                    }
                    CinemaSessionManager.offsetX += pan.x
                    CinemaSessionManager.offsetY += pan.y
                }
            }
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(24.dp)
                .clip(CircleShape)
                .background(Color(0xFFE11D48).copy(alpha = 0.2f)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.clapperboard,
                contentDescription = null,
                tint = Color(0xFFE11D48),
                modifier = Modifier.size(13.dp),
            )
        }
        Spacer(Modifier.width(6.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = title.ifBlank { "Watch Together" },
                style = ArtaTypography.titleSmall,
                color = Color.White,
                fontSize = 12.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (isLeader) {
                    Text(
                        text = "HOST LIVE",
                        style = ArtaTypography.labelSmall,
                        color = Color(0xFFE11D48),
                        fontSize = 8.sp,
                        fontWeight = FontWeight.Bold,
                    )
                } else if (isViewerLive) {
                    Text(
                        text = "LIVE",
                        style = ArtaTypography.labelSmall,
                        color = Color(0xFFE11D48),
                        fontSize = 8.sp,
                        fontWeight = FontWeight.Bold,
                    )
                } else {
                    Text(
                        text = "SYNC LIVE",
                        style = ArtaTypography.labelSmall,
                        color = Color(0xFFF59E0B),
                        fontSize = 8.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable { onJumpToLive() },
                    )
                }
                Spacer(Modifier.width(4.dp))
                Text(
                    text = "• Drag to move",
                    style = ArtaTypography.labelSmall,
                    color = Color(0xFFA1A1AA),
                    fontSize = 8.sp,
                )
            }
        }

        // Dock to Top button
        Box(
            modifier = Modifier
                .size(26.dp)
                .clip(CircleShape)
                .clickable { onDockTop() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.dockTop,
                contentDescription = "Dock to Top",
                tint = Color(0xFFA1A1AA),
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.width(4.dp))

        // Resize presets: single tap cycles Small -> Medium -> Large
        Box(
            modifier = Modifier
                .size(26.dp)
                .clip(CircleShape)
                .clickable { onCycleSize() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.resize,
                contentDescription = "Resize window",
                tint = Color(0xFFA1A1AA),
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.width(4.dp))

        // Fullscreen button
        Box(
            modifier = Modifier
                .size(26.dp)
                .clip(CircleShape)
                .clickable { onFullscreen() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.fullscreen,
                contentDescription = "Fullscreen",
                tint = Color(0xFFA1A1AA),
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.width(4.dp))

        // Close button
        Box(
            modifier = Modifier
                .size(26.dp)
                .clip(CircleShape)
                .clickable { onClose() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.close,
                contentDescription = "Close",
                tint = Color(0xFFEF4444),
                modifier = Modifier.size(14.dp),
            )
        }
    }
}

@Composable
fun BoxScope.CinemaPlayerTopBar(
    mode: CinemaPlayerMode,
    title: String,
    isLeader: Boolean,
    isViewerLive: Boolean,
    hostLivePositionMs: Int,
    currentPositionMs: Int,
    isLandscape: Boolean,
    landscapeChatOpen: Boolean,
    hasRoomRef: Boolean,
    onJumpToLive: () -> Unit,
    onBack: () -> Unit,
    onFloatingMode: () -> Unit,
    onDockTopMode: () -> Unit,
    onFullscreenMode: () -> Unit,
    onToggleLandscapeChat: () -> Unit,
    onClose: () -> Unit,
) {
    if (mode == CinemaPlayerMode.FLOATING) return

    Row(
        modifier = Modifier
            .align(Alignment.TopCenter)
            .fillMaxWidth()
            .background(
                Brush.verticalGradient(
                    listOf(Color.Black.copy(alpha = 0.8f), Color.Transparent)
                )
            )
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (mode == CinemaPlayerMode.FULLSCREEN) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.4f))
                    .clickable { onBack() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.chevronRight,
                    contentDescription = "Back",
                    tint = Color.White,
                    modifier = Modifier.rotate(180f).size(18.dp),
                )
            }
            Spacer(Modifier.width(6.dp))
        }
        if (isLeader) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(3.dp))
                    .background(Color(0xFFE11D48))
                    .padding(horizontal = 5.dp, vertical = 2.dp),
            ) {
                Text("HOST LIVE", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        } else if (isViewerLive) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(3.dp))
                    .background(Color(0xFFE11D48))
                    .padding(horizontal = 5.dp, vertical = 2.dp),
            ) {
                Text("LIVE", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        } else {
            val delaySec = ((hostLivePositionMs - currentPositionMs) / 1000).coerceAtLeast(0)
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = Color(0xFFE11D48),
                modifier = Modifier.clickable { onJumpToLive() },
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    Box(modifier = Modifier.size(5.dp).clip(CircleShape).background(Color.White))
                    Text(
                        text = if (delaySec > 0) "SYNC LIVE (-${delaySec}s)" else "SYNC LIVE",
                        color = Color.White,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }
        Spacer(Modifier.width(6.dp))
        Text(
            text = title.ifBlank { "Cinema Mode" },
            style = ArtaTypography.titleSmall,
            color = Color.White,
            fontSize = 11.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )

        // Floating PiP Mode Button
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(if (mode == CinemaPlayerMode.FLOATING) Color(0xFFE11D48).copy(alpha = 0.4f) else Color.Black.copy(alpha = 0.4f))
                .clickable { onFloatingMode() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.clapperboard,
                contentDescription = "Floating Window",
                tint = Color.White,
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.width(4.dp))

        // Dock to Top Button
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(if (mode == CinemaPlayerMode.DOCKED_TOP) Color(0xFFE11D48).copy(alpha = 0.4f) else Color.Black.copy(alpha = 0.4f))
                .clickable { onDockTopMode() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.dockTop,
                contentDescription = "Dock to Top",
                tint = if (mode == CinemaPlayerMode.DOCKED_TOP) Color(0xFFE11D48) else Color.White,
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.width(4.dp))

        // Fullscreen Button
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.4f))
                .clickable { onFullscreenMode() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = if (mode == CinemaPlayerMode.FULLSCREEN) ArtaIcons.fullscreenExit else ArtaIcons.fullscreen,
                contentDescription = "Fullscreen",
                tint = Color.White,
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.width(4.dp))

        // Chat toggle: landscape fullscreen only (YouTube style)
        if (mode == CinemaPlayerMode.FULLSCREEN && isLandscape && hasRoomRef) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(
                        if (landscapeChatOpen) Color(0xFFE11D48).copy(alpha = 0.4f)
                        else Color.Black.copy(alpha = 0.4f)
                    )
                    .clickable { onToggleLandscapeChat() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.comment,
                    contentDescription = if (landscapeChatOpen) "Hide chat" else "Show chat",
                    tint = Color.White,
                    modifier = Modifier.size(14.dp),
                )
            }
            Spacer(Modifier.width(4.dp))
        }

        // Close Button
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.4f))
                .clickable { onClose() },
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.close,
                contentDescription = "Close",
                tint = Color(0xFFEF4444),
                modifier = Modifier.size(14.dp),
            )
        }
    }
}

@Composable
fun BoxScope.CinemaBottomControls(
    mode: CinemaPlayerMode,
    isPlaying: Boolean,
    isLeader: Boolean,
    isSeeking: Boolean,
    currentPositionMs: Int,
    durationMs: Int,
    seekPositionMs: Float,
    onTogglePlay: () -> Unit,
    onSeekValueChange: (Float) -> Unit,
    onSeekFinished: () -> Unit,
    onFullscreen: () -> Unit,
) {
    // Center Prominent Play / Pause Button
    Box(
        modifier = Modifier
            .align(Alignment.Center)
            .size(if (mode == CinemaPlayerMode.FLOATING) 40.dp else 52.dp)
            .clip(CircleShape)
            .background(Color.Black.copy(alpha = 0.7f))
            .border(1.dp, Color.White.copy(alpha = 0.4f), CircleShape)
            .clickable { onTogglePlay() },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = if (isPlaying) ArtaIcons.pause else ArtaIcons.play,
            contentDescription = if (isPlaying) "Pause" else "Play",
            tint = Color.White,
            modifier = Modifier.size(if (mode == CinemaPlayerMode.FLOATING) 18.dp else 24.dp),
        )
    }

    // Bottom Controls Bar with Time & Working Scrub Slider
    Row(
        modifier = Modifier
            .align(Alignment.BottomCenter)
            .fillMaxWidth()
            .background(
                Brush.verticalGradient(
                    listOf(Color.Transparent, Color.Black.copy(alpha = 0.85f))
                )
            )
            .navigationBarsPadding()
            .padding(horizontal = 8.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = formatTimeSeconds(if (isSeeking) seekPositionMs.toInt() else currentPositionMs) + " / " + formatTimeSeconds(durationMs),
                style = ArtaTypography.labelSmall,
                color = Color.White,
                fontSize = if (mode == CinemaPlayerMode.FLOATING) 9.sp else 11.sp,
            )
            Spacer(Modifier.width(4.dp))
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(3.dp))
                    .background(Color(0xFFE11D48))
                    .padding(horizontal = 4.dp, vertical = 1.dp),
            ) {
                Text(
                    text = if (isLeader) "HOST" else "LIVE",
                    color = Color.White,
                    fontSize = 8.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
        Slider(
            value = if (durationMs > 0) {
                if (isSeeking) (seekPositionMs / durationMs).coerceIn(0f, 1f)
                else (currentPositionMs.toFloat() / durationMs).coerceIn(0f, 1f)
            } else 0f,
            onValueChange = onSeekValueChange,
            onValueChangeFinished = onSeekFinished,
            enabled = isLeader && durationMs > 0,
            colors = SliderDefaults.colors(
                thumbColor = if (isLeader) Color(0xFFE11D48) else Color.Transparent,
                activeTrackColor = Color(0xFFE11D48),
                inactiveTrackColor = Color.White.copy(alpha = 0.3f),
                disabledThumbColor = Color.Transparent,
                disabledActiveTrackColor = Color(0xFFE11D48),
                disabledInactiveTrackColor = Color.White.copy(alpha = 0.25f),
            ),
            modifier = Modifier.weight(1f).padding(horizontal = 6.dp),
        )
        if (mode == CinemaPlayerMode.FLOATING) {
            Box(
                modifier = Modifier
                    .size(24.dp)
                    .clip(CircleShape)
                    .clickable { onFullscreen() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.fullscreen,
                    contentDescription = "Fullscreen",
                    tint = Color.White,
                    modifier = Modifier.size(13.dp),
                )
            }
        }
    }
}
