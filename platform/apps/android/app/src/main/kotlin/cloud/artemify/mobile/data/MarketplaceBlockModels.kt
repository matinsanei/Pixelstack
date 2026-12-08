package cloud.artemify.mobile.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/**
 * ============================================================================
 * 🧱 ARTEMIFY MARKETPLACE SERVER-DRIVEN UI (SDUI) SCHEMA
 * ============================================================================
 * Specification: Native Dynamic Zone & Block System for Mobile Storefronts.
 * Each block is fully typed, JSONB serializable, and backward/forward compatible.
 *
 * 40 DYNAMIC BLOCKS ORGANIZED ACROSS 8 DOMAIN CATEGORIES:
 *
 * 1. HERO & BANNERS:
 *    - hero_carousel: Full-bleed swipeable slides with CTA
 *    - hero_split: 50/50 dual promotional split cards
 *    - video_banner: Autoplaying ambient video background with frosted overlay
 *    - countdown_hero: Time-sensitive drop banner with live ticking timer
 *    - parallax_banner: Layered visual banner with deep atmospheric typography
 *
 * 2. DEALS & PROMOTIONS:
 *    - hot_deals: Horizontal deal slider with live countdown & badges
 *    - daily_flash_sale: Inventory urgency bar ("82% claimed")
 *    - coupon_scratch: Interactive discount code card with copy affordance
 *    - bundle_deal: Multi-product combo savings showcase
 *    - tiered_discount: Tier spend thresholds ("Spend 1M, Get 15% Off")
 *
 * 3. PRODUCT CATALOGS & GRIDS:
 *    - product_grid_2col: Classic high-converting 2-column product grid
 *    - product_carousel: Horizontal swipeable product reel
 *    - masonry_showcase: Staggered lookbook editorial layout
 *    - single_product_focus: Deep dive card into a signature flagship product
 *    - recent_drops: Chronological new releases with "NEW" tag
 *    - top_sellers_ranked: Leaderboard ranked products (#1, #2, #3)
 *
 * 4. VISUALS, REELS & BRAND:
 *    - shoppable_reels: Vertical short-form video cards with tagged products
 *    - infinite_marquee: Smooth 120fps looping announcement/slogan ticker
 *    - brand_slider: Brand logos and partner trust chips
 *    - story_circles: Instagram-style highlighted merchant stories
 *    - before_after_slider: Visual transformation comparison
 *
 * 5. NAVIGATION, CATEGORIES & DISCOVERY:
 *    - category_pill_slider: Horizontal pill chips for rapid filtering
 *    - category_grid: Iconic category photo tiles
 *    - featured_collections_tabs: Segmented switcher between collections
 *    - search_hero: In-store search field with trending tags
 *    - price_range_filter: Quick budget chips
 *
 * 6. SOCIAL PROOF, TRUST & REVIEWS:
 *    - customer_reviews_wall: Verified buyer quotes, ratings & dates
 *    - rating_breakdown: Aggregated score bar (e.g. 4.9/5 from 1,420 buyers)
 *    - trust_badges: Guarantees (Instant Delivery, Authentic, Escrow)
 *    - verified_buyer_media: Customer photo gallery showcase
 *    - press_mentions: Media quotes ("As seen in...")
 *
 * 7. INTERACTIVE & ENGAGEMENT:
 *    - faq_accordion: Expandable question & answer cards
 *    - live_announcement_ticker: Sticky notice with dismiss action
 *    - creator_bio_card: Handwritten-style note from the creator
 *    - store_location_hours: Physical studio/store address & working hours
 *    - newsletter_glass: Drop VIP signup (Email / SMS alerts)
 *
 * 8. MERCHANT SPECIALIZED:
 *    - store_header_card: Brand identity card (Banner, Avatar, Stats, Bio)
 *    - shipping_policy_card: Delivery timeline and return guarantee
 *    - pinned_notice: Urgent store-wide announcement card
 *    - wholesale_b2b_inquiry: Custom order / bulk commission inquiry form
 * ============================================================================
 */

