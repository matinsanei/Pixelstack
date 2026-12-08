package cloud.artemify.mobile.data

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive

enum class StoreScreen {
    NONE,
    ONBOARDING,
    STAGE,
    STUDIO,
}

/**
 * StorefrontRepository — in-memory reactive state manager for the
 * Native In-App Marketplace Stage, In-App CMS, and Merchant Studio.
 * Synchronizes with Saleor-Rust SDUI Engine in the background.
 */
object StorefrontRepository {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        encodeDefaults = true
    }

    // Current user's active store (null if not registered as merchant)
    var currentStore by mutableStateOf<StorefrontLayout?>(null)

    // Whether the active store session is being viewed by its owner
    var isOwner by mutableStateOf(false)

    // Current active store screen (NONE, ONBOARDING, STAGE, STUDIO)
    var activeScreen by mutableStateOf(StoreScreen.NONE)

    // Store UI active state — hides main app top bar and bottom bar for true full-screen experience
    var isStoreActive: Boolean
        get() = activeScreen != StoreScreen.NONE
        set(value) {
            if (!value) {
                activeScreen = StoreScreen.NONE
            } else if (activeScreen == StoreScreen.NONE) {
                activeScreen = if (currentStore != null) StoreScreen.STAGE else if (isOwner) StoreScreen.ONBOARDING else StoreScreen.NONE
            }
        }

    fun openStore(store: StorefrontLayout? = null, isOwner: Boolean = false) {
        if (store != null) currentStore = store
        this.isOwner = isOwner
        if (currentStore != null) {
            activeScreen = StoreScreen.STAGE
        } else if (isOwner) {
            activeScreen = StoreScreen.ONBOARDING
        } else {
            activeScreen = StoreScreen.NONE
        }
    }

    fun openOnboarding() {
        isOwner = true
        activeScreen = StoreScreen.ONBOARDING
    }

    fun openStage() {
        activeScreen = StoreScreen.STAGE
    }

    fun openStudio() {
        activeScreen = StoreScreen.STUDIO
    }

    fun closeStore() {
        activeScreen = StoreScreen.NONE
    }

    // Current merchant products
    var storeProducts by mutableStateOf<List<MarketplaceProduct>>(emptyList())

    // Current merchant orders
    var merchantOrders by mutableStateOf<List<MerchantOrder>>(emptyList())

    // Current merchant customers
    var merchantCustomers by mutableStateOf<List<MerchantCustomer>>(emptyList())

    fun createStore(
        name: String,
        handle: String,
        bio: String,
        avatarUrl: String = "",
        bannerUrl: String = "",
        onComplete: ((StorefrontLayout) -> Unit)? = null,
    ): StorefrontLayout {
        val cleanAvatar = avatarUrl.trim()
        val cleanBanner = bannerUrl.trim()

        // Populate personalized CMS blocks for the new merchant
        CmsRepository.initBlocksForNewMerchant(
            storeName = name,
            bio = bio,
            bannerUrl = cleanBanner,
        )

        val newStore = StorefrontLayout(
            id = "store-$handle",
            vendorId = "vendor-$handle",
            storeHandle = handle,
            storeName = name,
            storeBio = bio,
            avatarUrl = cleanAvatar,
            bannerUrl = cleanBanner,
            isVerified = true,
            followerCount = 0,
            productCount = 0,
            blocks = listOf(
                StoreHeaderCardBlock(
                    id = "block-header-card",
                    storeName = name,
                    handle = handle,
                    bio = bio,
                    avatarUrl = cleanAvatar,
                    bannerUrl = cleanBanner,
                ),
            ),
        )
        currentStore = newStore

        scope.launch {
            runCatching {
                val regResult = MarketplaceGraphQLClient.registerVendor(
                    name = name,
                    slug = handle,
                    bio = bio,
                    logoUrl = cleanAvatar.ifBlank { null },
                    bannerUrl = cleanBanner.ifBlank { null },
                )
                val realVendorId = regResult?.get("vendor")?.jsonObject?.get("id")?.jsonPrimitive?.content
                if (realVendorId != null) {
                    currentStore = currentStore?.copy(vendorId = realVendorId)
                    loadProductsForVendor(realVendorId)
                }
                CmsRepository.saveToBackend(vendorSlug = handle)
            }
        }
        onComplete?.invoke(newStore)
        return newStore
    }

    fun updateStoreProfile(
        name: String,
        bio: String,
        avatarUrl: String,
        bannerUrl: String,
        onComplete: ((Boolean) -> Unit)? = null,
    ) {
        val current = currentStore ?: return
        val cleanName = name.trim().ifBlank { current.storeName }
        val cleanBio = bio.trim()
        val cleanAvatar = avatarUrl.trim()
        val cleanBanner = bannerUrl.trim()

        currentStore = current.copy(
            storeName = cleanName,
            storeBio = cleanBio,
            avatarUrl = cleanAvatar,
            bannerUrl = cleanBanner,
        )

        scope.launch {
            val res = runCatching {
                MarketplaceGraphQLClient.registerVendor(
                    name = cleanName,
                    slug = current.storeHandle,
                    bio = cleanBio,
                    logoUrl = cleanAvatar.ifBlank { null },
                    bannerUrl = cleanBanner.ifBlank { null },
                )
            }.getOrNull()
            val success = res?.get("vendor") != null
            CmsRepository.saveToBackend(vendorSlug = current.storeHandle)
            withContext(Dispatchers.Main) {
                onComplete?.invoke(success)
            }
        }
    }

    fun loadProductsForVendor(vendorId: String) {
        scope.launch {
            val prods = MarketplaceGraphQLClient.fetchVendorProducts(vendorId = vendorId)
            if (prods.isNotEmpty()) {
                withContext(Dispatchers.Main) {
                    storeProducts = prods
                    currentStore = currentStore?.copy(productCount = prods.size)
                }
            }
        }
    }

    fun loadOrdersForVendor(vendorId: String) {
        scope.launch {
            val orders = MarketplaceGraphQLClient.fetchVendorSubOrders(vendorId = vendorId)
            withContext(Dispatchers.Main) {
                if (orders.isNotEmpty()) {
                    merchantOrders = orders
                    merchantCustomers = orders.groupBy { it.customerHandle }.map { (handle, ords) ->
                        MerchantCustomer(
                            id = "cust-$handle",
                            name = ords.first().customerName,
                            handle = handle,
                            totalOrders = ords.size,
                            totalSpentFormatted = ords.first().totalAmountFormatted,
                            lastOrderDate = ords.first().orderDate,
                            isTopBuyer = ords.size > 2,
                        )
                    }
                }
            }
        }
    }

    fun createNewProduct(
        title: String,
        sku: String,
        priceAmount: String,
        currency: String = "USD",
        stockQuantity: Int = 10,
        description: String = "",
        mediaUrl: String? = null,
        onComplete: ((Boolean) -> Unit)? = null,
    ) {
        val vendorId = currentStore?.vendorId?.takeIf { !it.startsWith("vendor-") }
        if (vendorId.isNullOrBlank()) {
            onComplete?.invoke(false)
            return
        }
        scope.launch {
            val created = MarketplaceGraphQLClient.createProduct(
                vendorId = vendorId,
                title = title,
                sku = sku,
                priceAmount = priceAmount,
                currency = currency,
                stockQuantity = stockQuantity,
                description = description,
                mediaUrl = mediaUrl,
            )
            withContext(Dispatchers.Main) {
                if (created != null) {
                    storeProducts = listOf(created) + storeProducts
                    currentStore = currentStore?.copy(productCount = storeProducts.size)
                    onComplete?.invoke(true)
                } else {
                    onComplete?.invoke(false)
                }
            }
        }
    }

    fun updateStockQuantity(productId: String, newStock: Int, onComplete: ((Boolean) -> Unit)? = null) {
        val cleanStock = newStock.coerceAtLeast(0)
        storeProducts = storeProducts.map { if (it.id == productId) it.copy(stockQuantity = cleanStock) else it }
        scope.launch {
            val ok = MarketplaceGraphQLClient.updateProductStock(productId = productId, newStock = cleanStock)
            withContext(Dispatchers.Main) {
                onComplete?.invoke(ok)
            }
        }
    }

    fun loadStore(handle: String, onComplete: ((StorefrontLayout?) -> Unit)? = null) {
        val cleanHandle = handle.trim().lowercase()
        // Restore local cache immediately for instant cold-start
        CmsRepository.restoreLocally(cleanHandle)

        scope.launch {
            val remoteLayout = runCatching {
                MarketplaceGraphQLClient.fetchStorefrontLayout(cleanHandle)
            }.getOrNull()
            if (remoteLayout != null) {
                withContext(Dispatchers.Main) {
                    currentStore = remoteLayout
                    if (remoteLayout.vendorId.isNotBlank() && !remoteLayout.vendorId.startsWith("vendor-")) {
                        loadProductsForVendor(remoteLayout.vendorId)
                        loadOrdersForVendor(remoteLayout.vendorId)
                    }
                    if (remoteLayout.cmsBlocks.isNotEmpty()) {
                        CmsRepository.setBlocksForHome(remoteLayout.cmsBlocks, cleanHandle)
                    } else {
                        val restored = CmsRepository.restoreLocally(cleanHandle)
                        if (!restored) {
                            CmsRepository.initBlocksForNewMerchant(
                                storeName = remoteLayout.storeName,
                                bio = remoteLayout.storeBio,
                                bannerUrl = remoteLayout.bannerUrl,
                            )
                            CmsRepository.persistLocally(cleanHandle)
                        }
                    }
                }
            }
            withContext(Dispatchers.Main) {
                onComplete?.invoke(remoteLayout)
            }
        }
    }

    private fun syncLayoutWithBackend() {
        val current = currentStore ?: return
        scope.launch {
            runCatching {
                val blocksJson = json.encodeToString(current.blocks)
                MarketplaceGraphQLClient.updateStoreLayout(current.storeHandle, blocksJson)
            }
        }
    }

    fun updateBlocks(newBlocks: List<StorefrontBlock>) {
        currentStore = currentStore?.copy(blocks = newBlocks)
        syncLayoutWithBackend()
    }

    fun toggleBlockVisibility(blockId: String) {
        val current = currentStore ?: return
        val updated = current.blocks.map { block ->
            if (block.id == blockId) {
                when (block) {
                    is HeroCarouselBlock -> block.copy(isVisible = !block.isVisible)
                    is HotDealsBlock -> block.copy(isVisible = !block.isVisible)
                    is ProductGrid2ColBlock -> block.copy(isVisible = !block.isVisible)
                    is InfiniteMarqueeBlock -> block.copy(isVisible = !block.isVisible)
                    is CouponScratchBlock -> block.copy(isVisible = !block.isVisible)
                    is CustomerReviewsWallBlock -> block.copy(isVisible = !block.isVisible)
                    is FAQAccordionBlock -> block.copy(isVisible = !block.isVisible)
                    is StoreHeaderCardBlock -> block.copy(isVisible = !block.isVisible)
                    is TrustBadgesBlock -> block.copy(isVisible = !block.isVisible)
                    is DailyFlashSaleBlock -> block.copy(isVisible = !block.isVisible)
                    is LiveAnnouncementTickerBlock -> block.copy(isVisible = !block.isVisible)
                    else -> block
                }
            } else block
        }
        currentStore = current.copy(blocks = updated)
        syncLayoutWithBackend()
    }

    fun moveBlock(fromIndex: Int, toIndex: Int) {
        val current = currentStore ?: return
        if (fromIndex !in current.blocks.indices || toIndex !in current.blocks.indices) return
        val list = current.blocks.toMutableList()
        val item = list.removeAt(fromIndex)
        list.add(toIndex, item)
        currentStore = current.copy(blocks = list)
        syncLayoutWithBackend()
    }

    fun addBlock(block: StorefrontBlock) {
        val current = currentStore ?: return
        currentStore = current.copy(blocks = current.blocks + block)
        syncLayoutWithBackend()
    }

    fun removeBlock(blockId: String) {
        val current = currentStore ?: return
        currentStore = current.copy(blocks = current.blocks.filter { it.id != blockId })
        syncLayoutWithBackend()
    }

    fun updateStoreCard(
        name: String,
        handle: String,
        bio: String,
        bannerUrl: String = "",
        avatarUrl: String = "",
    ) {
        val current = currentStore ?: return
        currentStore = current.copy(
            storeName = name,
            storeHandle = handle,
            storeBio = bio,
            bannerUrl = bannerUrl.ifEmpty { current.bannerUrl },
            avatarUrl = avatarUrl.ifEmpty { current.avatarUrl },
        )
    }

    fun addProduct(product: MarketplaceProduct) {
        storeProducts = listOf(product) + storeProducts
        currentStore = currentStore?.copy(productCount = storeProducts.size)
    }

    fun deleteProduct(productId: String) {
        storeProducts = storeProducts.filter { it.id != productId }
        currentStore = currentStore?.copy(productCount = storeProducts.size)
    }

    fun updateOrderStatus(orderId: String, newStatus: OrderFulfillmentStatus) {
        merchantOrders = merchantOrders.map { order ->
            if (order.id == orderId) order.copy(status = newStatus) else order
        }
    }

}
