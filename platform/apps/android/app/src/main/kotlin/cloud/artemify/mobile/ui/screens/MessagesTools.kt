package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.RoomEntry
import cloud.artemify.mobile.data.SocialConversation
import cloud.artemify.mobile.ui.GestureTrace
import java.io.File

object GestureTrace {
    @Volatile private var sink: java.io.File? = null

    fun init(context: android.content.Context) {
        sink = java.io.File(
            runCatching { context.getExternalFilesDir(null)?.absolutePath }
                .getOrNull() ?: context.filesDir.absolutePath,
            "gesture.log",
        ).apply { if (length() > 200_000) writeText("") }
    }

    fun log(line: String) {
        runCatching { sink?.appendText("" + System.currentTimeMillis() + " " + line + "\n") }
    }
}

/**
 * Single arbiter for the two horizontal recognizers sharing one pointer
 * stream: the bubble reply drag (leftward) and the pane back swipe
 * (rightward). Whoever claims first owns the gesture until the next down
 * event clears it — the pane must never lock mid-gesture after the reply
 * drag has claimed, or the two fight over every frame (the screeching flicker).
 */

object GestureArbiter {
    @Volatile var replyHold: Long = 0

    fun claimed() { replyHold = android.os.SystemClock.uptimeMillis() }

    fun released() { replyHold = 0 }

    fun owns(): Boolean = replyHold != 0L
}

/** Session-level inbox cache — the list paints from it before the first wire round-trip. */

internal object InboxCache {
    var conversations: List<SocialConversation>? = null
    var rooms: List<RoomEntry> = emptyList()
    var muted: Set<String> = emptySet()
    var meName: String? = null
    var voiceMembers: Map<String, List<cloud.artemify.mobile.data.RtFrame.VoiceMemberView>> = emptyMap()
}






