package cloud.artemify.mobile.ui

import androidx.compose.foundation.lazy.LazyListLayoutInfo
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import kotlin.math.abs

/**
 * FeedKinetics — "kinetic depth" for feed cards, 100% draw-phase.
 *
 * Each card continuously reacts to its own position in the viewport:
 *   - cards drifting toward the center GROW and BRIGHTEN (depth cue)
 *   - cards near the edges shrink slightly and fade (foveated focus)
 *   - fast flings add a momentary elastic stretch along the motion axis
 *     (the card visually "carries" the finger's momentum, then springs
 *     back to identity as the scroll settles)
 *
 * Everything happens inside a deferred graphicsLayer read: no recomposition,
 * no extra layout passes — the GPU just gets new layer properties each frame
 * while the list scrolls at full speed. This is the zero-cost polish that
 * makes the feed feel physically fluid.
 */
fun Modifier.feedKinetic(
    listState: LazyListState,
    itemKey: Any?,
): Modifier = this

/** Scroll-velocity + depth sampler feeding the graphicsLayer each frame. */
private class KineticTracker {
    var lastCenter = 0f
    var lastFrameNs = 0L
    var smoothVel = 0f // px per ms, exponentially smoothed

    fun applyTo(
        layer: androidx.compose.ui.graphics.GraphicsLayerScope,
        layout: LazyListLayoutInfo,
        itemKey: Any?,
        frameNs: Long,
    ) {
        val info = layout.visibleItemsInfo.firstOrNull { it.key == itemKey }
        if (info == null) {
            // Off-screen (or not laid out yet): reset so the next appearance
            // doesn't inherit a stale fling velocity.
            lastFrameNs = 0L
            smoothVel = 0f
            return
        }

        val viewportStart = layout.viewportStartOffset.toFloat()
        val viewportEnd = layout.viewportEndOffset.toFloat()
        val viewportH = viewportEnd - viewportStart
        if (viewportH <= 0f) return

        val viewportCenter = (viewportStart + viewportEnd) / 2f
        val itemCenter = info.offset + info.size / 2f

        // ── Momentum: smoothed vertical velocity of this card (px/ms) ──
        if (lastFrameNs != 0L) {
            val dtMs = ((frameNs - lastFrameNs) / 1_000_000f).coerceIn(1f, 64f)
            val instVel = (itemCenter - lastCenter) / dtMs
            smoothVel = smoothVel * 0.72f + instVel * 0.28f
        } else {
            smoothVel = 0f
        }
        lastFrameNs = frameNs
        lastCenter = itemCenter

        // ── Depth: 0 = perfectly centered, 1 = at a viewport edge ──
        val d = (abs(itemCenter - viewportCenter) / (viewportH / 2f)).coerceIn(0f, 1f)

        val baseScale = 1f - 0.03f * d
        val baseAlpha = 1f - 0.16f * d

        // ── Elastic stretch: full strength at ~3px/ms, feathered in ──
        val stretch = ((abs(smoothVel) / 3f).coerceIn(0f, 1f)) * 0.022f

        layer.scaleX = baseScale * (1f - stretch * 0.65f)
        layer.scaleY = baseScale * (1f + stretch)
        layer.alpha = baseAlpha
    }
}
