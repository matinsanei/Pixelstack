package cloud.artemify.mobile.data

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.add
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * Friendly, user-oriented block types (no scary developer jargon).
 */
enum class CmsBlockType(val label: String, val description: String) {
    HERO_SLIDER("Main Slider", "Full-width rotating cover banner with title and button"),
    FEATURED_PRODUCTS("Featured Products", "Horizontal shelf of top items, prices & tags"),
    CATEGORY_GRID("Collections Grid", "Curated collection tiles with cover images"),
    ANNOUNCEMENT_TICKER("Announcement Bar", "Scrolling news or free delivery notice"),
    PROMO_BANNER("Campaign Banner", "High-impact editorial card with direct link"),
    VIDEO_REEL("Video Reel", "Full-width autoplaying video showcase"),
    BRAND_STORY("About Brand", "Bio, story, craftsmanship notes & manifesto"),
}

enum class StoreThemeTone(
    val title: String,
    val description: String,
    val bgHex: Long,
    val surfaceHex: Long,
    val borderHex: Long,
    val accentHex: Long,
    val textHex: Long,
    val mutedHex: Long,
) {
    NOIR_MONOLITH("Noir Monolith", "Obsidian black with pure white accents", 0xFF09090C, 0xFF141419, 0xFF26262F, 0xFFFFFFFF, 0xFFF5F5F7, 0xFF8E8E98),
    PLATINUM_SLATE("Platinum Slate", "Cool metallic slate with silver highlights", 0xFF101015, 0xFF181822, 0xFF2D2D3A, 0xFFE4E4EB, 0xFFFFFFFF, 0xFF9E9EA8),
    GRAPHITE_STEEL("Graphite Steel", "Industrial titanium with dark borders", 0xFF121216, 0xFF1B1B22, 0xFF30303C, 0xFFD8D8E0, 0xFFEEEEF2, 0xFF888894),
    CHAMPAGNE_LUXE("Champagne Luxe", "Warm luxury gold & bronze undertones", 0xFF0E0D0C, 0xFF191715, 0xFF322E29, 0xFFEADCCB, 0xFFF7F2EC, 0xFFA09588),
}

@Serializable
enum class CmsActionType(val label: String, val shortDesc: String) {
    NAVIGATE_PAGE("Navigate to Page", "Switch to another custom page in your store"),
    OPEN_PRODUCT("Open Product", "Inspect a single product detail view"),
    OPEN_CART("Open Bag", "Display cart sheet and instant checkout"),
    OPEN_SEARCH("Open Search", "Jump to store catalog search"),
    FILTER_CATEGORY("Filter Category", "Show matching collection items"),
    OPEN_CHAT("Direct Message", "Start a direct conversation with merchant"),
    OPEN_URL("External Link", "Open web link or portfolio"),
}

@Serializable
data class CmsBlock(
    val id: String,
    val type: CmsBlockType,
    val title: String,
    val subtitle: String = "",
    val mediaUrl: String = "",
    val mediaUrls: List<String> = emptyList(),
    val videoUrl: String? = null,
    val targetSlug: String = "",
    val ctaText: String = "Explore",
    val isVisible: Boolean = true,
    val actionType: CmsActionType = CmsActionType.NAVIGATE_PAGE,
    val actionTarget: String = "",
) {
    fun effectiveTarget(): String = actionTarget.ifBlank { targetSlug }
}

@Serializable
data class CmsPage(
    val id: String,
    val title: String,
    val slug: String,
    val isPublished: Boolean = true,
    val blocks: List<CmsBlock> = emptyList(),
)

object CmsRepository {
    private var appContext: Context? = null

    fun init(context: Context) {
        if (appContext == null) appContext = context.applicationContext
    }

    private val jsonHelper = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    var activeThemeTone by mutableStateOf(StoreThemeTone.NOIR_MONOLITH)
    var isLightModeOverride by mutableStateOf<Boolean?>(null)

    val isLightMode: Boolean
        get() = isLightModeOverride ?: false

