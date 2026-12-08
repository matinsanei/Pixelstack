package cloud.artemify.mobile.ui

import android.media.MediaPlayer
import android.net.Uri
import android.widget.VideoView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView

@Composable
fun BoxScope.CinemaVideoSurface(
    isResolving: Boolean,
    resolvedUrl: String?,
    isBuffering: Boolean,
    hasError: Boolean,
    errorDetails: String?,
    isPlaying: Boolean,
    hostLivePositionMs: Int,
    onVideoViewReady: (VideoView) -> Unit,
    onMediaPlayerReady: (MediaPlayer) -> Unit,
    onPlaybackError: (String) -> Unit,
    onBufferingChange: (Boolean) -> Unit,
    onDurationKnown: (Int) -> Unit,
    onPositionRestored: (Int) -> Unit,
    onHostLivePositionInit: (Int) -> Unit,
) {
    if (isResolving) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            CircularProgressIndicator(
                color = Color(0xFFE11D48),
                modifier = Modifier.size(24.dp),
                strokeWidth = 2.dp,
            )
            Text(
                text = "Connecting...",
                style = ArtaTypography.labelSmall,
                color = Color(0xFFA1A1AA),
                fontSize = 10.sp,
            )
        }
    } else if (!resolvedUrl.isNullOrEmpty()) {
        AndroidView(
            factory = { ctx ->
                VideoView(ctx).apply {
                    setOnErrorListener { _, what, extra ->
                        runCatching { stopPlayback() }
                        val whatMsg = when (what) {
                            MediaPlayer.MEDIA_ERROR_SERVER_DIED -> "Media server connection died"
                            else -> "Playback error (code $what)"
                        }
                        val extraMsg = when (extra) {
                            MediaPlayer.MEDIA_ERROR_IO -> "Network error or stream unavailable"
                            MediaPlayer.MEDIA_ERROR_MALFORMED -> "Invalid stream format"
                            MediaPlayer.MEDIA_ERROR_UNSUPPORTED -> "Unsupported codec"
                            MediaPlayer.MEDIA_ERROR_TIMED_OUT -> "Connection timed out"
                            else -> "Code $extra"
                        }
                        onPlaybackError("$whatMsg: $extraMsg")
                        true
                    }
                    setOnPreparedListener { mp ->
                        onMediaPlayerReady(mp)
                        runCatching {
                            mp.isLooping = true
                            mp.setOnInfoListener { _, what, _ ->
                                if (what == MediaPlayer.MEDIA_INFO_BUFFERING_START) {
                                    onBufferingChange(true)
                                } else if (what == MediaPlayer.MEDIA_INFO_BUFFERING_END) {
                                    onBufferingChange(false)
                                }
                                false
                            }
                            mp.setOnSeekCompleteListener {
                                onBufferingChange(false)
                            }
                            val dur = mp.duration
                            if (dur > 0) onDurationKnown(dur)
                            // Resume exactly where the stream left off
                            val resumeMs = CinemaSessionManager.lastPlaybackPositionMs
                            if (resumeMs > 0 && (dur <= 0 || resumeMs < dur - 500)) {
                                mp.seekTo(resumeMs)
                                onPositionRestored(resumeMs)
                            }
                            if (hostLivePositionMs <= 0 && resumeMs > 0) {
                                onHostLivePositionInit(resumeMs)
                            }
                            if (isPlaying) mp.start()
                        }.onFailure { err ->
                            onPlaybackError(err.message ?: "Failed to start")
                        }
                    }
                    val headers = mutableMapOf<String, String>()
                    headers["User-Agent"] = "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
                    if (resolvedUrl.contains("aparat.com", ignoreCase = true)) {
                        headers["Referer"] = "https://www.aparat.com/"
                    }
                    runCatching {
                        setVideoURI(Uri.parse(resolvedUrl), headers)
                    }.onFailure { err ->
                        onPlaybackError(err.message ?: "Invalid URL")
                    }
                    onVideoViewReady(this)
                }
            },
            modifier = Modifier.fillMaxSize(),
        )
    }

    if (isBuffering && !hasError && !isResolving) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.5f)),
            contentAlignment = Alignment.Center,
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                CircularProgressIndicator(
                    color = Color(0xFFE11D48),
                    modifier = Modifier.size(28.dp),
                    strokeWidth = 2.5.dp,
                )
                Text(
                    text = "Syncing stream...",
                    style = ArtaTypography.labelSmall,
                    color = Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }

    if (hasError) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF141416))
                .padding(12.dp),
            contentAlignment = Alignment.Center,
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(
                    text = "Playback Error",
                    color = Color(0xFFEF4444),
                    fontWeight = FontWeight.Bold,
                    fontSize = 11.sp,
                )
                Text(
                    text = errorDetails ?: "Unable to stream video",
                    color = Color(0xFFA1A1AA),
                    fontSize = 9.sp,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                )
            }
        }
    }
}
