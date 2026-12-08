package cloud.artemify.mobile.ui.storefront.blocks

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.MOCK_INSTAGRAM_PRODUCTS
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage

/**
 * FeaturedProductsBlockView — Adapted from web FeaturedProducts.tsx.
 * Horizontal shelf of product items with prices and direct tap-to-inspect.
 */
@Composable
fun FeaturedProductsBlockView(
    block: CmsBlock,
    onProductClick: (MarketplaceProduct) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Column(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column {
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
            }
        }

        Spacer(Modifier.height(12.dp))

        val liveProducts = StorefrontRepository.storeProducts
        if (liveProducts.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(90.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "No products published yet in catalog.",
                    style = ArtaTypography.bodySmall,
                    color = colors.textSecondary,
                )
            }
        } else {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                liveProducts.forEach { product ->
                Column(
                    modifier = Modifier
                        .width(140.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { onProductClick(product) },
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(0.9f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(colors.surfaceElevated)
                            .border(1.dp, colors.border, RoundedCornerShape(12.dp)),
                    ) {
                        AsyncImage(
                            model = product.imageUrl,
                            contentDescription = product.title,
                            modifier = Modifier.fillMaxSize(),
                            contentScale = ContentScale.Crop,
                        )
                        product.discountPercent?.let { discount ->
                            Box(
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(6.dp)
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(colors.surface)
                                    .border(1.dp, colors.border, RoundedCornerShape(4.dp))
                                    .padding(horizontal = 5.dp, vertical = 2.dp),
                            ) {
                                Text(
                                    text = "-$discount%",
                                    fontSize = 9.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = colors.textPrimary,
                                )
                            }
                        }
                    }

                    Spacer(Modifier.height(6.dp))

                    Text(
                        text = product.priceFormatted,
                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 12.sp),
                        color = colors.textPrimary,
                    )
                    Text(
                        text = product.title,
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                        color = colors.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}
}
