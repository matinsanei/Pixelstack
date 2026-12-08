package cloud.artemify.mobile.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import cloud.artemify.mobile.data.CinemaState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class CinemaPlayerMode {
    FLOATING,
    DOCKED_TOP,
    FULLSCREEN,
}

object CinemaSessionManager {
    var state by mutableStateOf<CinemaState?>(null)
    var spaceKind by mutableStateOf("groups")
    var spaceSlug by mutableStateOf("")
    /** Chat room key ("g:{slug}" / "c:{slug}") feeding the fullscreen live chat. */
    var roomRef by mutableStateOf("")
    var isLeader by mutableStateOf(false)
    var mode by mutableStateOf(CinemaPlayerMode.FLOATING)
    var isDismissed by mutableStateOf(false)

    // Position of the floating player card
    var offsetX by mutableFloatStateOf(20f)
    var offsetY by mutableFloatStateOf(160f)

    /** Resizable floating PiP width, driven by pinch gestures and size presets. */
    var floatingWidthDp by mutableFloatStateOf(270f)

    /** Last playback position, kept across mode switches so the stream resumes in place. */
    var lastPlaybackPositionMs by mutableIntStateOf(0)

    /** Signal for active players to seek immediately when fresh state arrives */
    var pendingSeekMs by mutableIntStateOf(-1)

    fun start(kind: String, slug: String, newState: CinemaState, leader: Boolean, ref: String = "") {
        spaceKind = kind
        spaceSlug = slug
        roomRef = ref
        state = newState
        isLeader = leader
        isDismissed = false
        val targetMs = (newState.positionSec.coerceAtLeast(0.0) * 1000.0).toInt()
        lastPlaybackPositionMs = targetMs
        pendingSeekMs = targetMs
        if (mode == CinemaPlayerMode.FULLSCREEN) {
            mode = CinemaPlayerMode.FLOATING
        }
    }

    fun dismissForMe() {
        isDismissed = true
        if (mode == CinemaPlayerMode.FULLSCREEN) {
            mode = CinemaPlayerMode.FLOATING
        }
    }

    fun rejoin() {
        isDismissed = false
    }

    fun stop() {
        state = null
        isDismissed = false
        roomRef = ""
        lastPlaybackPositionMs = 0
        pendingSeekMs = -1
        mode = CinemaPlayerMode.FLOATING
    }

    /** Small -> Medium -> Large -> Small cycling for the floating PiP card. */
    fun cycleFloatingSize() {
        floatingWidthDp = when {
            floatingWidthDp < 250f -> 270f
            floatingWidthDp < 330f -> 340f
            else -> 200f
        }
    }
}

/**
 * Resolves redirect chains (Aparat, shortened links, CDNs) up to destination mp4/m3u8.
 */
suspend fun resolveStreamUrlDirect(rawUrl: String): String = withContext(Dispatchers.IO) {
    var url = rawUrl.trim()
    if (!url.startsWith("http://", ignoreCase = true) && !url.startsWith("https://", ignoreCase = true)) {
        return@withContext url
    }
    runCatching {
        val client = okhttp3.OkHttpClient.Builder()
            .followRedirects(true)
            .followSslRedirects(true)
            .connectTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
            .readTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
            .build()
        val referer = if (url.contains("aparat.com", ignoreCase = true)) "https://www.aparat.com/" else url
        val req = okhttp3.Request.Builder()
            .url(url)
            .header("User-Agent", "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")
            .header("Referer", referer)
            .header("Range", "bytes=0-1")
            .get()
            .build()
        client.newCall(req).execute().use { resp ->
            val finalUrl = resp.request.url.toString()
            if (finalUrl.isNotBlank()) url = finalUrl
        }
    }
    url
}

fun formatTimeSeconds(ms: Int): String {
    if (ms <= 0) return "00:00"
    val totalSec = ms / 1000
    val hours = totalSec / 3600
    val minutes = (totalSec % 3600) / 60
    val seconds = totalSec % 60
    return if (hours > 0) {
        String.format("%02d:%02d:%02d", hours, minutes, seconds)
    } else {
        String.format("%02d:%02d", minutes, seconds)
    }
}
