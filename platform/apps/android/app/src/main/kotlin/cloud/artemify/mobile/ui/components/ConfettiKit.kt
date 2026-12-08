package cloud.artemify.mobile.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

private val CELEBRATION_CONFETTI_COLORS = listOf(
    Color(0xFFFFD700), // Vibrant Gold
    Color(0xFFFF5252), // Coral Crimson
    Color(0xFF7C4DFF), // Electric Purple / Violet
    Color(0xFF00E676), // Neon Mint / Emerald
    Color(0xFF40C4FF), // Vivid Sky Azure
    Color(0xFFFF6D00), // Amber Sunset
    Color(0xFFFF4081), // Neon Pink
    Color(0xFFFFFFFF), // Pure White Sparkle
)

private enum class ConfettiShape { RECTANGLE, CIRCLE, DIAMOND }

private data class Particle(
    val initialX: Float,
    val initialY: Float,
    val velocityX: Float,
    val velocityY: Float,
    val shape: ConfettiShape,
    val color: Color,
    val size: Float,
    val rotationSpeed: Float,
    val swayFrequency: Float,
    val swayAmplitude: Float,
    val flipSpeed: Float,
)

@Composable
fun ConfettiCelebration(
    modifier: Modifier = Modifier,
    isPlaying: Boolean = true,
    durationMs: Int = 3600,
    particleCount: Int = 75,
    onFinished: () -> Unit = {},
) {
    if (!isPlaying) return

    val progress = remember { Animatable(0f) }

    val particles = remember {
        val random = Random(System.currentTimeMillis())
        List(particleCount) {
            Particle(
                initialX = random.nextFloat(), // normalized 0..1
                initialY = -0.05f - random.nextFloat() * 0.15f,
                velocityX = (random.nextFloat() - 0.5f) * 0.6f,
                velocityY = 0.45f + random.nextFloat() * 0.65f,
                shape = ConfettiShape.values()[random.nextInt(ConfettiShape.values().size)],
                color = CELEBRATION_CONFETTI_COLORS[random.nextInt(CELEBRATION_CONFETTI_COLORS.size)],
                size = 14f + random.nextFloat() * 16f,
                rotationSpeed = 360f * (1f + random.nextFloat() * 3f) * if (random.nextBoolean()) 1 else -1,
                swayFrequency = 3f + random.nextFloat() * 4f,
                swayAmplitude = 30f + random.nextFloat() * 40f,
                flipSpeed = 4f + random.nextFloat() * 6f,
            )
        }
    }

    LaunchedEffect(isPlaying) {
        progress.snapTo(0f)
        progress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = durationMs, easing = LinearEasing),
        )
        onFinished()
    }

    val t = progress.value
    val globalAlpha = if (t > 0.75f) (1f - (t - 0.75f) / 0.25f).coerceIn(0f, 1f) else 1f

    Canvas(modifier = modifier.fillMaxSize()) {
        val canvasWidth = size.width
        val canvasHeight = size.height

        particles.forEach { p ->
            // Physics calculations
            val currentX = (p.initialX * canvasWidth) +
                (p.velocityX * canvasWidth * t) +
                (sin((t * p.swayFrequency * 2 * PI).toFloat()) * p.swayAmplitude)
            val currentY = (p.initialY * canvasHeight) +
                (p.velocityY * canvasHeight * t) +
                (0.5f * 980f * (t * t)) // gravity

            if (currentY in -50f..(canvasHeight + 50f) && currentX in -50f..(canvasWidth + 50f)) {
                val rotationAngle = p.rotationSpeed * t
                val flipScale = cos(t * p.flipSpeed * 2 * PI).toFloat()
                val particleAlpha = globalAlpha.coerceIn(0f, 1f)

                drawParticle(
                    particle = p,
                    center = Offset(currentX, currentY),
                    rotation = rotationAngle,
                    flipY = flipScale,
                    alpha = particleAlpha,
                )
            }
        }
    }
}

private fun DrawScope.drawParticle(
    particle: Particle,
    center: Offset,
    rotation: Float,
    flipY: Float,
    alpha: Float,
) {
    val drawColor = particle.color.copy(alpha = particle.color.alpha * alpha)

    rotate(degrees = rotation, pivot = center) {
        scale(scaleX = 1f, scaleY = flipY, pivot = center) {
            when (particle.shape) {
                ConfettiShape.RECTANGLE -> {
                    val w = particle.size
                    val h = particle.size * 0.55f
                    drawRect(
                        color = drawColor,
                        topLeft = Offset(center.x - w / 2, center.y - h / 2),
                        size = Size(w, h),
                    )
                }
                ConfettiShape.CIRCLE -> {
                    drawCircle(
                        color = drawColor,
                        radius = particle.size * 0.35f,
                        center = center,
                    )
                }
                ConfettiShape.DIAMOND -> {
                    val half = particle.size * 0.45f
                    rotate(degrees = 45f, pivot = center) {
                        drawRect(
                            color = drawColor,
                            topLeft = Offset(center.x - half, center.y - half),
                            size = Size(half * 2, half * 2),
                        )
                    }
                }
            }
        }
    }
}
