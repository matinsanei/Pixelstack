package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

/**
 * SpotlightCard — 1:1 Jetpack Compose implementation of ReactBits SpotlightCard
 * (https://reactbits.dev/components/spotlight-card).
 *
 * Source mechanics matching ReactBits:
 * - Tracks pointer/touch (x, y) coordinates relative to card bounding box.
 * - Renders a pseudo-overlay:
 *   radial-gradient(800px circle at var(--mouse-x) var(--mouse-y), var(--spotlight-color), transparent 40%)
 * - Smooth opacity transition (0 -> 1 on enter/press, 0 on release).
 * - Illuminates both the card face and catches the nearest edges/borders.
 */
@Composable
fun SpotlightCard(
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(20.dp),
    backgroundColor: Color = Color(0xFF121212), // ReactBits default #121212
    spotlightColor: Color = Color(0x5500E5FF),    // Neon cyan specular highlight
    spotlightRadius: Dp = 320.dp,               // Equivalent to ~600-800px radius
    borderWidth: Dp = 1.dp,
    borderColor: Color = Color(0x26FFFFFF),     // rgba(255, 255, 255, 0.1)
    spotlightBorderColor: Color = Color(0xFFE040FB),
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    var cardSize by remember { mutableStateOf(IntSize.Zero) }
    var touchPos by remember { mutableStateOf<Offset?>(null) }
    val spotlightOpacity = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    val density = androidx.compose.ui.platform.LocalDensity.current
    val spotlightRadiusPx = with(density) { spotlightRadius.toPx() }

    val clickableModifier = if (onClick != null) {
        Modifier.clickable { onClick() }
    } else Modifier

    Box(
        modifier = modifier
            .onSizeChanged { cardSize = it }
            .clip(shape)
            .background(backgroundColor)
            .then(clickableModifier)
            // Touch & Drag tracking mirroring ReactBits handleMouseMove + mouseEnter/leave
            .pointerInput(Unit) {
                detectTapGestures(
                    onPress = { offset ->
                        touchPos = offset
                        scope.launch { spotlightOpacity.animateTo(1f, tween(150)) }
                        tryAwaitRelease()
                        scope.launch { spotlightOpacity.animateTo(0f, tween(500)) }
                    },
                    onTap = { onClick?.invoke() }
                )
            }
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragStart = { offset ->
                        touchPos = offset
                        scope.launch { spotlightOpacity.animateTo(1f, tween(150)) }
                    },
                    onDrag = { change, _ ->
                        touchPos = change.position
                    },
                    onDragEnd = {
                        scope.launch { spotlightOpacity.animateTo(0f, tween(500)) }
                    },
                    onDragCancel = {
                        scope.launch { spotlightOpacity.animateTo(0f, tween(500)) }
                    }
                )
            }
            // Draw Spotlight Overlay: radial-gradient at mouse coordinates
            .drawWithContent {
                drawContent()

                val opacity = spotlightOpacity.value
                if (opacity > 0f) {
                    val center = touchPos ?: Offset(size.width / 2f, size.height / 2f)
                    drawRect(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                spotlightColor.copy(alpha = spotlightColor.alpha * opacity),
                                Color.Transparent,
                            ),
                            center = center,
                            radius = spotlightRadiusPx,
                        ),
                    )
                }
            }
            // Dynamic Border: catches light nearest to the pointer position
            .border(
                width = borderWidth,
                brush = run {
                    val opacity = spotlightOpacity.value
                    val center = touchPos ?: Offset(cardSize.width / 2f, cardSize.height / 2f)
                    if (opacity > 0.05f) {
                        Brush.radialGradient(
                            colors = listOf(
                                spotlightBorderColor.copy(alpha = (opacity * 0.9f).coerceIn(0f, 1f)),
                                borderColor,
                            ),
                            center = center,
                            radius = spotlightRadiusPx * 0.9f,
                        )
                    } else {
                        Brush.verticalGradient(listOf(borderColor, borderColor))
                    }
                },
                shape = shape,
            ),
    ) {
        content()
    }
}
