package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * NeonGradientDivider — stylish neon gradient line separating the 3x3 post
 * chunks from the shoppable cloud interlude blocks.
 */
@Composable
fun NeonGradientDivider(
    modifier: Modifier = Modifier,
    thickness: Dp = 2.dp,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .height(thickness)
            .clip(RoundedCornerShape(thickness / 2))
            .background(
                Brush.horizontalGradient(
                    colors = listOf(
                        Color.Transparent,
                        Color(0xFFFF2A85).copy(alpha = 0.85f),
                        Color(0xFFE040FB).copy(alpha = 0.90f),
                        Color(0xFF7C4DFF).copy(alpha = 0.95f),
                        Color(0xFF00E5FF).copy(alpha = 0.80f),
                        Color.Transparent,
                    ),
                ),
            ),
    )
}
