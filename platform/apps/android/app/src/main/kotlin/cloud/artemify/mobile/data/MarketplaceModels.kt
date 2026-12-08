package cloud.artemify.mobile.data

import kotlinx.serialization.Serializable

@Serializable
data class MarketplaceProduct(
    val id: String,
    val title: String,
    val priceFormatted: String,
    val originalPriceFormatted: String? = null,
    val imageUrl: String,
    val vendorHandle: String,
    val vendorName: String = "",
    val discountPercent: Int? = null,
    val rating: Float = 4.9f,
    val isVerifiedVendor: Boolean = true,
    val description: String = "",
    val stockQuantity: Int = 10,
    val sku: String = "",
    val currency: String = "USD",
    val priceAmount: Double = 0.0,
    val variantId: String = "",
    val category: String = "General",
)

