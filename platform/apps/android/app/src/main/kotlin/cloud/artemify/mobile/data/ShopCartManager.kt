package cloud.artemify.mobile.data

import java.util.Locale
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

data class CartItem(
    val product: MarketplaceProduct,
    val selectedVariant: String = "Standard",
    val quantity: Int = 1,
)

object ShopCartManager {
    var items by mutableStateOf<List<CartItem>>(emptyList())

    val totalCount: Int
        get() = items.sumOf { it.quantity }

    val subtotalFormatted: String
        get() {
            var sum = 0.0
            items.forEach { item ->
                val unitPrice = if (item.product.priceAmount > 0.0) {
                    item.product.priceAmount
                } else {
                    item.product.priceFormatted.replace("$", "").replace(",", "").trim().toDoubleOrNull() ?: 0.0
                }
                sum += unitPrice * item.quantity
            }
            return String.format(Locale.US, "$%.2f", sum)
        }

    fun addToCart(product: MarketplaceProduct, variant: String = "Standard", qty: Int = 1) {
        val existingIndex = items.indexOfFirst { it.product.id == product.id && it.selectedVariant == variant }
        if (existingIndex >= 0) {
            val existing = items[existingIndex]
            val mutable = items.toMutableList()
            mutable[existingIndex] = existing.copy(quantity = existing.quantity + qty)
            items = mutable
        } else {
            items = items + CartItem(product, variant, qty)
        }
    }

    fun updateQuantity(productId: String, variant: String, newQty: Int) {
        if (newQty <= 0) {
            items = items.filterNot { it.product.id == productId && it.selectedVariant == variant }
        } else {
            items = items.map {
                if (it.product.id == productId && it.selectedVariant == variant) it.copy(quantity = newQty) else it
            }
        }
    }

    fun clearCart() {
        items = emptyList()
    }
}
