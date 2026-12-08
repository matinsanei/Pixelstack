package cloud.artemify.mobile.ui

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.*
import kotlin.random.Random

/**
 * Shimmering micro-dust particle simulation for spoilers.
 */
class SpoilerParticle(
    var x: Float = 0f,
    var y: Float = 0f,
    var vx: Float = 0f,
    var vy: Float = 0f,
    var radiusPx: Float = 1.2f,
    var life: Float = 0f,
    var maxLife: Float = 1.2f,
    var baseAlpha: Float = 0.85f,
) {
    fun reset(w: Float, h: Float, rnd: Random) {
        x = rnd.nextFloat() * w
        y = rnd.nextFloat() * h
        val angle = rnd.nextFloat() * 2f * PI.toFloat()
        val speed = 0.5f + rnd.nextFloat() * 1.2f
        vx = cos(angle) * speed
        vy = sin(angle) * speed
        radiusPx = 0.9f + rnd.nextFloat() * 1.2f
        maxLife = 0.8f + rnd.nextFloat() * 1.4f
        life = rnd.nextFloat() * maxLife
        baseAlpha = 0.35f + rnd.nextFloat() * 0.65f
    }

    fun update(w: Float, h: Float, dt: Float, rnd: Random) {
        life += dt
        if (life >= maxLife) {
            reset(w, h, rnd)
            life = 0f
        }
        x += vx
        y += vy
        if (x < 0) x += w
        if (x > w) x -= w
        if (y < 0) y += h
        if (y > h) y -= h
    }

    val currentAlpha: Float
        get() {
            val progress = (life / maxLife).coerceIn(0f, 1f)
            return sin(progress * PI.toFloat()) * baseAlpha
        }
}

/**
 * Media spoiler container with blur, micro-dust particle veil,
 * and tap-to-reveal behavior.
 */
@Composable
fun SpoilerMediaBox(
    hidden: Boolean,
    onReveal: () -> Unit,
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(12.dp),
    content: @Composable () -> Unit,
) {
    Box(
        modifier = modifier
            .clip(shape)
            .then(
                if (hidden) {
                    Modifier.clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onReveal,
                    )
                } else Modifier
            ),
        contentAlignment = Alignment.Center,
    ) {
        // Base Content: only blur and scale when hidden
        Box(
            modifier = Modifier
                .fillMaxSize()
                .then(
                    if (hidden) {
                        Modifier
                            .scale(1.1f)
                            .blur(22.dp)
                    } else Modifier
                ),
        ) {
            content()
        }

        // ONLY render particles and badge when hidden is TRUE
        if (hidden) {
            val particles = remember {
                val rnd = Random(System.currentTimeMillis())
                List(320) {
                    SpoilerParticle().apply {
                        radiusPx = 0.9f + rnd.nextFloat() * 1.2f
                        maxLife = 0.8f + rnd.nextFloat() * 1.4f
                        life = rnd.nextFloat() * maxLife
                        baseAlpha = 0.4f + rnd.nextFloat() * 0.6f
                    }
                }
            }
            val rnd = remember { Random(42) }
            val infiniteTransition = rememberInfiniteTransition(label = "spoiler")
            val animProgress by infiniteTransition.animateFloat(
                initialValue = 0f,
                targetValue = 3600f,
                animationSpec = infiniteRepeatable(
                    animation = tween(60000, easing = LinearEasing),
                    repeatMode = RepeatMode.Restart,
                ),
                label = "animProgress",
            )
            var lastProgress by remember { mutableFloatStateOf(0f) }

            Canvas(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0x66000000)),
            ) {
                // Reading animProgress forces recomposition on every frame
                val cur = animProgress
                val dt = if (lastProgress > 0f) {
                    ((cur - lastProgress) * 0.05f).coerceIn(0.01f, 0.04f)
                } else {
                    0.016f
                }
                lastProgress = cur

                val w = size.width
                val h = size.height

                if (w > 0 && h > 0) {
                    for (p in particles) {
                        if (p.x == 0f && p.y == 0f) p.reset(w, h, rnd)
                        p.update(w, h, dt, rnd)
                        val a = p.currentAlpha
                        if (a > 0.05f) {
                            drawCircle(
                                color = Color.White.copy(alpha = a),
                                radius = p.radiusPx,
                                center = Offset(p.x, p.y),
                            )
                        }
                    }
                }
            }

            // Central Frosted Badge
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(20.dp))
                    .background(Color(0x99000000))
                    .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(20.dp))
                    .padding(horizontal = 14.dp, vertical = 7.dp),
                contentAlignment = Alignment.Center,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = ArtaIcons.sparklesFill,
                        contentDescription = "Spoiler",
                        tint = Color.White,
                        modifier = Modifier.size(13.dp),
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "Spoiler · Tap to view",
                        style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = Color.White,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
}
