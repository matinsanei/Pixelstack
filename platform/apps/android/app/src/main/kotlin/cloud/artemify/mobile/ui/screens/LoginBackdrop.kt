package cloud.artemify.mobile.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

@Composable
internal fun LoginBackdrop(
    arta: ArtaColors,
    breathe: Float,
    drift: Float,
    seeds: List<Triple<Float, Float, Float>>,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier.fillMaxSize()) {
        val twoPi = (2.0 * kotlin.math.PI).toFloat()
        val sway = kotlin.math.sin(twoPi * drift)
        val strength = if (arta.isDark) 0.20f + 0.05f * breathe else 0.15f + 0.04f * breathe

        // Primary wash — anchored to the header zone only.
        drawRect(
            Brush.radialGradient(
                colors = listOf(arta.accent.copy(alpha = strength), Color.Transparent),
                center = Offset(size.width * (0.5f + 0.05f * sway), size.height * 0.02f),
                radius = size.width * 0.95f,
            ),
        )
        // Counter-glow keeps the composition from reading top-heavy.
        drawRect(
            Brush.radialGradient(
                colors = listOf(
                    arta.accent.copy(alpha = if (arta.isDark) 0.06f else 0.05f),
                    Color.Transparent,
                ),
                center = Offset(size.width * 0.92f, size.height * 0.34f),
                radius = size.width * 0.6f,
            ),
        )
        // Embers — upper third only, so they never twinkle behind a field.
        seeds.forEachIndexed { i, s ->
            val y = s.third * size.height * 0.46f
            val x = s.first * size.width +
                size.width * 0.03f * kotlin.math.sin(twoPi * drift + s.first * 9f)
            val pulse = kotlin.math.abs(
                kotlin.math.sin(twoPi * drift * (1.4f + s.second) + s.first * 11f),
            )
            val col = when {
                i % 5 == 0 -> arta.accentText
                i % 2 == 0 -> arta.accent
                arta.isDark -> Color.White
                else -> Color(0xFF18181B)
            }
            val r = size.width * (0.0009f + 0.0026f * s.second * s.second)
            drawCircle(
                color = col.copy(alpha = (0.045f + 0.17f * pulse) * (0.55f + 0.45f * s.first)),
                radius = r,
                center = Offset(x, y),
            )
            // Soft bloom on the brightest embers only, so the field
            // sparkles instead of reading as dust.
            if (i % 4 == 0) {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(col.copy(alpha = 0.10f * pulse), Color.Transparent),
                        center = Offset(x, y),
                        radius = r * 6f,
                    ),
                    radius = r * 6f,
                    center = Offset(x, y),
                )
            }
        }
    }
}
