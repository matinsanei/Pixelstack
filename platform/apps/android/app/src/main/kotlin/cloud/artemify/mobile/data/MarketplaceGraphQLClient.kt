package cloud.artemify.mobile.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.add
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

/**
 * MarketplaceGraphQLClient — High-performance Network Client connecting
 * Artemify Android to the Saleor-Rust Unified Marketplace & SDUI Engine.
 */
object MarketplaceGraphQLClient {
    private const val GRAPHQL_ENDPOINT = "https://api.artemify.cloud/graphql"
    private val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()

    private val httpClient = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .build()

    private val jsonParser = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    private fun JsonElement?.cleanString(): String? {
        if (this == null || this is JsonNull) return null
        val c = runCatching { this.jsonPrimitive.content }.getOrNull()
        return if (c == null || c == "null" || c.isBlank()) null else c
    }

    /**
     * Executes a raw GraphQL query or mutation against Saleor-Rust.
     */
    suspend fun execute(
        query: String,
        variables: JsonObject = buildJsonObject {},
    ): JsonObject? = withContext(Dispatchers.IO) {
        try {
            val payload = buildJsonObject {
                put("query", query)
                put("variables", variables)
            }.toString()

            val requestBuilder = Request.Builder()
                .url(GRAPHQL_ENDPOINT)
                .post(payload.toRequestBody(JSON_MEDIA_TYPE))
                .header("Content-Type", "application/json")

            // Attach bearer token if authenticated
            AppGraph.api.bearerToken?.let { token ->
                requestBuilder.header("Authorization", "Bearer $token")
            }

            httpClient.newCall(requestBuilder.build()).execute().use { response ->
                if (!response.isSuccessful) return@withContext null

                val bodyString = response.body?.string() ?: return@withContext null
                val root = jsonParser.parseToJsonElement(bodyString).jsonObject
                root["data"]?.jsonObject
            }
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Fetch public storefront layout for any creator / vendor.
     */
    suspend fun fetchStorefrontLayout(vendorSlug: String): StorefrontLayout? {
        val query = """
            query GetStorefront(${"$"}slug: String!) {
              vendorBySlug(slug: ${"$"}slug) {
                id
                slug
                name
                bio
                logoUrl
                bannerUrl
                isVerified
              }
              storefrontLayout(vendorSlug: ${"$"}slug) {
                id
                vendorId
                vendorSlug
                blocks
                themeTokens
                isPublished
                version
              }
            }
        """.trimIndent()

        val data = execute(query, buildJsonObject { put("slug", vendorSlug) }) ?: return null
        val vendorObj = data["vendorBySlug"]?.jsonObject
        val layoutObj = data["storefrontLayout"]?.jsonObject

        if (vendorObj == null && layoutObj == null) return null

        val themeTokensObj = when (val tt = layoutObj?.get("themeTokens")) {
            is JsonObject -> tt
            is JsonPrimitive -> runCatching { jsonParser.parseToJsonElement(tt.content).jsonObject }.getOrNull()
            else -> null
        }

        val vName = vendorObj?.get("name").cleanString()
            ?: themeTokensObj?.get("storeName").cleanString()
            ?: vendorSlug
        val vBio = vendorObj?.get("bio").cleanString()
            ?: themeTokensObj?.get("storeBio").cleanString()
            ?: ""
        val rawLogo = vendorObj?.get("logoUrl").cleanString()
            ?: themeTokensObj?.get("avatarUrl").cleanString()
            ?: ""
        val rawBanner = vendorObj?.get("bannerUrl").cleanString()
            ?: themeTokensObj?.get("bannerUrl").cleanString()
            ?: ""
        val vLogo = rawLogo.replace("/hub-private/", "/hub-media/")
        val vBanner = rawBanner.replace("/hub-private/", "/hub-media/")
        val vId = vendorObj?.get("id").cleanString()
            ?: layoutObj?.get("vendorId").cleanString()
            ?: "vendor-$vendorSlug"
        val layoutId = layoutObj?.get("id").cleanString() ?: "store-$vendorSlug"
        val isVer = vendorObj?.get("isVerified").cleanString()?.toBooleanStrictOrNull() ?: false

        val parsedCmsBlocks = parseCmsBlocks(layoutObj?.get("blocks"))

        return StorefrontLayout(
            id = layoutId,
            vendorId = vId,
            storeHandle = vendorSlug,
            storeName = vName,
            storeBio = vBio,
            avatarUrl = vLogo,
            bannerUrl = vBanner,
            isVerified = isVer,
            followerCount = 0,
            productCount = 0,
            blocks = emptyList(),
            cmsBlocks = parsedCmsBlocks,
        )
    }

    /**
     * Parses raw JSON blocks (either Array or encoded string) into strongly-typed CmsBlock models.
     */
    fun parseCmsBlocks(element: JsonElement?): List<CmsBlock> {
        if (element == null || element is JsonNull) return emptyList()

        val jsonArray = when (element) {
            is JsonArray -> element
            is JsonPrimitive -> {
                runCatching {
                    val parsed = jsonParser.parseToJsonElement(element.content)
                    if (parsed is JsonArray) parsed else null
                }.getOrNull() ?: return emptyList()
            }
            else -> return emptyList()
        }

        return jsonArray.mapIndexedNotNull { index, item ->
            val obj = item as? JsonObject ?: return@mapIndexedNotNull null
            val typeStr = (obj["type"]?.cleanString() ?: "").uppercase()

            val blockType = when {
                typeStr.contains("HERO") || typeStr.contains("SLIDER") || typeStr.contains("CAROUSEL") -> CmsBlockType.HERO_SLIDER
                typeStr.contains("FEATURED") -> CmsBlockType.FEATURED_PRODUCTS
                typeStr.contains("ANNOUNCEMENT") || typeStr.contains("MARQUEE") || typeStr.contains("TICKER") -> CmsBlockType.ANNOUNCEMENT_TICKER
                typeStr.contains("PROMO") || typeStr.contains("CAMPAIGN") || typeStr.contains("BANNER") -> CmsBlockType.PROMO_BANNER
                typeStr.contains("CATEGORY") || typeStr.contains("COLLECTION") || typeStr.contains("GRID") || typeStr.contains("CHIPS") -> CmsBlockType.CATEGORY_GRID
                typeStr.contains("VIDEO") || typeStr.contains("REEL") -> CmsBlockType.VIDEO_REEL
                typeStr.contains("STORY") || typeStr.contains("BRAND") -> CmsBlockType.BRAND_STORY
                else -> CmsBlockType.PROMO_BANNER
            }

            val title = obj["title"]?.cleanString()
                ?: obj["text"]?.cleanString()
                ?: (obj["items"] as? JsonArray)?.firstOrNull()?.cleanString()
                ?: ""
            val subtitle = obj["subtitle"]?.cleanString()
                ?: obj["content"]?.cleanString()
                ?: ""
            val rawMedia = obj["mediaUrl"]?.cleanString()
                ?: obj["media_url"]?.cleanString()
                ?: obj["image_url"]?.cleanString()
                ?: obj["cover_image"]?.cleanString()
                ?: ""
            val mediaUrl = rawMedia.replace("/hub-private/", "/hub-media/")

            val mediaUrlsList = mutableListOf<String>()
            obj["mediaUrls"]?.let { mu ->
                if (mu is JsonArray) {
                    for (u in mu) {
                        u.cleanString()?.let { mediaUrlsList.add(it.replace("/hub-private/", "/hub-media/")) }
                    }
                }
            }
            if (mediaUrlsList.isEmpty()) {
                obj["slides"]?.let { sl ->
                    if (sl is JsonArray) {
                        for (s in sl) {
                            val img = (s as? JsonObject)?.get("image_url")?.cleanString()
                                ?: (s as? JsonObject)?.get("imageUrl")?.cleanString()
                            img?.let { mediaUrlsList.add(it.replace("/hub-private/", "/hub-media/")) }
                        }
                    }
                }
            }
            if (mediaUrlsList.isEmpty() && mediaUrl.isNotBlank()) {
                mediaUrlsList.add(mediaUrl)
            }

            val videoUrl = obj["videoUrl"]?.cleanString() ?: obj["video_url"]?.cleanString()
            val targetSlug = obj["targetSlug"]?.cleanString()
                ?: obj["target_slug"]?.cleanString()
                ?: obj["link_action"]?.cleanString()
                ?: obj["action_url"]?.cleanString()
                ?: "shop"
            val ctaText = obj["ctaText"]?.cleanString() ?: obj["cta_text"]?.cleanString() ?: "Explore"
            val actionTarget = obj["actionTarget"]?.cleanString() ?: targetSlug
            val actionType = runCatching {
                CmsActionType.valueOf(obj["actionType"]?.cleanString() ?: "")
            }.getOrDefault(CmsActionType.NAVIGATE_PAGE)

            val id = obj["id"]?.cleanString() ?: "block-${blockType.name.lowercase()}-$index"
            val isVisible = runCatching { obj["isVisible"]?.jsonPrimitive?.booleanOrNull }.getOrNull()
                ?: runCatching { obj["is_visible"]?.jsonPrimitive?.booleanOrNull }.getOrNull()
                ?: true

            CmsBlock(
                id = id,
                type = blockType,
                title = title,
                subtitle = subtitle,
                mediaUrl = mediaUrl,
                mediaUrls = mediaUrlsList,
                videoUrl = videoUrl,
                targetSlug = targetSlug,
                ctaText = ctaText,
                isVisible = isVisible,
                actionType = actionType,
                actionTarget = actionTarget,
            )
        }
    }

    /**
     * Push live layout updates from In-App CMS Dynamic Zone to Saleor-Rust.
     */
    suspend fun updateStoreLayout(
        vendorSlug: String,
        blocksJson: String,
    ): Boolean {
        val parsedBlocks = runCatching {
            jsonParser.parseToJsonElement(blocksJson)
        }.getOrElse { buildJsonObject {} }

        return updateStoreLayout(
            vendorSlug = vendorSlug,
            vendorId = null,
            blocksJsonElement = parsedBlocks,
            themeTokensElement = null,
            isPublished = true,
        )
    }

    /**
     * Typed GraphQL mutation matching Saleor-Rust Marketplace SDUI schema.
     */
    suspend fun updateStoreLayout(
        vendorSlug: String,
        vendorId: String? = null,
        blocksJsonElement: kotlinx.serialization.json.JsonElement,
        themeTokensElement: kotlinx.serialization.json.JsonElement? = null,
        isPublished: Boolean = true,
    ): Boolean {
        val mutation = """
            mutation UpdateStoreLayout(${"$"}input: UpdateStoreLayoutInput!) {
              vendorUpdateStoreLayout(input: ${"$"}input) {
                layout {
                  id
                  version
                  isPublished
                  updatedAt
                }
                errors
              }
            }
        """.trimIndent()

        val inputObj = buildJsonObject {
            vendorId?.let { put("vendorId", it) }
            put("blocks", blocksJsonElement)
            themeTokensElement?.let { put("themeTokens", it) }
            put("isPublished", isPublished)
        }

        val data = execute(
            mutation,
            buildJsonObject {
                put("input", inputObj)
            },
        )

        val payload = data?.get("vendorUpdateStoreLayout")?.jsonObject
        val errors = payload?.get("errors")?.jsonArray
        val layout = payload?.get("layout")?.jsonObject
        if (errors != null && errors.isNotEmpty()) {
            android.util.Log.e("MarketplaceGQL", "vendorUpdateStoreLayout errors for $vendorSlug: $errors")
        } else if (layout != null) {
            android.util.Log.i("MarketplaceGQL", "vendorUpdateStoreLayout success for $vendorSlug (v${layout["version"]})")
        }
        return layout != null && (errors == null || errors.isEmpty())
    }

    /**
     * Register a new vendor and claim marketplace storefront stage.
     */
    suspend fun registerVendor(
        name: String,
        slug: String,
        bio: String,
        logoUrl: String? = null,
        bannerUrl: String? = null,
    ): JsonObject? {
        val mutation = """
            mutation RegisterVendor(${"$"}input: VendorRegisterInput!) {
              vendorRegister(input: ${"$"}input) {
                vendor {
                  id
                  userId
                  name
                  slug
                  bio
                  logoUrl
                  bannerUrl
                  isVerified
                }
                errors
              }
            }
        """.trimIndent()

        val data = execute(
            mutation,
            buildJsonObject {
                putJsonObject("input") {
                    put("name", name)
                    put("slug", slug)
                    if (bio.isNotBlank()) put("bio", bio)
                    if (!logoUrl.isNullOrBlank()) put("logoUrl", logoUrl)
                    if (!bannerUrl.isNullOrBlank()) put("bannerUrl", bannerUrl)
                }
            },
        )
        return data?.get("vendorRegister")?.jsonObject
    }

    /**
     * Search and list vendor products with live stock quantity from Saleor-Rust.
     */
    suspend fun fetchVendorProducts(
        vendorId: String? = null,
        category: String? = null,
        queryStr: String? = null,
        page: Int = 1,
    ): List<MarketplaceProduct> {
        val query = """
            query MarketplaceSearch(${"$"}vendorId: ID, ${"$"}category: String, ${"$"}query: String, ${"$"}page: Int) {
              marketplaceSearch(vendorId: ${"$"}vendorId, category: ${"$"}category, query: ${"$"}query, page: ${"$"}page) {
                items {
                  id
                  vendorId
                  title
                  slug
                  description
                  ratingAvg
                  salesCount
                  variants {
                    id
                    sku
                    name
                    priceAmount
                    currency
                    stockQuantity
                  }
                  media {
                    id
                    url
                    sortOrder
                  }
                }
                totalCount
              }
            }
        """.trimIndent()

        val data = execute(
            query,
            buildJsonObject {
                vendorId?.let { put("vendorId", it) }
                category?.let { put("category", it) }
                queryStr?.let { put("query", it) }
                put("page", page)
            },
        ) ?: return emptyList()

        val items = data["marketplaceSearch"]?.jsonObject?.get("items")?.jsonArray ?: return emptyList()

        return items.mapNotNull { itemElem ->
            runCatching {
                val obj = itemElem.jsonObject
                val id = obj["id"]?.jsonPrimitive?.content ?: ""
                val title = obj["title"]?.jsonPrimitive?.content ?: ""
                val desc = obj["description"]?.jsonPrimitive?.content ?: ""
                val variants = obj["variants"]?.jsonArray
                val firstVariant = variants?.firstOrNull()?.jsonObject
                val variantId = firstVariant?.get("id")?.jsonPrimitive?.content ?: ""
                val priceNum = firstVariant?.get("priceAmount")?.jsonPrimitive?.content ?: "0"
                val curr = firstVariant?.get("currency")?.jsonPrimitive?.content ?: "USD"
                val sku = firstVariant?.get("sku")?.jsonPrimitive?.content ?: ""
                val stock = firstVariant?.get("stockQuantity")?.jsonPrimitive?.content?.toIntOrNull() ?: 10
                val media = obj["media"]?.jsonArray
                val firstImg = media?.firstOrNull()?.jsonObject?.get("url")?.jsonPrimitive?.content ?: ""

                MarketplaceProduct(
                    id = id,
                    title = title,
                    priceFormatted = "$$priceNum",
                    imageUrl = firstImg,
                    vendorHandle = "",
                    vendorName = "",
                    discountPercent = 0,
                    description = desc,
                    stockQuantity = stock,
                    sku = sku,
                    currency = curr,
                    priceAmount = priceNum.toDoubleOrNull() ?: 0.0,
                    variantId = variantId,
                    category = "General",
                )
            }.getOrNull()
        }
    }

    /**
     * Create product with live variant & media in Saleor-Rust catalog.
     */
    suspend fun createProduct(
        vendorId: String,
        title: String,
        sku: String,
        priceAmount: String,
        currency: String = "USD",
        stockQuantity: Int = 10,
        description: String = "",
        mediaUrl: String? = null,
    ): MarketplaceProduct? {
        val mutation = """
            mutation ProductCreate(${"$"}input: MarketplaceProductCreateInput!) {
              productCreate(input: ${"$"}input) {
                product {
                  id
                  title
                  slug
                  description
                  variants {
                    id
                    sku
                    name
                    priceAmount
                    currency
                    stockQuantity
                  }
                  media {
                    id
                    url
                  }
                }
                errors
              }
            }
        """.trimIndent()

        val inputObj = buildJsonObject {
            put("vendorId", vendorId)
            put("title", title)
            put("sku", sku)
            put("priceAmount", priceAmount)
            put("currency", currency)
            put("stockQuantity", stockQuantity)
            if (description.isNotBlank()) put("description", description)
            if (!mediaUrl.isNullOrBlank()) {
                put("mediaUrls", buildJsonArray { add(JsonPrimitive(mediaUrl)) })
            }
        }

        val data = execute(mutation, buildJsonObject { put("input", inputObj) })
        val prodObj = data?.get("productCreate")?.jsonObject?.get("product")?.jsonObject ?: return null
        val id = prodObj["id"]?.jsonPrimitive?.content ?: ""
        val prodTitle = prodObj["title"]?.jsonPrimitive?.content ?: title
        val firstVariant = prodObj["variants"]?.jsonArray?.firstOrNull()?.jsonObject
        val variantId = firstVariant?.get("id")?.jsonPrimitive?.content ?: ""
        val price = firstVariant?.get("priceAmount")?.jsonPrimitive?.content ?: priceAmount
        val stock = firstVariant?.get("stockQuantity")?.jsonPrimitive?.content?.toIntOrNull() ?: stockQuantity
        val img = prodObj["media"]?.jsonArray?.firstOrNull()?.jsonObject?.get("url")?.jsonPrimitive?.content ?: (mediaUrl ?: "")

        return MarketplaceProduct(
            id = id,
            title = prodTitle,
            priceFormatted = "$$price",
            imageUrl = img,
            vendorHandle = "",
            description = description,
            stockQuantity = stock,
            sku = sku,
            currency = currency,
            priceAmount = price.toDoubleOrNull() ?: 0.0,
            variantId = variantId,
        )
    }

    /**
     * Update product stock quantity and pricing in Saleor-Rust.
     */
    suspend fun updateProductStock(
        productId: String,
        newStock: Int,
        title: String? = null,
        priceAmount: String? = null,
    ): Boolean {
        val mutation = """
            mutation ProductUpdate(${"$"}input: MarketplaceProductUpdateInput!) {
              productUpdate(input: ${"$"}input) {
                product {
                  id
                }
                errors
              }
            }
        """.trimIndent()

        val inputObj = buildJsonObject {
            put("id", productId)
            put("stockQuantity", newStock)
            title?.let { put("title", it) }
            priceAmount?.let { put("priceAmount", it) }
        }

        val data = execute(mutation, buildJsonObject { put("input", inputObj) })
        val errors = data?.get("productUpdate")?.jsonObject?.get("errors")?.jsonArray
        return errors == null || errors.isEmpty()
    }

    /**
     * Fetch real vendor sub-orders from Saleor-Rust.
     */
    suspend fun fetchVendorSubOrders(
        vendorId: String? = null,
        page: Int = 1,
    ): List<MerchantOrder> {
        val query = """
            query VendorSubOrders(${"$"}vendorId: ID, ${"$"}page: Int) {
              vendorSubOrders(vendorId: ${"$"}vendorId, page: ${"$"}page) {
                totalCount
                items {
                  id
                  orderId
                  totalAmount
                  currency
                  status
                  createdAt
                  items {
                    id
                    productTitle
                    quantity
                    unitPrice
                  }
                }
              }
            }
        """.trimIndent()

        val data = execute(query, buildJsonObject {
            vendorId?.let { put("vendorId", it) }
            put("page", page)
        }) ?: return emptyList()

        val items = data["vendorSubOrders"]?.jsonObject?.get("items")?.jsonArray ?: return emptyList()
        return items.mapNotNull { elem ->
            runCatching {
                val obj = elem.jsonObject
                val id = obj["id"]?.jsonPrimitive?.content ?: ""
                val total = obj["totalAmount"]?.jsonPrimitive?.content ?: "0"
                val curr = obj["currency"]?.jsonPrimitive?.content ?: "USD"
                val statusStr = obj["status"]?.jsonPrimitive?.content ?: "CONFIRMED"
                val dateStr = obj["createdAt"]?.jsonPrimitive?.content?.take(10) ?: "Today"
                val subItems = obj["items"]?.jsonArray
                val itemsSummary = subItems?.joinToString(", ") {
                    val title = it.jsonObject["productTitle"]?.jsonPrimitive?.content ?: "Item"
                    val qty = it.jsonObject["quantity"]?.jsonPrimitive?.content ?: "1"
                    "$title x$qty"
                } ?: "Store Order"

                val orderStatus = when {
                    statusStr.contains("DELIVERED", true) -> OrderFulfillmentStatus.DELIVERED
                    statusStr.contains("SHIPPED", true) -> OrderFulfillmentStatus.SHIPPED
                    statusStr.contains("PROCESSING", true) -> OrderFulfillmentStatus.PROCESSING
                    else -> OrderFulfillmentStatus.PENDING
                }

                MerchantOrder(
                    id = id,
                    customerName = "Customer #${id.takeLast(4)}",
                    customerHandle = "@buyer_${id.takeLast(4)}",
                    itemsSummary = itemsSummary,
                    totalAmountFormatted = "$$total $curr",
                    status = orderStatus,
                    orderDate = dateStr,
                )
            }.getOrNull()
        }
    }

    /**
     * Multi-vendor Atomic Checkout with Order Splitting in Saleor-Rust.
     */
    suspend fun checkoutCart(cartId: String): String? {
        val mutation = """
            mutation Checkout(${"$"}cartId: ID!) {
              cartCheckout(cartId: ${"$"}cartId) {
                parentOrderId
                subOrderCount
              }
            }
        """.trimIndent()

        val data = execute(mutation, buildJsonObject { put("cartId", cartId) })
        return data?.get("cartCheckout")?.jsonObject?.get("parentOrderId")?.jsonPrimitive?.content
    }
}
