package cloud.artemify.mobile.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex

/**
 * FeedComposeFab — Modern circular floating compose button
 */
@Composable
internal fun FeedComposeFab(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current

    Box(
        modifier = modifier
            .size(52.dp)
            .shadow(
                elevation = 4.dp,
                shape = CircleShape,
                spotColor = arta.accent.copy(alpha = 0.5f),
                ambientColor = Color.Black.copy(alpha = 0.25f),
                clip = false,
            )
            .clip(CircleShape)
            .background(arta.accent)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = ArtaIcons.edit3,
            contentDescription = "New Post",
            tint = Color.White,
            modifier = Modifier.size(22.dp),
        )
    }
}

/**
 * FeedSuccessBanner — Floating animated success pill when a post is published.
 */
@Composable
internal fun FeedSuccessBanner(
    banner: String?,
    contentPadding: PaddingValues,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current

    AnimatedVisibility(
        visible = banner != null,
        enter = slideInVertically(
            initialOffsetY = { -it },
            animationSpec = spring(stiffness = 500f, dampingRatio = 0.75f),
        ) + fadeIn(tween(180)),
        exit = slideOutVertically(
            targetOffsetY = { -it },
            animationSpec = tween(180),
        ) + fadeOut(tween(140)),
        modifier = modifier
            .padding(top = contentPadding.calculateTopPadding() + 10.dp)
            .zIndex(100f),
    ) {
        Surface(
            shape = RoundedCornerShape(24.dp),
            color = if (arta.isDark) Color(0xFF14241B) else Color(0xFFECFDF5),
            border = BorderStroke(1.dp, Color(0xFF10B981).copy(alpha = 0.5f)),
            shadowElevation = 8.dp,
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF10B981)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.check,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(13.dp),
                    )
                }
                Text(
                    banner.orEmpty(),
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp),
                    color = if (arta.isDark) Color(0xFF6EE7B7) else Color(0xFF047857),
                )
            }
        }
    }
}
