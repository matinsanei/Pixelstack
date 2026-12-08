package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

/**
 * BorderGlowCard — 1:1 Jetpack Compose implementation of ReactBits BorderGlow
 * (https://reactbits.dev/components/border-glow).
 *
 * Source mechanics matching ReactBits:
 * - Outer container with p-[1.5px] border gap.
 * - Glowing mesh layer:
 *   radial-gradient(600px circle at x y, glowColor, secondaryColor 40%, transparent 80%)
 *   driven by touch/pointer coordinates, with an ambient rotating conic beam.
 * - Inner card container with deep dark background and inner corner radius.
 */
@Composable
fun BorderGlowCard(
    modifier: Modifier = Modifier,
    outerShape: Shape = RoundedCornerShape(22.dp),
    innerShape: Shape = RoundedCornerShape(20.5.dp),
    borderThickness: Dp = 1.6.dp,
    glowColor: Color = Color(0xFFFF2A85),      // Neon Magenta
    secondaryColor: Color = Color(0xFF00E5FF), // Cyber Cyan
    accentColor: Color = Color(0xFF7C4DFF),    // Electric Violet
    backgroundColor: Color = Color(0xFF0A0614),// Deep dark surface
    enableRotatingBeam: Boolean = true,
    onClick: (() -> Unit)? = null,
    content: @Composable BoxScope.() -> Unit,
) {
    var touchPos by remember { mutableStateOf<Offset?>(null) }
    val glowOpacity = remember { Animatable(0.40f) } // Ambient baseline glow
    val scope = rememberCoroutineScope()

    // Rotating 360-deg conic laser beam
    val infiniteTransition = rememberInfiniteTransition(label = "BorderSpin")
    val spinAngle by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 5000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "SpinAngle",
    )

    val clickableModifier = if (onClick != null) {
        Modifier.clickable { onClick() }
    } else Modifier

    // Outer container (acts as the glowing border layer)
    Box(
        modifier = modifier
            .clip(outerShape)
            // Pointer tracking matching ReactBits handleMouseMove
            .pointerInput(Unit) {
                detectTapGestures(
                    onPress = { offset ->
                        touchPos = offset
                        scope.launch { glowOpacity.animateTo(1f, tween(150)) }
                        tryAwaitRelease()
                        scope.launch { glowOpacity.animateTo(0.40f, tween(400)) }
                    },
                    onTap = { onClick?.invoke() }
                )
            }
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragStart = { offset ->
                        touchPos = offset
                        scope.launch { glowOpacity.animateTo(1f, tween(150)) }
                    },
                    onDrag = { change, _ ->
                        touchPos = change.position
                    },
                    onDragEnd = {
                        scope.launch { glowOpacity.animateTo(0.40f, tween(400)) }
                    },
                    onDragCancel = {
                        scope.launch { glowOpacity.animateTo(0.40f, tween(400)) }
                    }
                )
            }
            // Draw the glowing border background
            .drawBehind {
                val center = touchPos ?: Offset(size.width / 2f, size.height / 2f)
                val opacity = glowOpacity.value

                // 1. Base ambient sweep beam
                if (enableRotatingBeam) {
                    drawRect(
                        brush = Brush.sweepGradient(
                            colors = listOf(
                                glowColor.copy(alpha = 0.85f * opacity),
                                secondaryColor.copy(alpha = 0.90f * opacity),
                                accentColor.copy(alpha = 0.85f * opacity),
                                glowColor.copy(alpha = 0.85f * opacity),
                            ),
                            center = Offset(size.width / 2f, size.height / 2f),
                        )
                    )
                }

                // 2. Mouse/Touch-following radial gradient glow
                drawRect(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            glowColor.copy(alpha = opacity),
                            secondaryColor.copy(alpha = 0.50f * opacity),
                            Color.Transparent,
                        ),
                        center = center,
                        radius = size.width.coerceAtLeast(size.height) * 0.85f,
                    )
                )
            }
            .padding(borderThickness)
            // Inner content card container
            .clip(innerShape)
            .background(backgroundColor)
            .then(clickableModifier),
    ) {
        content()
    }
}
