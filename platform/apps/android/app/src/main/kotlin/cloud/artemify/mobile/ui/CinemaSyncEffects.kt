package cloud.artemify.mobile.ui

import android.content.Context
import android.media.MediaPlayer
import android.os.Build
import android.widget.Toast
import android.widget.VideoView
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

@Composable
fun CinemaSyncEffects(
    context: Context,
    isLeader: Boolean,
    isPlaying: Boolean,
    isSeeking: Boolean,
    isViewerLive: Boolean,
    mediaPlayerRef: MediaPlayer?,
    videoViewRef: VideoView?,
    currentPositionMs: Int,
    onBufferingChange: (Boolean) -> Unit,
    onPositionChange: (Int) -> Unit,
    onHostLivePositionChange: (Int) -> Unit,
    onPlayStateChange: (Boolean) -> Unit,
) {
    // Immediate seek signal when rejoining or when fresh target timestamp is assigned
    LaunchedEffect(CinemaSessionManager.pendingSeekMs) {
        val target = CinemaSessionManager.pendingSeekMs
        if (target >= 0) {
            val cur = mediaPlayerRef?.currentPosition ?: videoViewRef?.currentPosition ?: currentPositionMs
            if (kotlin.math.abs(cur - target) > 1000) {
                onBufferingChange(true)
                mediaPlayerRef?.seekTo(target)
                videoViewRef?.seekTo(target)
                onPositionChange(target)
            }
            CinemaSessionManager.pendingSeekMs = -1
        }
    }

    // Realtime WebSocket Cinema Sync: Instant zero-latency broadcast for seek, play, pause, stop
    LaunchedEffect(
        CinemaSessionManager.roomRef,
        CinemaSessionManager.spaceKind,
        CinemaSessionManager.spaceSlug,
    ) {
        RtClient.init(context)
        RtClient.want("cinema-sync", true)
        RtClient.frames.collect { frame ->
            if (frame !is RtFrame.Msg) return@collect
            val m = frame.msg
            val kind = CinemaSessionManager.spaceKind.trim().lowercase()
            val slug = CinemaSessionManager.spaceSlug.trim()
            val expectedRoom = if (slug.isBlank()) {
                ""
            } else {
                val prefix = when (kind) {
                    "channels" -> "c:"
                    "groups" -> "g:"
                    "dm", "direct" -> "dm:"
                    else -> ""
                }
                if (prefix.isEmpty()) "" else "$prefix$slug"
            }
            if (expectedRoom.isBlank() || !m.room.trim().equals(expectedRoom, ignoreCase = true)) {
                return@collect
            }
            val rawHost = CinemaSessionManager.state?.startedBy?.trim().orEmpty()
            val resolvedHost = if (rawHost.equals("me", ignoreCase = true)) {
                loadSelfUsername(context)?.trim().orEmpty()
                    .ifBlank { NotificationCenter.selfUsername.trim() }
            } else {
                rawHost.removePrefix("@")
            }
            if (resolvedHost.isBlank() || !m.from.trim().equals(resolvedHost, ignoreCase = true)) {
                return@collect
            }
            val body = m.body
            if (!body.startsWith("[CinemaSync:")) return@collect
            val parts = body.removePrefix("[CinemaSync:").removeSuffix("]").split(":")
            if (parts.size >= 3) {
                val actionType = parts[0] // "play", "pause", "stop"
                val posSecSync = parts[1].toDoubleOrNull() ?: 0.0
                val updatedAtSync = parts[2].toLongOrNull() ?: System.currentTimeMillis()

                withContext(Dispatchers.Main) {
                    if (actionType == "stop") {
                        Toast.makeText(context, "Host ended cinema session", Toast.LENGTH_SHORT).show()
                        CinemaSessionManager.stop()
                        return@withContext
                    }
                    val isPlayingSync = actionType == "play"

                    // High-precision latency compensation:
                    // Add the transit / processing time since the host generated this timestamp
                    val now = System.currentTimeMillis()
                    val elapsedTransitMs = if (isPlayingSync && updatedAtSync > 0) {
                        (now - updatedAtSync).coerceIn(0L, 6000L).toInt()
                    } else 0

                    val targetMs = ((posSecSync * 1000.0).toInt() + elapsedTransitMs).coerceAtLeast(0)
                    onHostLivePositionChange(targetMs)

                    if (!isLeader) {
                        val currentPos = mediaPlayerRef?.currentPosition ?: videoViewRef?.currentPosition ?: currentPositionMs
                        val driftMs = targetMs - currentPos

                        if (isPlayingSync && !isPlaying) {
                            mediaPlayerRef?.seekTo(targetMs)
                            videoViewRef?.seekTo(targetMs)
                            mediaPlayerRef?.start() ?: videoViewRef?.start()
                            onPlayStateChange(true)
                            onPositionChange(targetMs)
                        } else if (!isPlayingSync && isPlaying) {
                            mediaPlayerRef?.pause() ?: videoViewRef?.pause()
                            onPlayStateChange(false)
                            mediaPlayerRef?.seekTo(targetMs)
                            videoViewRef?.seekTo(targetMs)
                            onPositionChange(targetMs)
                        }

                        // Playback synchronization when both are playing
                        if (isPlaying && isPlayingSync && !isSeeking) {
                            if (kotlin.math.abs(driftMs) > 1400) {
                                // Large drift (> 1.4s): snap directly to host timestamp
                                onBufferingChange(true)
                                mediaPlayerRef?.seekTo(targetMs)
                                videoViewRef?.seekTo(targetMs)
                                onPositionChange(targetMs)
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                                    runCatching {
                                        mediaPlayerRef?.let { mp ->
                                            if (mp.playbackParams.speed != 1.0f) {
                                                mp.playbackParams = mp.playbackParams.setSpeed(1.0f)
                                            }
                                        }
                                    }
                                }
                            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                                // Sub-second micro-drift (300ms .. 1400ms):
                                // Smooth tempo modulation without buffering or pitch shift
                                runCatching {
                                    mediaPlayerRef?.let { mp ->
                                        when {
                                            driftMs in 300..1400 -> {
                                                // Viewer is slightly behind: 1.06x speed to catch up smoothly
                                                mp.playbackParams = mp.playbackParams.setSpeed(1.06f)
                                            }
                                            driftMs in -1400..-300 -> {
                                                // Viewer is slightly ahead: 0.94x speed to let host catch up
                                                mp.playbackParams = mp.playbackParams.setSpeed(0.94f)
                                            }
                                            else -> {
                                                // Within ±300ms: in tight sync, normal 1.0x
                                                if (mp.playbackParams.speed != 1.0f) {
                                                    mp.playbackParams = mp.playbackParams.setSpeed(1.0f)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Leader periodic heartbeat: push current position every 4s while playing for tight synchronization
    LaunchedEffect(isLeader, isPlaying) {
        if (isLeader && isPlaying) {
            while (true) {
                delay(4000)
                val pos = mediaPlayerRef?.currentPosition ?: videoViewRef?.currentPosition ?: currentPositionMs
                val posSec = (pos / 1000.0).coerceAtLeast(0.0)
                onHostLivePositionChange(pos)
                runCatching {
                    AppGraph.api.syncCinema(CinemaSessionManager.spaceKind, CinemaSessionManager.spaceSlug, true, posSec)
                }
            }
        }
    }

    // Viewer periodic REST sync check: runs every 10s as a safety net for drift
    LaunchedEffect(isLeader) {
        if (!isLeader) {
            while (true) {
                delay(10000)
                val remote = runCatching {
                    AppGraph.api.getCinema(CinemaSessionManager.spaceKind, CinemaSessionManager.spaceSlug)
                }.getOrNull() ?: continue

                if (!remote.active) {
                    withContext(Dispatchers.Main) {
                        Toast.makeText(context, "Cinema session ended by host", Toast.LENGTH_SHORT).show()
                        CinemaSessionManager.stop()
                    }
                    break
                }
                val remoteLiveMs = (remote.positionSec * 1000.0).toInt()
                onHostLivePositionChange(remoteLiveMs)

                if (!remote.isPlaying && isPlaying) {
                    withContext(Dispatchers.Main) {
                        mediaPlayerRef?.pause() ?: videoViewRef?.pause()
                        onPlayStateChange(false)
                        mediaPlayerRef?.seekTo(remoteLiveMs)
                        videoViewRef?.seekTo(remoteLiveMs)
                        onPositionChange(remoteLiveMs)
                    }
                } else if (remote.isPlaying && !isPlaying && isViewerLive) {
                    withContext(Dispatchers.Main) {
                        mediaPlayerRef?.seekTo(remoteLiveMs)
                        videoViewRef?.seekTo(remoteLiveMs)
                        mediaPlayerRef?.start() ?: videoViewRef?.start()
                        onPlayStateChange(true)
                        onPositionChange(remoteLiveMs)
                    }
                } else if (remote.isPlaying && isPlaying && isViewerLive && !isSeeking) {
                    val currentPos = mediaPlayerRef?.currentPosition ?: videoViewRef?.currentPosition ?: currentPositionMs
                    val driftMs = kotlin.math.abs(currentPos - remoteLiveMs)
                    if (driftMs > 1500) {
                        withContext(Dispatchers.Main) {
                            mediaPlayerRef?.seekTo(remoteLiveMs)
                            videoViewRef?.seekTo(remoteLiveMs)
                            onPositionChange(remoteLiveMs)
                        }
                    }
                }
            }
        }
    }
}
