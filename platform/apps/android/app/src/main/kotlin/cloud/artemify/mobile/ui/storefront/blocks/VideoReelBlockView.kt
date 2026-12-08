package cloud.artemify.mobile.ui.storefront.blocks

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage

/**
 * VideoReelBlockView — Shoppable / Atelier video showcase card.
 */
@Composable
fun VideoReelBlockView(
    block: CmsBlock,
    onActionClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(200.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(16.dp))
            .clickable { onActionClick(block.targetSlug) },
    ) {
        if (block.mediaUrl.isNotBlank()) {
            AsyncImage(
                model = block.mediaUrl,
                contentDescription = block.title,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop,
            )
            Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(0.4f)))
        }

        // Center Play Circle
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.65f))
                .border(1.dp, Color.White.copy(alpha = 0.3f), CircleShape)
                .align(Alignment.Center),
            contentAlignment = Alignment.Center,
        ) {
            Text("▶", color = Color.White, fontSize = 16.sp)
        }

        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(14.dp),
        ) {
            Text(
                text = block.title,
                style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                color = Color.White,
            )
            if (block.subtitle.isNotBlank()) {
                Text(
                    text = block.subtitle,
                    style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                    color = Color(0xFFB0B0BC),
                )
            }
        }
    }
}

/**
 * BrandStoryBlockView — Studio manifesto and craftsmanship story.
 */
@Composable
fun BrandStoryBlockView(
    block: CmsBlock,
    onActionClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(14.dp))
            .padding(16.dp),
    ) {
        Text(
            text = block.title,
            style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = colors.textPrimary,
        )
        if (block.subtitle.isNotBlank()) {
            Spacer(Modifier.height(6.dp))
            Text(
                text = block.subtitle,
                style = ArtaTypography.bodySmall.copy(fontSize = 12.sp, lineHeight = 17.sp),
                color = colors.textSecondary,
            )
        }
    }
}
