package cloud.artemify.mobile.ui.store.onboarding

data class StoreOnboardingState(
    val storeName: String = "",
    val handle: String = "",
    val logoUri: String? = null,
    val bannerUri: String? = null,
    val sellerType: String = SELLER_TYPES[0],
    val customSellerType: String = "",
    val bio: String = "",
    val instagramHandle: String = "",
    val linkedinUrl: String = "",
    val websiteUrl: String = "",
    val telegramOrX: String = "",
) {
    val effectiveSellerType: String
        get() = if (sellerType == "Custom Specification" && customSellerType.isNotBlank()) {
            customSellerType.trim()
        } else {
            sellerType
        }

    val isStep1Valid: Boolean
        get() = storeName.trim().length >= 2 && handle.trim().length >= 3

    val isStep2Valid: Boolean
        get() = if (sellerType == "Custom Specification") customSellerType.isNotBlank() else true

    val isAllValid: Boolean
        get() = isStep1Valid && isStep2Valid
}

val SELLER_TYPES = listOf(
    "Digital Art & 3D Assets",
    "Physical Goods & Apparel",
    "Creative Services & Commissions",
    "Custom Specification",
)