    fun isLight(appIsDark: Boolean): Boolean {
        return isLightModeOverride ?: (!appIsDark)
    }

    fun toggleLightMode(appIsDark: Boolean = true) {
        val current = isLight(appIsDark)
        isLightModeOverride = !current
    }

    val defaultInitialBlocks: List<CmsBlock>
        get() = listOf(
            CmsBlock(
                id = "block-hero-slider",
                type = CmsBlockType.HERO_SLIDER,
                title = "Porsche GT3 RS & CyberDeck Studio",
                subtitle = "Handcrafted bespoke aerodynamic hardware & custom liquid-cooled architectures",
                mediaUrl = "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=1200&q=80",
                targetSlug = "collections",
                ctaText = "View Collection",
            ),
            CmsBlock(
                id = "block-announcement",
                type = CmsBlockType.ANNOUNCEMENT_TICKER,
                title = "TRACK-PROVEN CARBON HARDWARE • CUSTOM LIQUID RIGS • CRYPTOGRAPHIC AUTHENTICITY CERTIFIED",
                targetSlug = "about",
                ctaText = "Learn More",
            ),
            CmsBlock(
                id = "block-featured-products",
                type = CmsBlockType.FEATURED_PRODUCTS,
                title = "Featured Performance & Studio Hardware",
                subtitle = "Limited release aero components & artisan workstation setups",
                targetSlug = "shop",
                ctaText = "Browse All",
            ),
            CmsBlock(
                id = "block-promo-banner-car",
                type = CmsBlockType.PROMO_BANNER,
                title = "Carbon Aero Engineering Lab",
                subtitle = "Autoclave dry carbon fiber aero elements for Porsche and McLaren chassis.",
                mediaUrl = "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80",
                targetSlug = "aero-lab",
                ctaText = "Discover Aero",
            ),
            CmsBlock(
                id = "block-category-grid",
                type = CmsBlockType.CATEGORY_GRID,
                title = "Hardware Archetypes",
                subtitle = "Explore by vehicle & battlestation discipline",
                targetSlug = "categories",
                ctaText = "View All",
            ),
            CmsBlock(
                id = "block-promo-banner-rig",
                type = CmsBlockType.PROMO_BANNER,
                title = "Liquid Monolith Battlestations",
                subtitle = "Bespoke dual-loop CNC titanium chassis workstations designed for audio, 3D, and real-time compute.",
                mediaUrl = "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=1200&q=80",
                targetSlug = "rigs",
                ctaText = "View Builds",
            ),
            CmsBlock(
                id = "block-video-reel",
                type = CmsBlockType.VIDEO_REEL,
                title = "Dyno Run & Thermal Stress Validation",
                subtitle = "Behind the scenes raw test validation of engines and liquid loops",
                mediaUrl = "https://images.unsplash.com/photo-1621135802920-133df287f89c?w=1200&q=80",
                videoUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4",
                targetSlug = "lookbook",
                ctaText = "Watch Reel",
            ),
            CmsBlock(
                id = "block-brand-story",
                type = CmsBlockType.BRAND_STORY,
                title = "Engineering Ethos & Craftsmanship",
                subtitle = "Every component is individually machined from aircraft-grade billet, hand-finished in obsidian ceramic, and verified via decentralized cryptographic provenance.",
                targetSlug = "manifesto",
                ctaText = "Read Story",
            ),
        )

    var pages by mutableStateOf<List<CmsPage>>(
        listOf(
            CmsPage(
                id = "page-home",
                title = "Main Storefront",
                slug = "home",
                isPublished = true,
                blocks = defaultInitialBlocks,
            ),
            CmsPage(
                id = "page-lookbook",
                title = "Lookbook & Reels",
                slug = "lookbook",
                isPublished = true,
                blocks = listOf(
                    CmsBlock(
                        id = "block-reel-1",
                        type = CmsBlockType.VIDEO_REEL,
                        title = "Sculpting Titanium Series 01",
                        subtitle = "Live workshop demonstration",
                        mediaUrl = "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80",
                        videoUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
                        targetSlug = "home",
                        ctaText = "Shop Series",
                    ),
                ),
            ),
        ),
    )

