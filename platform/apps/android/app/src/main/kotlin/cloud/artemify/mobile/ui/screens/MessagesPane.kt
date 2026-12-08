package cloud.artemify.mobile.ui

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.GestureTrace
import kotlin.math.abs

internal fun Modifier.paneBackDrag(
    enabled: () -> Boolean,
    paneWidth: () -> Int,
    dragX: () -> Float,
    follow: (Float) -> Unit,
    settle: (dx: Float, velocity: Float) -> Unit,
): Modifier = this.pointerInput(Unit) {
    // Web parity: the messages-page listener acts in the capture phase, so the
    // pane arbitrates BEFORE descendants (scroll, clickables, reply drag). The
    // Initial pass is the Compose equivalent of a capture listener: consume the
    // moment a dominant rightward intent appears; children then see consumed
    // events and yield the gesture.
    awaitEachGesture {
        val down = awaitFirstDown(pass = PointerEventPass.Initial)
        GestureArbiter.released()
        if (!enabled()) return@awaitEachGesture
        GestureTrace.log("pane dn")
        val startX = down.position.x
        val startY = down.position.y
        val lockPx = with(density) { 12.dp.toPx() }
        val tracker = VelocityTracker()
        var locked = false
        var logged = 0
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            val change = event.changes.firstOrNull { it.id == down.id } ?: break
            if (!change.pressed) {
                if (locked) {
                    settle(dragX(), tracker.calculateVelocity().x)
                }
                break
            }
            if (locked) {
                change.consume()
                tracker.addPosition(change.uptimeMillis, change.position)
                follow((change.position.x - startX).coerceIn(0f, paneWidth().toFloat()))
            } else {
                if (change.isConsumed) {
                    GestureTrace.log("pane consumed dx=" + (change.position.x - startX))
                    break
                }
                val dx = change.position.x - startX
                val dy = change.position.y - startY
                if (logged < 10) {
                    GestureTrace.log("pane mv dx=" + dx + " dy=" + dy)
                    logged++
                }
                if (dx >= lockPx && dx > abs(dy) && !GestureArbiter.owns()) {
                    locked = true
                    GestureTrace.log("pane lock dx=" + dx)
                    tracker.addPosition(change.uptimeMillis, change.position)
                    change.consume()
                    follow(dx.coerceIn(0f, paneWidth().toFloat()))
                }
            }
        }
    }
}








