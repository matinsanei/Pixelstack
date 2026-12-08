package cloud.artemify.mobile.ui

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.cos
import kotlin.math.sin

/**
 * NeonCloudBackground — dynamic, drifting neon nebula/cloud canvas inspired
 * by the magenta/pink and deep violet celestial cloudscape.
 *
 * Uses procedural animated radial gradient billows with soft blur and a frosted
 * glass scrim to achieve zero APK size overhead while maintaining silky 60-120fps.
 */
@Composable
fun NeonCloudBackground(
    modifier: Modifier = Modifier,
    blurRadius: Dp = 28.dp,
    scrimAlpha: Float = 0.25f,
    content: @Composable BoxScope.() -> Unit = {},
) {
    val transition = rememberInfiniteTransition(label = "NeonCloudDrift")

    val phase1 by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 20000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "phase1",
    )

    val phase2 by transition.animateFloat(
        initialValue = 360f,
        targetValue = 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 28000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "phase2",
    )

    val pulse by transition.animateFloat(
        initialValue = 0.88f,
        targetValue = 1.15f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 8500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse",
    )

    val glowAlpha by transition.animateFloat(
        initialValue = 0.70f,
        targetValue = 0.95f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 6500, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "glowAlpha",
    )

    Box(modifier = modifier) {
        // 1. Animated Cloud Canvas with procedural gradient billows
        Canvas(
            modifier = Modifier
                .fillMaxSize()
                .blur(blurRadius),
        ) {
            val width = size.width
            val height = size.height
            val minDim = size.minDimension

            // Base cosmic midnight indigo sky
            drawRect(color = Color(0xFF0B061A))

            val rad1 = Math.toRadians(phase1.toDouble())
            val rad2 = Math.toRadians(phase2.toDouble())

            // 1. Neon Magenta/Hot Pink Cloud Mass (Primary focal cloud)
            val cx1 = width * 0.35f + (cos(rad1).toFloat() * width * 0.16f)
            val cy1 = height * 0.42f + (sin(rad1).toFloat() * height * 0.14f)
            val r1 = minDim * 0.85f * pulse
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFFFF2A85).copy(alpha = 0.85f * glowAlpha),
                        Color(0xFFE040FB).copy(alpha = 0.55f),
                        Color(0xFF7C4DFF).copy(alpha = 0.20f),
                        Color.Transparent,
                    ),
                    center = Offset(cx1, cy1),
                    radius = r1,
                ),
                radius = r1,
                center = Offset(cx1, cy1),
            )

            // 2. Electric Violet & Deep Purple Cloud Mass (Surrounding wrap)
            val cx2 = width * 0.75f + (sin(rad2).toFloat() * width * 0.18f)
            val cy2 = height * 0.65f + (cos(rad2).toFloat() * height * 0.16f)
            val r2 = minDim * 0.92f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFF7C4DFF).copy(alpha = 0.80f),
                        Color(0xFF651FFF).copy(alpha = 0.50f),
                        Color(0xFF311B92).copy(alpha = 0.35f),
                        Color.Transparent,
                    ),
                    center = Offset(cx2, cy2),
                    radius = r2,
                ),
                radius = r2,
                center = Offset(cx2, cy2),
            )

            // 3. Luminous Cotton-Candy Highlight Puff (Upper cloud ridge)
            val cx3 = width * 0.52f - (cos(rad1 * 1.2).toFloat() * width * 0.12f)
            val cy3 = height * 0.26f + (sin(rad2 * 0.9).toFloat() * height * 0.10f)
            val r3 = minDim * 0.60f * pulse
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFFFF80AB).copy(alpha = 0.75f * glowAlpha),
                        Color(0xFFEA80FC).copy(alpha = 0.40f),
                        Color.Transparent,
                    ),
                    center = Offset(cx3, cy3),
                    radius = r3,
                ),
                radius = r3,
                center = Offset(cx3, cy3),
            )

            // 4. Subtle Electric Cyan Rim Light (Atmospheric edge)
            val cx4 = width * 0.85f + (cos(rad2 * 0.7).toFloat() * width * 0.08f)
            val cy4 = height * 0.20f + (sin(rad1 * 0.8).toFloat() * height * 0.08f)
            val r4 = minDim * 0.45f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFF00E5FF).copy(alpha = 0.35f),
                        Color(0xFF304FFE).copy(alpha = 0.18f),
                        Color.Transparent,
                    ),
                    center = Offset(cx4, cy4),
                    radius = r4,
                ),
                radius = r4,
                center = Offset(cx4, cy4),
            )

            // 5. Deep Shadow Cloud (Creating high-contrast depth like the reference photo)
            val cx5 = width * 0.18f
            val cy5 = height * 0.80f
            val r5 = minDim * 0.70f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0xFF090414).copy(alpha = 0.90f),
                        Color(0xFF1A0A2E).copy(alpha = 0.40f),
                        Color.Transparent,
                    ),
                    center = Offset(cx5, cy5),
                    radius = r5,
                ),
                radius = r5,
                center = Offset(cx5, cy5),
            )
        }

        // 2. Frosted Scrim for content legibility
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = scrimAlpha)),
        )

        // 3. Child content (e.g. 2-column product grid)
        content()
    }
}
