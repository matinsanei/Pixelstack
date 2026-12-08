package cloud.artemify.mobile.ui.storefront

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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography

@Composable
fun ShopSearchScreen(
    onProductClick: (MarketplaceProduct) -> Unit,
    colors: ShopThemeColors,
    modifier: Modifier = Modifier,
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf("All") }

    val filterChips = listOf("All", "Apparel", "Art Editions", "Under $150", "Hardware")

    val allProducts = StorefrontRepository.storeProducts
    val filteredProducts = allProducts.filter { product ->
        val matchesQuery = searchQuery.isBlank() || product.title.contains(searchQuery, ignoreCase = true)
        val matchesFilter = when (selectedFilter) {
            "Under $150" -> {
                val price = product.priceFormatted.replace("$", "").toIntOrNull() ?: 0
                price < 150
            }
            "Apparel" -> product.title.contains("Hoodie", true) || product.title.contains("Vest", true)
            "Art Editions" -> product.title.contains("Sculpture", true) || product.title.contains("Print", true)
            else -> true
        }
        matchesQuery && matchesFilter
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.background)
            .padding(horizontal = 14.dp),
    ) {
        Spacer(Modifier.height(10.dp))

        // ── Search Input Field ──────────────────────────────────────
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(colors.surface)
                .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = ArtaIcons.search,
                contentDescription = null,
                tint = colors.textSecondary,
                modifier = Modifier.size(16.dp),
            )
            androidx.compose.foundation.layout.Spacer(Modifier.size(8.dp))
            BasicTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                singleLine = true,
                textStyle = ArtaTypography.bodyMedium.copy(color = colors.textPrimary, fontSize = 13.sp),
                cursorBrush = SolidColor(colors.textPrimary),
                decorationBox = { inner ->
                    Box(modifier = Modifier.weight(1f)) {
                        if (searchQuery.isEmpty()) {
                            Text(
                                text = "Search shop items...",
                                style = ArtaTypography.bodyMedium.copy(fontSize = 13.sp),
                                color = colors.textSecondary,
                            )
                        }
                        inner()
                    }
                },
                modifier = Modifier.weight(1f),
            )
            if (searchQuery.isNotEmpty()) {
                Text(
                    text = "✕",
                    fontSize = 12.sp,
                    color = colors.textSecondary,
                    modifier = Modifier.clickable { searchQuery = "" }.padding(4.dp),
                )
            }
        }

        Spacer(Modifier.height(12.dp))

        // ── Filter Pills ────────────────────────────────────────────
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            filterChips.forEach { chip ->
                val isSelected = chip == selectedFilter
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (isSelected) colors.textPrimary else colors.surface)
                        .border(1.dp, if (isSelected) colors.textPrimary else colors.border, RoundedCornerShape(16.dp))
                        .clickable { selectedFilter = chip }
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                ) {
                    Text(
                        text = chip,
                        fontSize = 11.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) colors.background else colors.textPrimary,
                    )
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        // ── Results Grid ────────────────────────────────────────────
        if (filteredProducts.isEmpty()) {
            Box(modifier = Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                Text("No items match your query", fontSize = 13.sp, color = colors.textSecondary)
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                modifier = Modifier.weight(1f),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                items(filteredProducts, key = { it.id }) { product ->
                    InstagramProductCard(
                        product = product,
                        onClick = { onProductClick(product) },
                    )
                }
            }
        }
    }
}