    var activePageId by mutableStateOf("page-home")

    val activePage: CmsPage?
        get() = pages.find { it.id == activePageId } ?: pages.firstOrNull()

    fun persistLocally(vendorSlug: String) {
        val ctx = appContext ?: return
        val cleanSlug = vendorSlug.trim().lowercase()
        if (cleanSlug.isBlank()) return
        runCatching {
            val sp = ctx.getSharedPreferences("arta_cms_cache", Context.MODE_PRIVATE)
            val jsonStr = jsonHelper.encodeToString(pages)
            sp.edit()
                .putString("pages_$cleanSlug", jsonStr)
                .putString("active_page_$cleanSlug", activePageId)
                .putString("theme_$cleanSlug", activeThemeTone.name)
                .apply()
        }
    }

    fun restoreLocally(vendorSlug: String): Boolean {
        val ctx = appContext ?: return false
        val cleanSlug = vendorSlug.trim().lowercase()
        if (cleanSlug.isBlank()) return false
        return runCatching {
            val sp = ctx.getSharedPreferences("arta_cms_cache", Context.MODE_PRIVATE)
            val jsonStr = sp.getString("pages_$cleanSlug", null) ?: return false
            val loadedPages = jsonHelper.decodeFromString<List<CmsPage>>(jsonStr)
            if (loadedPages.isNotEmpty()) {
                pages = loadedPages
                sp.getString("active_page_$cleanSlug", null)?.let { savedActiveId ->
                    if (pages.any { it.id == savedActiveId }) activePageId = savedActiveId
                }
                sp.getString("theme_$cleanSlug", null)?.let { savedTheme ->
                    runCatching { activeThemeTone = StoreThemeTone.valueOf(savedTheme) }
                }
                true
            } else {
                false
            }
        }.getOrDefault(false)
    }

    fun setBlocksForHome(newBlocks: List<CmsBlock>, vendorSlug: String = "") {
        if (newBlocks.isEmpty()) return
        pages = pages.map { page ->
            if (page.id == "page-home") page.copy(blocks = newBlocks) else page
        }
        val targetSlug = vendorSlug.ifBlank { StorefrontRepository.currentStore?.storeHandle ?: "" }
        if (targetSlug.isNotBlank()) {
            persistLocally(targetSlug)
        }
    }

    fun initBlocksForNewMerchant(storeName: String, bio: String, bannerUrl: String) {
        val initialBanner = bannerUrl.ifBlank { "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80" }
        pages = pages.map { page ->
            if (page.id == "page-home") page.copy(
                blocks = listOf(
                    CmsBlock(
                        id = "block-hero-slider",
                        type = CmsBlockType.HERO_SLIDER,
                        title = storeName,
                        subtitle = bio.ifBlank { "Welcome to our official storefront" },
                        mediaUrl = initialBanner,
                        targetSlug = "shop",
                        ctaText = "Explore Collection",
                    ),
                    CmsBlock(
                        id = "block-announcement",
                        type = CmsBlockType.ANNOUNCEMENT_TICKER,
                        title = "WELCOME TO ${storeName.uppercase()} • OFFICIAL STOREFRONT",
                        targetSlug = "about",
                        ctaText = "Learn More",
                    ),
                    CmsBlock(
                        id = "block-featured-products",
                        type = CmsBlockType.FEATURED_PRODUCTS,
                        title = "Featured Products",
                        subtitle = "Curated items from our collection",
                        targetSlug = "shop",
                        ctaText = "Browse All",
                    ),
                )
            ) else page
        }
    }

    fun resetHomeBlocksToDefault() {
        val current = StorefrontRepository.currentStore
        if (current != null) {
            initBlocksForNewMerchant(current.storeName, current.storeBio, current.bannerUrl)
            return
        }
        pages = pages.map { page ->
            if (page.id == "page-home") page.copy(blocks = defaultInitialBlocks) else page
        }
    }

