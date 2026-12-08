package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialMessage
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.GestureTrace
import kotlin.math.abs

internal sealed class ThreadRow {
    data class Msg(val message: SocialMessage, val firstOfGroup: Boolean, val lastOfGroup: Boolean = false) : ThreadRow()
    data class DateChip(val iso: String) : ThreadRow()
    data object UnreadDivider : ThreadRow()
}

internal fun buildDisplay(
    acked: List<SocialMessage>,
    pending: List<SocialMessage>,
    unreadIds: List<String>,
    selfUsername: String? = null,
): List<ThreadRow> {
    val rows = mutableListOf<ThreadRow>()
    var lastDay = ""
    var lastSender = ""
    var lastIso = ""
    var boundaryEmitted = false
    val boundarySet = unreadIds.toSet()
    // Drop optimistic doubles the moment the server echo carries the same client id.
    val pending = pending.filter { p ->
        acked.none { a ->
            (a.clientId != null && (a.clientId == p.id || a.clientId == p.clientId)) ||
            a.id == p.id ||
            (p.clientId != null && a.id == p.clientId)
        }
    }
    val merged = (acked + pending).filter { !it.body.startsWith("[CinemaSync:") }
    merged.forEach { message ->
        val clockSource = message.createdAt.ifEmpty { "now" }
        val day = dayKey(clockSource)
        if (day != lastDay) {
            rows.add(ThreadRow.DateChip(message.createdAt))
            lastDay = day
            lastSender = ""
        }
        if (!boundaryEmitted && boundarySet.contains(message.id)) {
            rows.add(ThreadRow.UnreadDivider)
            boundaryEmitted = true
        }
        val isMine = if (selfUsername != null && !message.senderUsername.isNullOrBlank()) {
            message.senderUsername.equals(selfUsername, ignoreCase = true)
        } else {
            message.senderId == "me"
        }
        val senderKey = if (isMine) "me" else (message.senderUsername?.takeIf { it.isNotEmpty() } ?: "them")
        val firstOfGroup = senderKey != lastSender || !groupedWith(lastIso, message.createdAt)
        rows.add(ThreadRow.Msg(message, firstOfGroup))
        lastSender = senderKey
        lastIso = message.createdAt
    }
    // Small tail corner belongs to the message whose newer neighbour breaks the run.
    for (i in rows.indices) {
        val row = rows[i]
        if (row is ThreadRow.Msg) {
            val newer = rows.getOrNull(i + 1)
            val thisIsMine = if (selfUsername != null && !row.message.senderUsername.isNullOrBlank()) {
                row.message.senderUsername.equals(selfUsername, ignoreCase = true)
            } else {
                row.message.senderId == "me"
            }
            val thisKey = if (thisIsMine) "me" else (row.message.senderUsername?.takeIf { it.isNotEmpty() } ?: "them")
            val newerKey = if (newer is ThreadRow.Msg) {
                val newerIsMine = if (selfUsername != null && !newer.message.senderUsername.isNullOrBlank()) {
                    newer.message.senderUsername.equals(selfUsername, ignoreCase = true)
                } else {
                    newer.message.senderId == "me"
                }
                if (newerIsMine) "me" else (newer.message.senderUsername?.takeIf { it.isNotEmpty() } ?: "them")
            } else null
            val breaks = newer !is ThreadRow.Msg ||
                newerKey != thisKey ||
                !groupedWith(newer.message.createdAt, row.message.createdAt)
            if (breaks) rows[i] = ThreadRow.Msg(row.message, row.firstOfGroup, true)
        }
    }
    return rows
}

/** Decode the bundled doodle tile (pre-rasterised from the web wallpaper SVGs). */

@Composable
internal fun DateChipLabel(iso: String, theme: ChatUiTheme) {
    Box(Modifier.fillMaxWidth().padding(vertical = 6.dp), contentAlignment = Alignment.Center) {
        Text(
            dayOf(iso),
            style = ArtaTypography.labelMedium,
            color = theme.inkSoft,
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .background(theme.panel.copy(alpha = 0.85f))
                .padding(horizontal = 12.dp, vertical = 4.dp),
        )
    }
}

@Composable
internal fun UnreadDividerRow(artaAccent: Color) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
    ) {
        Box(Modifier.weight(1f).height(1.dp).background(artaAccent.copy(alpha = 0.4f)))
        Text(
            "Unread messages",
            style = ArtaTypography.labelMedium,
            color = artaAccent,
            modifier = Modifier.padding(horizontal = 8.dp),
        )
        Box(Modifier.weight(1f).height(1.dp).background(artaAccent.copy(alpha = 0.4f)))
    }
}

/**
 * Message swipe-to-reply, LEFT only: the drag claims the pointer for the
 * reply span and — exactly like the web's delegated recognizer — releases a
 * rightward intent unclaimed so the pane-level back gesture (the messages
 * surface) picks it up instead.
 */
internal fun Modifier.messageReplyDrag(
    readDrag: () -> Float,
    setDrag: (Float) -> Unit,
    maxOffset: Float,
    threshold: Float,
    passed: () -> Boolean,
    onReply: () -> Unit,
): Modifier = this.pointerInput(Unit) {
    awaitEachGesture {
        val down = awaitFirstDown()
        GestureTrace.log("reply dn")
        val startX = down.position.x
        val startY = down.position.y
        val slop = viewConfiguration.touchSlop
        var claimed = false
        var seen = 0
        var peak = 0f
        while (true) {
            val event = awaitPointerEvent()
            val change = event.changes.firstOrNull { it.id == down.id } ?: break
            if (!change.pressed) {
                if (claimed) {
                    // Commit on the furthest-left excursion of the drag, not
                    // the release position: users routinely overshoot, hold,
                    // roll back and release near the origin — the reply still
                    // belongs to them.
                    val commit = passed() || peak <= -threshold
                    GestureTrace.log("reply rel dx=" + readDrag() + " peak=" + peak + " pass=" + commit)
                    GestureArbiter.released()
                    if (commit) onReply()
                    setDrag(0f)
                }
                break
            }
            // Absolute finger position, never accumulated deltas.
            val dx = change.position.x - startX
            val dy = change.position.y - startY
            if (!claimed) {
                if (dx > slop) return@awaitEachGesture
                if (dx < -slop) {
                    if (abs(dy) <= abs(dx)) {
                        claimed = true
                        peak = dx
                        GestureArbiter.claimed()
                        GestureTrace.log("reply claim dx=" + dx + " dy=" + dy + " slop=" + slop)
                    } else {
                        GestureTrace.log("reply no-claim dx=" + dx + " dy=" + dy)
                        return@awaitEachGesture
                    }
                }
            }
            if (claimed) {
                val pre = change.isConsumed
                change.consume()
                if (dx < peak) peak = dx
                setDrag(dx.coerceIn(-maxOffset, 0f))
                seen++
                if (seen <= 3 || seen % 5 == 0) {
                    GestureTrace.log("reply acc n=" + seen + " dx=" + dx + " pos=" + change.position.x + " peak=" + peak + " pre=" + pre)
                }
            } else if (change.isConsumed) {
                GestureTrace.log("reply consumed dx=" + dx)
                break
            }
        }
    }
}

