@Serializable
data class StoreThemeTokens(
    val primaryColorHex: String = "#FF2A85",
    val secondaryColorHex: String = "#7C4DFF",
    val surfaceColorHex: String? = null,
    val cornerRadiusDp: Int = 18,
    val fontHeadline: String = "Outfit",
    val isGlassmorphismEnabled: Boolean = true,
)

@Serializable
data class StorefrontLayout(
    val id: String,
    val vendorId: String,
    val storeHandle: String,
    val storeName: String,
    val storeBio: String = "",
    val avatarUrl: String = "",
    val bannerUrl: String = "",
    val isVerified: Boolean = true,
    val followerCount: Int = 1240,
    val productCount: Int = 18,
    val themeTokens: StoreThemeTokens = StoreThemeTokens(),
    val blocks: List<StorefrontBlock> = emptyList(),
    val cmsBlocks: List<CmsBlock> = emptyList(),
)

/**
 * Base sealed polymorphic block structure for Server-Driven UI.
 */
@Serializable
sealed interface StorefrontBlock {
    val id: String
    val blockType: String
    val isVisible: Boolean
}

// ── 1. HERO & BANNERS ───────────────────────────────────────────────────────

@Serializable
@SerialName("hero_carousel")
data class HeroCarouselBlock(
    override val id: String,
    override val blockType: String = "hero_carousel",
    override val isVisible: Boolean = true,
    val slides: List<HeroSlide> = emptyList(),
    val autoScrollSeconds: Int = 5,
) : StorefrontBlock

@Serializable
data class HeroSlide(
    val id: String,
    val title: String,
    val subtitle: String,
    val imageUrl: String,
    val ctaText: String = "View Collection",
    val targetSlug: String = "",
)

@Serializable
@SerialName("hero_split")
data class HeroSplitBannerBlock(
    override val id: String,
    override val blockType: String = "hero_split",
    override val isVisible: Boolean = true,
    val leftTitle: String,
    val leftSubtitle: String,
    val leftImageUrl: String,
    val rightTitle: String,
    val rightSubtitle: String,
    val rightImageUrl: String,
) : StorefrontBlock

@Serializable
@SerialName("video_banner")
data class VideoBannerBlock(
    override val id: String,
    override val blockType: String = "video_banner",
    override val isVisible: Boolean = true,
    val videoUrl: String,
    val fallbackImageUrl: String,
    val title: String,
    val tagText: String = "EXCLUSIVE DROP",
) : StorefrontBlock

@Serializable
@SerialName("countdown_hero")
data class CountdownHeroBlock(
    override val id: String,
    override val blockType: String = "countdown_hero",
    override val isVisible: Boolean = true,
    val title: String,
    val targetEpochSeconds: Long,
    val backgroundImageUrl: String,
    val ctaText: String = "Pre-order Now",
) : StorefrontBlock

@Serializable
@SerialName("parallax_banner")
data class ParallaxBannerBlock(
    override val id: String,
    override val blockType: String = "parallax_banner",
    override val isVisible: Boolean = true,
    val title: String,
    val description: String,
    val imageUrl: String,
) : StorefrontBlock

// ── 2. DEALS & PROMOTIONS ───────────────────────────────────────────────────

