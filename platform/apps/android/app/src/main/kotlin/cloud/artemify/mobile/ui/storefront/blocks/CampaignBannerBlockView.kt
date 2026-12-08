package cloud.artemify.mobile.ui.storefront.blocks

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
 * CampaignBannerBlockView — Adapted from web HeroBanner.tsx.
 * Editorial full-width campaign card.
 */
@Composable
fun CampaignBannerBlockView(
    block: CmsBlock,
    onActionClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(180.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(16.dp)),
    ) {
        if (block.mediaUrl.isNotBlank()) {
            AsyncImage(
                model = block.mediaUrl,
                contentDescription = block.title,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop,
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.5f)),
            )
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(16.dp),
            verticalArrangement = androidx.compose.foundation.layout.Arrangement.Bottom,
        ) {
            Text(
                text = block.title,
                style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                color = Color.White,
            )
            if (block.subtitle.isNotBlank()) {
                Spacer(Modifier.height(4.dp))
                Text(
                    text = block.subtitle,
                    style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                    color = Color(0xFFC8C8D2),
                    maxLines = 2,
                )
            }
            Spacer(Modifier.height(10.dp))
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.accent)
                    .clickable { onActionClick(block.targetSlug) }
                    .padding(horizontal = 14.dp, vertical = 6.dp),
            ) {
                Text(
                    text = block.ctaText.ifBlank { "Discover" },
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = colors.onAccent,
                )
            }
        }
    }
}
