package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.MarketplaceProduct

/**
 * MarketplaceSpotlightBlock — renders the Shoppable Interlude Block inside Explore.
 *
 * Built strictly according to ReactBits component specifications:
 * 1. Outer Container: ReactBits BorderGlowCard with pointer/touch tracking & rotating neon laser beam.
 * 2. Background: Dynamic Drifting Neon Cloud canvas with frosted glass scrim.
 * 3. Product Cards: ReactBits SpotlightCard with real-time cursor/touch tracking and radial specular illumination.
 */
@Composable
fun MarketplaceSpotlightBlock(
    products: List<MarketplaceProduct>,
    modifier: Modifier = Modifier,
    title: String = "✦ MARKETPLACE SPOTLIGHT",
    onProductClick: (MarketplaceProduct) -> Unit = {},
    onSeeAllClick: () -> Unit = {},
) {
    val displayedProducts = products.take(2)
    val containerShape = RoundedCornerShape(22.dp)

    // ReactBits BorderGlowCard
    BorderGlowCard(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp, vertical = 6.dp),
        outerShape = containerShape,
        innerShape = RoundedCornerShape(20.5.dp),
        borderThickness = 1.6.dp,
        glowColor = Color(0xFFFF2A85),      // Neon Magenta
        secondaryColor = Color(0xFF00E5FF), // Cyber Cyan
        accentColor = Color(0xFF7C4DFF),    // Electric Violet
        backgroundColor = Color(0xCC090414),
    ) {
        // Dynamic Drifting Neon Cloud & Blurred Fog Background
        NeonCloudBackground(
            modifier = Modifier.matchParentSize(),
            blurRadius = 32.dp,
            scrimAlpha = 0.25f,
        )

        // Content: Header + 2-Column Product Grid
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
        ) {
            // Header Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                // Glowing Badge
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(
                            Brush.horizontalGradient(
                                listOf(
                                    Color(0xFFFF2A85).copy(alpha = 0.25f),
                                    Color(0xFF7C4DFF).copy(alpha = 0.25f),
                                ),
                            ),
                        )
                        .border(
                            1.dp,
                            Brush.horizontalGradient(
                                listOf(
                                    Color(0xFFFF2A85).copy(alpha = 0.60f),
                                    Color(0xFF7C4DFF).copy(alpha = 0.60f),
                                ),
                            ),
                            RoundedCornerShape(50),
                        )
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                ) {
                    Text(
                        text = title,
                        style = ArtaTypography.labelMedium.copy(
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            fontSize = 11.sp,
                        ),
                        color = Color.White,
                    )
                }

                // "See Store" link
                Text(
                    text = "View Storefront ›",
                    style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Medium),
                    color = Color(0xFFF48FB1),
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { onSeeAllClick() }
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                )
            }

            Spacer(Modifier.height(12.dp))

            // 2-Column Product Grid (Each card is a ReactBits SpotlightCard)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                for (product in displayedProducts) {
                    ProductCard(
                        product = product,
                        modifier = Modifier.weight(1f),
                        onClick = { onProductClick(product) },
                    )
                }
            }
        }
    }
}

@Composable
private fun ProductCard(
    product: MarketplaceProduct,
    modifier: Modifier = Modifier,
    onClick: () -> Unit = {},
) {
    val cardShape = RoundedCornerShape(16.dp)

    // ReactBits SpotlightCard: tracks pointer coordinates & casts dynamic radial specular glow
    SpotlightCard(
        modifier = modifier,
        shape = cardShape,
        backgroundColor = Color(0x660F0721),
        spotlightColor = Color(0x5500E5FF),
        spotlightBorderColor = Color(0xFFFF2A85),
        borderWidth = 1.dp,
        borderColor = Color(0x33FFFFFF),
        onClick = onClick,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(8.dp),
        ) {
            // Thumbnail Image with Discount Badge
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF1B112E)),
            ) {
                AsyncImage(
                    model = product.imageUrl,
                    contentDescription = product.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.matchParentSize(),
                )

                // Discount Badge
                product.discountPercent?.let { discount ->
                    Box(
                        modifier = Modifier
                            .padding(6.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(Color(0xFFFF2A85))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                            .align(Alignment.TopStart),
                    ) {
                        Text(
                            text = "$discount%",
                            color = Color.White,
                            style = ArtaTypography.labelSmall.copy(
                                fontWeight = FontWeight.Bold,
                                fontSize = 10.sp,
                            ),
                        )
                    }
                }
            }

            Spacer(Modifier.height(8.dp))

            // Vendor handle & verified dot
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "@${product.vendorHandle}",
                    style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                    color = Color(0xFFCE93D8),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (product.isVerifiedVendor) {
                    Spacer(Modifier.width(4.dp))
                    Box(
                        modifier = Modifier
                            .size(6.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF00E5FF)),
                    )
                }
            }

            Spacer(Modifier.height(2.dp))

            // Product Title
            Text(
                text = product.title,
                style = ArtaTypography.bodySmall.copy(
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 12.sp,
                ),
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            Spacer(Modifier.height(4.dp))

            // Price & Quick Buy Pill
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = product.priceFormatted,
                        style = ArtaTypography.bodySmall.copy(
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                        ),
                        color = Color(0xFFFF80AB),
                    )
                    product.originalPriceFormatted?.let { orig ->
                        Text(
                            text = orig,
                            style = ArtaTypography.labelSmall.copy(
                                textDecoration = TextDecoration.LineThrough,
                                fontSize = 9.sp,
                            ),
                            color = Color(0xFF9E9E9E),
                        )
                    }
                }

                // Quick Buy Glass Pill
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0x33FF2A85))
                        .border(1.dp, Color(0x66FF2A85), RoundedCornerShape(8.dp))
                        .padding(horizontal = 7.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = "Buy",
                        style = ArtaTypography.labelSmall.copy(
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.sp,
                        ),
                        color = Color.White,
                    )
                }
            }
        }
    }
}
