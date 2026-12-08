package cloud.artemify.mobile.ui.storefront.blocks

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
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
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage

private data class MockCategory(val name: String, val image: String)

private val MOCK_CATEGORIES = listOf(
    MockCategory("Supercars & Aero Specs", "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=600&q=80"),
    MockCategory("Liquid Workstations & Rigs", "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=600&q=80"),
    MockCategory("Performance Engineering", "https://images.unsplash.com/photo-1621135802920-133df287f89c?w=600&q=80"),
    MockCategory("Studio Battlestations", "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&q=80"),
)

/**
 * CategoryGridBlockView — Adapted from web CategoryGrid.tsx.
 * 2-Column collection tiles.
 */
@Composable
fun CategoryGridBlockView(
    block: CmsBlock,
    onActionClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Column(modifier = modifier.fillMaxWidth()) {
        Text(
            text = block.title,
            style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = colors.textPrimary,
        )
        if (block.subtitle.isNotBlank()) {
            Text(
                text = block.subtitle,
                style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                color = colors.textSecondary,
            )
        }

        Spacer(Modifier.height(12.dp))

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            for (i in MOCK_CATEGORIES.indices step 2) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    val cat1 = MOCK_CATEGORIES[i]
                    val cat2 = MOCK_CATEGORIES.getOrNull(i + 1)

                    CategoryCardItem(cat1, colors = colors, modifier = Modifier.weight(1f), onClick = { onActionClick(cat1.name) })
                    if (cat2 != null) {
                        CategoryCardItem(cat2, colors = colors, modifier = Modifier.weight(1f), onClick = { onActionClick(cat2.name) })
                    } else {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun CategoryCardItem(cat: MockCategory, colors: ShopThemeColors, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .height(100.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(12.dp))
            .clickable { onClick() },
    ) {
        AsyncImage(
            model = cat.image,
            contentDescription = cat.name,
            modifier = Modifier.fillMaxSize(),
            contentScale = ContentScale.Crop,
        )
        Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(0.45f)))
        Text(
            text = cat.name,
            style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.Bold, fontSize = 12.sp),
            color = Color.White,
            modifier = Modifier.align(Alignment.BottomStart).padding(10.dp),
        )
    }
}