    fun createPage(title: String, slug: String): CmsPage {
        val cleanSlug = slug.trim().lowercase().replace(" ", "-").filter { it.isLetterOrDigit() || it == '-' }
        val newPage = CmsPage(
            id = "page-${System.currentTimeMillis()}",
            title = title.trim(),
            slug = cleanSlug,
            isPublished = true,
            blocks = emptyList(),
        )
        pages = pages + newPage
        activePageId = newPage.id
        return newPage
    }

    fun updatePage(pageId: String, title: String, slug: String, isPublished: Boolean) {
        val cleanSlug = slug.trim().lowercase().replace(" ", "-").filter { it.isLetterOrDigit() || it == '-' }
        pages = pages.map { page ->
            if (page.id == pageId) {
                page.copy(title = title.trim(), slug = cleanSlug, isPublished = isPublished)
            } else page
        }
    }

    fun deletePage(pageId: String) {
        if (pages.size <= 1) return
        pages = pages.filter { it.id != pageId }
        if (activePageId == pageId) {
            activePageId = pages.first().id
        }
    }

    fun addBlockToActivePage(type: CmsBlockType): CmsBlock {
        val current = activePage ?: return CmsBlock("", type, "")
        val newBlock = CmsBlock(
            id = "block-${System.currentTimeMillis()}",
            type = type,
            title = "New ${type.label}",
            subtitle = type.description,
            mediaUrl = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&q=80",
            targetSlug = "home",
        )
        updateActivePageBlocks(current.blocks + newBlock)
        return newBlock
    }

    fun duplicateBlock(blockId: String) {
        val current = activePage ?: return
        val target = current.blocks.find { it.id == blockId } ?: return
        val duplicated = target.copy(
            id = "block-${System.currentTimeMillis()}",
            title = "${target.title} (Copy)",
        )
        val idx = current.blocks.indexOf(target)
        val mutable = current.blocks.toMutableList()
        mutable.add(idx + 1, duplicated)
        updateActivePageBlocks(mutable)
    }

    fun updateBlock(block: CmsBlock) {
        val current = activePage ?: return
        val updated = current.blocks.map { if (it.id == block.id) block else it }
        updateActivePageBlocks(updated)
    }

    fun toggleBlockVisibility(blockId: String) {
        val current = activePage ?: return
        val updated = current.blocks.map {
            if (it.id == blockId) it.copy(isVisible = !it.isVisible) else it
        }
        updateActivePageBlocks(updated)
    }

    fun moveBlock(fromIndex: Int, toIndex: Int) {
        val current = activePage ?: return
        if (fromIndex !in current.blocks.indices || toIndex !in current.blocks.indices) return
        val mutable = current.blocks.toMutableList()
        val item = mutable.removeAt(fromIndex)
        mutable.add(toIndex, item)
        updateActivePageBlocks(mutable)
    }

    fun deleteBlock(blockId: String) {
        val current = activePage ?: return
        updateActivePageBlocks(current.blocks.filter { it.id != blockId })
    }

    fun copyBlockToPage(blockId: String, targetPageId: String): Boolean {
        val block = pages.flatMap { it.blocks }.find { it.id == blockId } ?: return false
        val newBlock = block.copy(
            id = "block-${System.currentTimeMillis()}-${(100..999).random()}",
            title = "${block.title} (Reused)",
        )
        pages = pages.map { page ->
            if (page.id == targetPageId) {
                page.copy(blocks = page.blocks + newBlock)
            } else page
        }
        return true
    }

    fun duplicatePage(pageId: String): CmsPage? {
        val page = pages.find { it.id == pageId } ?: return null
        val newSlug = "${page.slug}-copy-${(10..99).random()}"
        val newPage = page.copy(
            id = "page-${System.currentTimeMillis()}",
            title = "${page.title} (Copy)",
            slug = newSlug,
            blocks = page.blocks.map { it.copy(id = "block-${System.currentTimeMillis()}-${(100..999).random()}") },
        )
        pages = pages + newPage
        activePageId = newPage.id
        return newPage
    }

    var isSyncing by mutableStateOf(false)
    var lastSyncMessage by mutableStateOf<String?>(null)