@Serializable
@SerialName("hot_deals")
data class HotDealsBlock(
    override val id: String,
    override val blockType: String = "hot_deals",
    override val isVisible: Boolean = true,
    val title: String = "Today's Hot Deals",
    val remainingSeconds: Long = 18400,
    val productIds: List<String> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("daily_flash_sale")
data class DailyFlashSaleBlock(
    override val id: String,
    override val blockType: String = "daily_flash_sale",
    override val isVisible: Boolean = true,
    val title: String = "24-Hour Flash Sale",
    val claimedPercent: Int = 78,
    val product: MarketplaceProduct? = null,
) : StorefrontBlock

@Serializable
@SerialName("coupon_scratch")
data class CouponScratchBlock(
    override val id: String,
    override val blockType: String = "coupon_scratch",
    override val isVisible: Boolean = true,
    val code: String = "ARTEMIFY20",
    val discountDescription: String = "20% off your entire cart",
    val minSpendFormatted: String = "Minimum spend $50",
) : StorefrontBlock

@Serializable
@SerialName("bundle_deal")
data class BundleDealBlock(
    override val id: String,
    override val blockType: String = "bundle_deal",
    override val isVisible: Boolean = true,
    val bundleTitle: String,
    val bundleSavingsFormatted: String,
    val items: List<MarketplaceProduct> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("tiered_discount")
data class TieredDiscountBlock(
    override val id: String,
    override val blockType: String = "tiered_discount",
    override val isVisible: Boolean = true,
    val tiers: List<String> = listOf("Spend $100 = 10% off", "Spend $200 = 15% off", "Spend $300 = 20% off"),
) : StorefrontBlock

// ── 3. PRODUCT CATALOGS & GRIDS ─────────────────────────────────────────────

@Serializable
@SerialName("product_grid_2col")
data class ProductGrid2ColBlock(
    override val id: String,
    override val blockType: String = "product_grid_2col",
    override val isVisible: Boolean = true,
    val title: String = "All Products",
    val products: List<MarketplaceProduct> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("product_carousel")
data class ProductCarouselBlock(
    override val id: String,
    override val blockType: String = "product_carousel",
    override val isVisible: Boolean = true,
    val title: String = "Storefront Picks",
    val products: List<MarketplaceProduct> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("masonry_showcase")
data class MasonryShowcaseBlock(
    override val id: String,
    override val blockType: String = "masonry_showcase",
    override val isVisible: Boolean = true,
    val title: String = "Editorial Lookbook",
    val items: List<LookbookItem> = emptyList(),
) : StorefrontBlock

@Serializable
data class LookbookItem(
    val imageUrl: String,
    val tag: String,
    val heightRatio: Float = 1.3f,
)

@Serializable
@SerialName("single_product_focus")
data class SingleProductFocusBlock(
    override val id: String,
    override val blockType: String = "single_product_focus",
    override val isVisible: Boolean = true,
    val product: MarketplaceProduct? = null,
    val highlightFeatures: List<String> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("recent_drops")
data class RecentDropsBlock(
    override val id: String,
    override val blockType: String = "recent_drops",
    override val isVisible: Boolean = true,
    val title: String = "New Arrivals",
    val products: List<MarketplaceProduct> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("top_sellers_ranked")
data class TopSellersRankedBlock(
    override val id: String,
    override val blockType: String = "top_sellers_ranked",
    override val isVisible: Boolean = true,
    val title: String = "Best Sellers This Week",
    val products: List<MarketplaceProduct> = emptyList(),
) : StorefrontBlock

// ── 4. VISUALS, REELS & BRAND ───────────────────────────────────────────────

@Serializable
@SerialName("shoppable_reels")
data class ShoppableReelsBlock(
    override val id: String,
    override val blockType: String = "shoppable_reels",
    override val isVisible: Boolean = true,
    val reels: List<ShoppableReelItem> = emptyList(),
) : StorefrontBlock

@Serializable
data class ShoppableReelItem(
    val id: String,
    val videoThumbUrl: String,
    val productTitle: String,
    val priceFormatted: String,
)

@Serializable
@SerialName("infinite_marquee")
data class InfiniteMarqueeBlock(
    override val id: String,
    override val blockType: String = "infinite_marquee",
    override val isVisible: Boolean = true,
    val texts: List<String> = listOf("ORIGINAL ARTWORKS", "FAST DISPATCH", "WORLDWIDE CYBER COMMERCE", "VERIFIED CREATORS"),
) : StorefrontBlock

@Serializable
@SerialName("brand_slider")
data class BrandSliderBlock(
    override val id: String,
    override val blockType: String = "brand_slider",
    override val isVisible: Boolean = true,
    val brandNames: List<String> = listOf("CYBERPUNK", "NEON LAB", "TOKYO METRO", "SYNTH DESIGN"),
) : StorefrontBlock

@Serializable
@SerialName("story_circles")
data class StoryCirclesBlock(
    override val id: String,
    override val blockType: String = "story_circles",
    override val isVisible: Boolean = true,
    val stories: List<StoryCircleItem> = emptyList(),
) : StorefrontBlock

@Serializable
data class StoryCircleItem(
    val title: String,
    val thumbUrl: String,
    val hasUnseen: Boolean = true,
)

@Serializable
@SerialName("before_after_slider")
data class BeforeAfterSliderBlock(
    override val id: String,
    override val blockType: String = "before_after_slider",
    override val isVisible: Boolean = true,
    val beforeImageUrl: String,
    val afterImageUrl: String,
    val title: String = "Before & After",
) : StorefrontBlock

// ── 5. NAVIGATION, CATEGORIES & DISCOVERY ───────────────────────────────────

@Serializable
@SerialName("category_pill_slider")
data class CategoryPillSliderBlock(
    override val id: String,
    override val blockType: String = "category_pill_slider",
    override val isVisible: Boolean = true,
    val categories: List<String> = listOf("All", "Apparel", "Gadgets", "Digital Art", "Accessories"),
) : StorefrontBlock

@Serializable
@SerialName("category_grid")
data class CategoryGridBlock(
    override val id: String,
    override val blockType: String = "category_grid",
    override val isVisible: Boolean = true,
    val items: List<CategoryGridItem> = emptyList(),
) : StorefrontBlock

@Serializable
data class CategoryGridItem(
    val name: String,
    val imageUrl: String,
    val itemCount: Int = 12,
)

@Serializable
@SerialName("featured_collections_tabs")
data class FeaturedCollectionsTabsBlock(
    override val id: String,
    override val blockType: String = "featured_collections_tabs",
    override val isVisible: Boolean = true,
    val tabs: List<String> = listOf("Winter Collection", "Limited Edition", "On Sale"),
) : StorefrontBlock

@Serializable
@SerialName("search_hero")
data class SearchHeroBlock(
    override val id: String,
    override val blockType: String = "search_hero",
    override val isVisible: Boolean = true,
    val placeholder: String = "Search store products...",
    val tags: List<String> = listOf("Hoodie", "Cap", "Ambient Light"),
) : StorefrontBlock

@Serializable
@SerialName("price_range_filter")
data class PriceRangeFilterBlock(
    override val id: String,
    override val blockType: String = "price_range_filter",
    override val isVisible: Boolean = true,
    val ranges: List<String> = listOf("Under $50", "$50–$100", "$100–$200", "Luxury"),
) : StorefrontBlock

// ── 6. SOCIAL PROOF, TRUST & REVIEWS ────────────────────────────────────────

@Serializable
@SerialName("customer_reviews_wall")
data class CustomerReviewsWallBlock(
    override val id: String,
    override val blockType: String = "customer_reviews_wall",
    override val isVisible: Boolean = true,
    val reviews: List<ReviewItem> = emptyList(),
) : StorefrontBlock

@Serializable
data class ReviewItem(
    val author: String,
    val comment: String,
    val rating: Int = 5,
    val isVerifiedBuyer: Boolean = true,
    val dateText: String = "2 days ago",
)

@Serializable
@SerialName("rating_breakdown")
data class RatingBreakdownBlock(
    override val id: String,
    override val blockType: String = "rating_breakdown",
    override val isVisible: Boolean = true,
    val averageScore: Float = 4.9f,
    val totalReviews: Int = 1420,
    val positivePercentage: Int = 98,
) : StorefrontBlock

@Serializable
@SerialName("trust_badges")
data class TrustBadgesBlock(
    override val id: String,
    override val blockType: String = "trust_badges",
    override val isVisible: Boolean = true,
    val badges: List<String> = listOf("Authenticity Guaranteed", "Express Shipping", "24/7 Support", "Secure Checkout"),
) : StorefrontBlock

@Serializable
@SerialName("verified_buyer_media")
data class VerifiedBuyerMediaBlock(
    override val id: String,
    override val blockType: String = "verified_buyer_media",
    override val isVisible: Boolean = true,
    val title: String = "Customer Photos",
    val imageUrls: List<String> = emptyList(),
) : StorefrontBlock

@Serializable
@SerialName("press_mentions")
data class PressMentionsBlock(
    override val id: String,
    override val blockType: String = "press_mentions",
    override val isVisible: Boolean = true,
    val quotes: List<String> = listOf("Best Digital Design of the Year", "Next-gen social commerce experience"),
) : StorefrontBlock

// ── 7. INTERACTIVE & ENGAGEMENT ─────────────────────────────────────────────

@Serializable
@SerialName("faq_accordion")
data class FAQAccordionBlock(
    override val id: String,
    override val blockType: String = "faq_accordion",
    override val isVisible: Boolean = true,
    val faqs: List<FAQItem> = emptyList(),
) : StorefrontBlock

@Serializable
data class FAQItem(
    val question: String,
    val answer: String,
)

@Serializable
@SerialName("live_announcement_ticker")
data class LiveAnnouncementTickerBlock(
    override val id: String,
    override val blockType: String = "live_announcement_ticker",
    override val isVisible: Boolean = true,
    val message: String = "Free shipping on all orders over $100 tonight!",
) : StorefrontBlock

@Serializable
@SerialName("creator_bio_card")
data class CreatorBioCardBlock(
    override val id: String,
    override val blockType: String = "creator_bio_card",
    override val isVisible: Boolean = true,
    val quote: String = "Crafting modern design pieces that bring studio-grade aesthetics to your space.",
    val creatorName: String = "Matin",
    val signatureText: String = "Artemify Creator",
) : StorefrontBlock

@Serializable
@SerialName("store_location_hours")
data class StoreLocationHoursBlock(
    override val id: String,
    override val blockType: String = "store_location_hours",
    override val isVisible: Boolean = true,
    val address: String = "Artemify Studio",
    val workingHours: String = "Mon–Sat: 10 AM – 9 PM",
) : StorefrontBlock

@Serializable
@SerialName("newsletter_glass")
data class NewsletterGlassBlock(
    override val id: String,
    override val blockType: String = "newsletter_glass",
    override val isVisible: Boolean = true,
    val title: String = "Join the VIP Club",
    val subtitle: String = "Get early access to exclusive drops and member discounts.",
) : StorefrontBlock

// ── 8. MERCHANT SPECIALIZED ─────────────────────────────────────────────────

@Serializable
@SerialName("store_header_card")
data class StoreHeaderCardBlock(
    override val id: String,
    override val blockType: String = "store_header_card",
    override val isVisible: Boolean = true,
    val storeName: String,
    val handle: String,
    val bio: String,
    val avatarUrl: String,
    val bannerUrl: String,
    val ratingAvg: Float = 4.95f,
    val salesCount: Int = 384,
    val isVerified: Boolean = true,
) : StorefrontBlock

@Serializable
@SerialName("shipping_policy_card")
data class ShippingPolicyCardBlock(
    override val id: String,
    override val blockType: String = "shipping_policy_card",
    override val isVisible: Boolean = true,
    val dispatchTime: String = "Dispatched within 24–48 business hours",
    val returnPolicy: String = "7-day hassle-free return guarantee",
) : StorefrontBlock

@Serializable
@SerialName("pinned_notice")
data class PinnedNoticeBlock(
    override val id: String,
    override val blockType: String = "pinned_notice",
    override val isVisible: Boolean = true,
    val title: String = "Custom Order Notice",
    val body: String = "Custom orders ship within 5–7 business days.",
) : StorefrontBlock

@Serializable
@SerialName("wholesale_b2b_inquiry")
data class WholesaleB2BInquiryBlock(
    override val id: String,
    override val blockType: String = "wholesale_b2b_inquiry",
    override val isVisible: Boolean = true,
    val title: String = "Wholesale & Enterprise Orders",
    val description: String = "Message us for B2B partnerships and volume discounts.",
) : StorefrontBlock

// ── CUSTOMERS & ORDERS MODELS ───────────────────────────────────────────────

@Serializable
enum class OrderFulfillmentStatus {
    PENDING, PROCESSING, SHIPPED, DELIVERED, CANCELLED
}

@Serializable
data class MerchantOrder(
    val id: String,
    val customerName: String,
    val customerHandle: String,
    val itemsSummary: String,
    val totalAmountFormatted: String,
    val status: OrderFulfillmentStatus,
    val trackingCode: String? = null,
    val orderDate: String,
    val customerAvatarUrl: String = "",
)

@Serializable
data class MerchantCustomer(
    val id: String,
    val name: String,
    val handle: String,
    val totalOrders: Int,
    val totalSpentFormatted: String,
    val lastOrderDate: String,
    val isTopBuyer: Boolean = false,
)
