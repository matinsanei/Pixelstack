package cloud.artemify.mobile.ui.storefront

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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CartItem
import cloud.artemify.mobile.data.ShopCartManager
import cloud.artemify.mobile.ui.ArtaTypography
import coil.compose.AsyncImage

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShopCartSheet(
    onDismiss: () -> Unit,
    onCheckout: () -> Unit,
    colors: ShopThemeColors,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val cartItems = ShopCartManager.items

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = colors.surface,
        dragHandle = null,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = "SHOPPING BAG (${ShopCartManager.totalCount})",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = colors.textPrimary,
                )

                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(colors.surfaceElevated)
                        .clickable { onDismiss() },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("✕", fontSize = 14.sp, color = colors.textPrimary)
                }
            }

            Spacer(Modifier.height(16.dp))

            if (cartItems.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(180.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Your bag is currently empty", color = colors.textSecondary, fontSize = 13.sp)
                }
            } else {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(280.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    items(cartItems, key = { it.product.id + it.selectedVariant }) { item ->
                        CartItemRow(item = item, colors = colors)
                    }
                }

                Spacer(Modifier.height(16.dp))

                // Subtotal
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text("Subtotal", fontSize = 13.sp, color = colors.textSecondary)
                    Text(
                        text = ShopCartManager.subtotalFormatted,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = colors.textPrimary,
                    )
                }

                Spacer(Modifier.height(16.dp))

                // Checkout CTA
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.accent)
                        .clickable {
                            onCheckout()
                            onDismiss()
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "Proceed to Checkout",
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = colors.onAccent,
                    )
                }
            }
        }
    }
}

@Composable
private fun CartItemRow(item: CartItem, colors: ShopThemeColors) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(12.dp))
            .padding(10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(54.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(colors.background),
        ) {
            AsyncImage(
                model = item.product.imageUrl,
                contentDescription = item.product.title,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop,
            )
        }

        Spacer(Modifier.width(12.dp))

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = item.product.title,
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 12.sp),
                color = colors.textPrimary,
                maxLines = 1,
            )
            Text(
                text = "${item.selectedVariant} • ${item.product.priceFormatted}",
                style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                color = colors.textSecondary,
            )
        }

        Spacer(Modifier.width(8.dp))

        // Quantity Stepper
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .background(colors.surface)
                .padding(horizontal = 6.dp, vertical = 2.dp),
        ) {
            Box(
                modifier = Modifier.clickable {
                    ShopCartManager.updateQuantity(item.product.id, item.selectedVariant, item.quantity - 1)
                },
            ) {
                Text("−", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = colors.textPrimary)
            }
            Text(
                text = "${item.quantity}",
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = colors.textPrimary,
                modifier = Modifier.padding(horizontal = 8.dp),
            )
            Box(
                modifier = Modifier.clickable {
                    ShopCartManager.updateQuantity(item.product.id, item.selectedVariant, item.quantity + 1)
                },
            ) {
                Text("+", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = colors.textPrimary)
            }
        }
    }
}
