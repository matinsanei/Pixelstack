package cloud.artemify.mobile.ui.storefront

import cloud.artemify.mobile.data.MarketplaceProduct

data class InstagramHighlight(
    val id: String,
    val title: String,
    val coverUrl: String,
)

val MOCK_INSTAGRAM_HIGHLIGHTS = listOf(
    InstagramHighlight("h-1", "Supercars", "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=400&q=80"),
    InstagramHighlight("h-2", "PC Rigs", "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=400&q=80"),
    InstagramHighlight("h-3", "Aero Lab", "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=400&q=80"),
    InstagramHighlight("h-4", "Setups", "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=400&q=80"),
    InstagramHighlight("h-5", "Atelier", "https://images.unsplash.com/photo-1621135802920-133df287f89c?w=400&q=80"),
)

val MOCK_INSTAGRAM_PRODUCTS = listOf(
    MarketplaceProduct(
        id = "ig-prod-car-1",
        title = "Apex GT3 Carbon Fiber Steering Wheel",
        priceFormatted = "$850",
        originalPriceFormatted = "$1,100",
        imageUrl = "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=800&q=80",
        vendorHandle = "apex_atelier",
        vendorName = "Apex Atelier",
        discountPercent = 22,
    ),
    MarketplaceProduct(
        id = "ig-prod-rig-1",
        title = "CyberDeck Custom Liquid Rig RTX 5090",
        priceFormatted = "$4,200",
        imageUrl = "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=800&q=80",
        vendorHandle = "cyber_forge",
        vendorName = "Cyber Forge",
    ),
    MarketplaceProduct(
        id = "ig-prod-car-2",
        title = "Forged Monoblock Titanium Wheels (Set)",
        priceFormatted = "$3,400",
        originalPriceFormatted = "$3,900",
        imageUrl = "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=800&q=80",
        vendorHandle = "apex_atelier",
        vendorName = "Apex Atelier",
        discountPercent = 12,
    ),
    MarketplaceProduct(
        id = "ig-prod-rig-2",
        title = "Obsidian Dual OLED Studio Battlestation",
        priceFormatted = "$2,900",
        imageUrl = "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800&q=80",
        vendorHandle = "cyber_forge",
        vendorName = "Cyber Forge",
    ),
    MarketplaceProduct(
        id = "ig-prod-car-3",
        title = "Matte Carbon Fiber Aero Wing Element",
        priceFormatted = "$1,150",
        imageUrl = "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=80",
        vendorHandle = "apex_atelier",
        vendorName = "Apex Atelier",
    ),
    MarketplaceProduct(
        id = "ig-prod-rig-3",
        title = "CNC Machined Split Mechanical Rig",
        priceFormatted = "$380",
        originalPriceFormatted = "$440",
        imageUrl = "https://images.unsplash.com/photo-1595225476474-87563907a212?w=800&q=80",
        vendorHandle = "cyber_forge",
        vendorName = "Cyber Forge",
        discountPercent = 15,
    ),
    MarketplaceProduct(
        id = "ig-prod-car-4",
        title = "McLaren Carbon Ceramic Brake Specimen",
        priceFormatted = "$2,100",
        imageUrl = "https://images.unsplash.com/photo-1621135802920-133df287f89c?w=800&q=80",
        vendorHandle = "apex_atelier",
        vendorName = "Apex Atelier",
    ),
    MarketplaceProduct(
        id = "ig-prod-rig-4",
        title = "Titanium Case SFF Liquid Gaming PC",
        priceFormatted = "$1,850",
        imageUrl = "https://images.unsplash.com/photo-1593640408182-31c70c8268f5?w=800&q=80",
        vendorHandle = "cyber_forge",
        vendorName = "Cyber Forge",
    ),
)