    /**
     * Pushes full layout & pages schema to Saleor-Rust GraphQL SDUI Engine.
     */
    fun saveToBackend(vendorSlug: String = "", onComplete: ((Boolean) -> Unit)? = null) {
        val effectiveSlug = vendorSlug.trim().ifBlank {
            StorefrontRepository.currentStore?.storeHandle ?: "test"
        }
        isSyncing = true
        persistLocally(effectiveSlug)

        // Capture snapshot of Compose states synchronously on the calling thread
        val capturedBlocks = (activePage?.blocks ?: defaultInitialBlocks).toList()
        val capturedThemeTone = activeThemeTone
        val capturedActivePageId = activePageId
        val capturedPagesSize = pages.size
        val capturedStore = StorefrontRepository.currentStore

        CoroutineScope(Dispatchers.IO).launch {
            try {
                // 1. Resolve real Vendor ID (UUID required by Saleor-Rust)
                var vendorId = capturedStore?.vendorId?.takeIf {
                    it.isNotBlank() && !it.startsWith("vendor-")
                }
                if (vendorId == null) {
                    val layout = MarketplaceGraphQLClient.fetchStorefrontLayout(effectiveSlug)
                    vendorId = layout?.vendorId?.takeIf { it.isNotBlank() && !it.startsWith("vendor-") }
                    if (vendorId != null && capturedStore?.storeHandle == effectiveSlug) {
                        withContext(Dispatchers.Main) {
                            StorefrontRepository.currentStore = StorefrontRepository.currentStore?.copy(vendorId = vendorId)
                        }
                    }
                }

                // 2. Build blocks strictly compatible with Saleor-Rust StorefrontBlock Serde
                val fallbackImg = "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80"

            val blocksJson = buildJsonArray {
                for ((index, b) in capturedBlocks.withIndex()) {
                    val cleanMedia = b.mediaUrl.trim()
                    val cleanTitle = b.title.trim()
                    val cleanSubtitle = b.subtitle.trim()
                    val cleanTarget = b.effectiveTarget().trim().ifBlank { "shop" }
                    val cleanCta = b.ctaText.trim().ifBlank { "Explore" }
                    val effectiveMedia = cleanMedia.ifBlank {
                        b.mediaUrls.firstOrNull { it.isNotBlank() } ?: fallbackImg
                    }

                    addJsonObject {
                        put("id", b.id.ifBlank { "block-${b.type.name.lowercase()}-$index" })
                        put("isVisible", b.isVisible)
                        put("is_visible", b.isVisible)
                        put("actionType", b.actionType.name)
                        put("actionTarget", cleanTarget)

                        when (b.type) {
                            CmsBlockType.HERO_SLIDER -> {
                                put("type", "HeroCarousel")
                                put("title", cleanTitle)
                                put("subtitle", cleanSubtitle)
                                put("media_url", effectiveMedia)
                                put("mediaUrl", effectiveMedia)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("aspect_ratio", "16:9")
                                put("auto_scroll_interval", 4000)

                                val validSlides = b.mediaUrls.filter { it.isNotBlank() }.ifEmpty { listOf(effectiveMedia) }
                                put("slides", buildJsonArray {
                                    for (u in validSlides) {
                                        addJsonObject {
                                            put("image_url", u)
                                            put("title", cleanTitle)
                                            put("subtitle", cleanSubtitle)
                                            put("action_url", cleanTarget)
                                        }
                                    }
                                })
                                put("mediaUrls", buildJsonArray {
                                    for (u in validSlides) add(JsonPrimitive(u))
                                })
                            }
                            CmsBlockType.ANNOUNCEMENT_TICKER -> {
                                put("type", "Marquee")
                                put("title", cleanTitle.ifBlank { "ANNOUNCEMENT" })
                                put("speed", 45)
                                put("direction", "left")
                                put("items", buildJsonArray {
                                    val textItem = cleanTitle.ifBlank { "WELCOME TO OUR STORE" }
                                    add(JsonPrimitive(textItem))
                                })
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                            }
                            CmsBlockType.FEATURED_PRODUCTS -> {
                                put("type", "FeaturedProducts")
                                put("title", cleanTitle.ifBlank { "Featured Products" })
                                put("subtitle", cleanSubtitle)
                                put("display_style", "grid")
                                put("product_ids", buildJsonArray { })
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                            }
                            CmsBlockType.CATEGORY_GRID -> {
                                put("type", "CategoryChips")
                                put("title", cleanTitle.ifBlank { "Categories" })
                                put("subtitle", cleanSubtitle)
                                put("selected_categories", buildJsonArray { })
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                            }
                            CmsBlockType.PROMO_BANNER -> {
                                put("type", "PromotionalBanner")
                                put("image_url", effectiveMedia)
                                put("media_url", effectiveMedia)
                                put("mediaUrl", effectiveMedia)
                                put("text", cleanTitle.ifBlank { "Special Promotion" })
                                put("title", cleanTitle.ifBlank { "Special Promotion" })
                                put("subtitle", cleanSubtitle)
                                put("link_action", cleanTarget)
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                            }
                            CmsBlockType.VIDEO_REEL -> {
                                val vUrl = b.videoUrl?.takeIf { it.isNotBlank() }
                                    ?: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4"
                                put("type", "VideoReel")
                                put("video_url", vUrl)
                                put("videoUrl", vUrl)
                                put("cover_image", effectiveMedia)
                                put("media_url", effectiveMedia)
                                put("mediaUrl", effectiveMedia)
                                put("title", cleanTitle.ifBlank { "Video Reel" })
                                put("subtitle", cleanSubtitle)
                                put("action_url", cleanTarget)
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                            }
                            CmsBlockType.BRAND_STORY -> {
                                put("type", "BrandStory")
                                put("title", cleanTitle.ifBlank { "About Store" })
                                put("content", cleanSubtitle.ifBlank { cleanTitle })
                                put("subtitle", cleanSubtitle.ifBlank { cleanTitle })
                                put("media_url", effectiveMedia)
                                put("mediaUrl", effectiveMedia)
                                put("action_url", cleanTarget)
                                put("target_slug", cleanTarget)
                                put("targetSlug", cleanTarget)
                                put("cta_text", cleanCta)
                                put("ctaText", cleanCta)
                            }
                        }
                    }
                }
            }

            // 3. Theme tokens & branding metadata
            val store = StorefrontRepository.currentStore
            val themeTokensJson = buildJsonObject {
                put("themeTone", activeThemeTone.name)
                put("activePageId", activePageId)
                put("pagesCount", pages.size)
                store?.let { s ->
                    put("storeName", s.storeName)
                    put("storeBio", s.storeBio)
                    put("avatarUrl", s.avatarUrl)
                    put("bannerUrl", s.bannerUrl)
                }
            }

            val success = MarketplaceGraphQLClient.updateStoreLayout(
                vendorSlug = effectiveSlug,
                vendorId = vendorId,
                blocksJsonElement = blocksJson,
                themeTokensElement = themeTokensJson,
                isPublished = true,
            )

            withContext(Dispatchers.Main) {
                isSyncing = false
                lastSyncMessage = if (success) "Synced to Cloud" else "Saved Locally"
                onComplete?.invoke(success)
            }
        } catch (e: Exception) {
            android.util.Log.e("CmsRepository", "saveToBackend error: ${e.message}", e)
            withContext(Dispatchers.Main) {
                isSyncing = false
                lastSyncMessage = "Saved Locally"
                onComplete?.invoke(false)
            }
        }
        }
    }

    private fun updateActivePageBlocks(newBlocks: List<CmsBlock>) {
        val currentId = activePageId
        pages = pages.map { page ->
            if (page.id == currentId) page.copy(blocks = newBlocks) else page
        }
        val currentSlug = StorefrontRepository.currentStore?.storeHandle ?: ""
        if (currentSlug.isNotBlank()) {
            persistLocally(currentSlug)
            saveToBackend(currentSlug)
        }
    }
}
