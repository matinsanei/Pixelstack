package cloud.artemify.mobile.ui.storefront

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.data.ShopCartManager
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import coil.compose.AsyncImage

@Composable
fun SingleProductScreen(
    product: MarketplaceProduct,
    onBack: () -> Unit,
    onOpenCart: () -> Unit,
    colors: ShopThemeColors,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    var selectedVariant by remember { mutableStateOf("M / Regular") }
    var quantity by remember { mutableIntStateOf(1) }
    var isSaved by remember { mutableStateOf(false) }

    val variants = listOf("S / Slim", "M / Regular", "L / Oversized", "XL / Bespoke")

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.background)
            .statusBarsPadding(),
    ) {
        // ── Top Navigation Bar ──────────────────────────────────────
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                    .clickable { onBack() },
                contentAlignment = Alignment.Center,
            ) {
                Text("‹", fontSize = 24.sp, color = colors.textPrimary, fontWeight = FontWeight.Bold)
            }

            Text(
                text = product.vendorName.ifBlank { "Artifact Detail" },
                style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                color = colors.textPrimary,
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                        .clickable { isSaved = !isSaved },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = if (isSaved) ArtaIcons.bookmarkFill else ArtaIcons.bookmark,
                        contentDescription = "Save",
                        tint = colors.textPrimary,
                        modifier = Modifier.size(16.dp),
                    )
                }

                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                        .clickable { onOpenCart() },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.store,
                        contentDescription = "Bag",
                        tint = colors.textPrimary,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }

        // ── Scrollable Product Content ──────────────────────────────
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
        ) {
            // Main Product Cover Image
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(340.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(20.dp)),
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
                            .padding(12.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(colors.accent)
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                    ) {
                        Text(
                            text = "-$discount% LIMITED EDITION",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = colors.onAccent,
                        )
                    }
                }
            }

            Spacer(Modifier.height(18.dp))

            // Title & Price
            Text(
                text = product.title,
                style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold, fontSize = 20.sp),
                color = colors.textPrimary,
            )

            Spacer(Modifier.height(6.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = product.priceFormatted,
                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold, fontSize = 20.sp),
                    color = colors.textPrimary,
                )
                product.originalPriceFormatted?.let { orig ->
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = orig,
                        style = ArtaTypography.bodyMedium.copy(
                            color = colors.textSecondary,
                            textDecoration = androidx.compose.ui.text.style.TextDecoration.LineThrough,
                        ),
                    )
                }
            }

            Spacer(Modifier.height(18.dp))

            // Variant Selector
            Text(
                text = "SELECT SPECIFICATION / SIZE",
                style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.8.sp),
                color = colors.textSecondary,
            )

            Spacer(Modifier.height(8.dp))

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                variants.forEach { variant ->
                    val isSelected = variant == selectedVariant
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isSelected) colors.textPrimary else colors.surface)
                            .border(1.dp, if (isSelected) colors.textPrimary else colors.border, RoundedCornerShape(10.dp))
                            .clickable { selectedVariant = variant }
                            .padding(horizontal = 14.dp, vertical = 8.dp),
                    ) {
                        Text(
                            text = variant,
                            fontSize = 12.sp,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSelected) colors.background else colors.textPrimary,
                        )
                    }
                }
            }

            Spacer(Modifier.height(18.dp))

            // Quantity Selector
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = "QUANTITY",
                    style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold),
                    color = colors.textSecondary,
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                        .padding(horizontal = 4.dp, vertical = 2.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clickable(enabled = quantity > 1) { quantity -= 1 },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("−", fontSize = 16.sp, color = colors.textPrimary, fontWeight = FontWeight.Bold)
                    }
                    Text(
                        text = "$quantity",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        color = colors.textPrimary,
                        modifier = Modifier.padding(horizontal = 12.dp),
                    )
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clickable { quantity += 1 },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("+", fontSize = 16.sp, color = colors.textPrimary, fontWeight = FontWeight.Bold)
                    }
                }
            }

            Spacer(Modifier.height(20.dp))

            // Authenticity & Provenance Card
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                    .padding(14.dp),
            ) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(Color(0xFF81C784)),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "CRYPTOGRAPHIC PROVENANCE CERTIFIED",
                            style = ArtaTypography.labelSmall.copy(
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                            ),
                            color = colors.textPrimary,
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        text = "Crafted in limited batch with physical tamper-evident NFC tag and immutable on-chain digital certificate of ownership.",
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp, lineHeight = 15.sp),
                        color = colors.textSecondary,
                    )
                }
            }

            Spacer(Modifier.height(18.dp))

            // Story & Specifications
            Text(
                text = "CRAFTSMANSHIP & DETAILS",
                style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold),
                color = colors.textSecondary,
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = "Individually engineered using sustainable premium raw materials. Designed for enduring architectural aesthetics with signature minimalist silhouette.",
                style = ArtaTypography.bodySmall.copy(fontSize = 12.sp, lineHeight = 18.sp),
                color = colors.textSecondary,
            )

            Spacer(Modifier.height(30.dp))
        }

        // ── Sticky Bottom Action Bar ────────────────────────────────
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(colors.surface)
                .border(1.dp, colors.border)
                .navigationBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.surfaceElevated)
                        .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                        .clickable {
                            ShopCartManager.addToCart(product, selectedVariant, quantity)
                            Toast.makeText(context, "Added to bag", Toast.LENGTH_SHORT).show()
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Add to Bag", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = colors.textPrimary)
                }

                Box(
                    modifier = Modifier
                        .weight(1.3f)
                        .height(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.accent)
                        .clickable {
                            ShopCartManager.addToCart(product, selectedVariant, quantity)
                            onOpenCart()
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Instant Checkout", fontWeight = FontWeight.Bold, fontSize = 13.sp, color = colors.onAccent)
                }
            }
        }
    }
}
