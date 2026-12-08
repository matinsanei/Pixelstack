package cloud.artemify.mobile.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.content.Intent
import android.net.Uri
import cloud.artemify.mobile.data.CmsActionType
import cloud.artemify.mobile.data.CmsRepository
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.data.ShopCartManager
import cloud.artemify.mobile.data.StorefrontLayout
import cloud.artemify.mobile.ui.storefront.InstagramStoreHeader
import cloud.artemify.mobile.ui.storefront.ShopAboutScreen
import cloud.artemify.mobile.ui.storefront.ShopBottomNav
import cloud.artemify.mobile.ui.storefront.ShopCartSheet
import cloud.artemify.mobile.ui.storefront.ShopSearchScreen
import cloud.artemify.mobile.ui.storefront.SingleProductScreen
import cloud.artemify.mobile.ui.storefront.blocks.CmsBlockRenderer
import cloud.artemify.mobile.ui.storefront.rememberShopColors

/**
 * StorefrontStageScreen — The Live Marketplace Storefront Stage.
 * Features: BackHandler, Single Product View (no bottom nav), In-Shop 3-slot nav,
 * Zero emojis, clean theme-reactive borders and palette.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StorefrontStageScreen(
    store: StorefrontLayout,
    isOwner: Boolean = true,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    onBack: () -> Unit = {},
    onOpenStudio: () -> Unit = {},
    onProductClick: (MarketplaceProduct) -> Unit = {},
) {
    val colors = rememberShopColors()
    val context = LocalContext.current
    var activeTab by remember { mutableStateOf("home") } // home | search | about
    var inspectingProduct by remember { mutableStateOf<MarketplaceProduct?>(null) }
    var showCartSheet by remember { mutableStateOf(false) }

    LaunchedEffect(store.storeHandle) {
        CmsRepository.restoreLocally(store.storeHandle)
    }

    val blocks = CmsRepository.activePage?.blocks?.ifEmpty { CmsRepository.defaultInitialBlocks }
        ?: CmsRepository.defaultInitialBlocks

    // ── Dedicated BackHandler — No abrupt exit to home feed ─────────
    BackHandler(enabled = true) {
        when {
            showCartSheet -> showCartSheet = false
            inspectingProduct != null -> inspectingProduct = null
            activeTab != "home" -> activeTab = "home"
            else -> onBack() // Cleanly exits shop and returns to profile!
        }
    }

    // ── 1. Single Product View (No Mobile Bottom Navigation) ────────
    if (inspectingProduct != null) {
        SingleProductScreen(
            product = inspectingProduct!!,
            onBack = { inspectingProduct = null },
            onOpenCart = { showCartSheet = true },
            colors = colors,
        )
        if (showCartSheet) {
            ShopCartSheet(
                onDismiss = { showCartSheet = false },
                onCheckout = {},
                colors = colors,
            )
        }
        return // Returns immediately, so bottom navigation is NOT displayed!
    }

    // ── 2. Storefront Main Canvas (With In-Shop Bottom Navigation) ──
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.background)
            .statusBarsPadding(),
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // ── Clean Top Bar (ZERO EMOJIS) ─────────────────────────
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        top = 6.dp,
                        start = 14.dp,
                        end = 14.dp,
                        bottom = 8.dp,
                    ),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                            .clickable {
                                if (activeTab != "home") {
                                    activeTab = "home"
                                } else {
                                    onBack()
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("‹", fontSize = 22.sp, color = colors.textPrimary, fontWeight = FontWeight.Bold)
                    }

                    Spacer(Modifier.width(10.dp))

                    Text(
                        text = store.storeName,
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = colors.textPrimary,
                    )
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    // Bag Icon with Badge
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                            .clickable { showCartSheet = true },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.store,
                            contentDescription = "Bag",
                            tint = colors.textPrimary,
                            modifier = Modifier.size(16.dp),
                        )
                        if (ShopCartManager.totalCount > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(colors.accent),
                            )
                        }
                    }

                    // Single Store Settings Button in Top Bar (if owner)
                    if (isOwner) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(colors.surface)
                                .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                                .clickable { onOpenStudio() }
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = ArtaIcons.settings,
                                    contentDescription = "Settings",
                                    tint = colors.textPrimary,
                                    modifier = Modifier.size(14.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("Settings", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = colors.textPrimary)
                            }
                        }
                    }
                }
            }

            // ── Active Tab Content ──────────────────────────────────
            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (activeTab) {
                    "search" -> {
                        ShopSearchScreen(
                            onProductClick = { prod ->
                                inspectingProduct = prod
                                onProductClick(prod)
                            },
                            colors = colors,
                        )
                    }
                    "about" -> {
                        ShopAboutScreen(
                            store = store,
                            colors = colors,
                        )
                    }
                    else -> {
                        // Home: Clean Header + CMS Blocks Stream
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(
                                bottom = 112.dp,
                                start = 14.dp,
                                end = 14.dp,
                            ),
                            verticalArrangement = Arrangement.spacedBy(16.dp),
                        ) {
                            item {
                                InstagramStoreHeader(
                                    store = store,
                                    isOwner = isOwner,
                                    colors = colors,
                                )
                            }

                            items(
                                items = blocks.filter { it.isVisible },
                                key = { it.id },
                                contentType = { it.type.name },
                            ) { block ->
                                CmsBlockRenderer(
                                    block = block,
                                    onProductClick = { prod ->
                                        inspectingProduct = prod
                                        onProductClick(prod)
                                    },
                                    onActionClick = { slug ->
                                        when (block.actionType) {
                                            CmsActionType.NAVIGATE_PAGE -> {
                                                val target = block.effectiveTarget().ifBlank { slug }
                                                when (target) {
                                                    "search" -> activeTab = "search"
                                                    "about", "manifesto" -> activeTab = "about"
                                                    else -> {
                                                        val found = CmsRepository.pages.find { it.slug == target || it.id == target }
                                                        if (found != null) {
                                                            CmsRepository.activePageId = found.id
                                                        }
                                                    }
                                                }
                                            }
                                            CmsActionType.OPEN_PRODUCT -> {
                                                val target = block.effectiveTarget().ifBlank { slug }
                                                val prods = cloud.artemify.mobile.data.StorefrontRepository.storeProducts
                                                val found = prods.find { it.id == target } ?: prods.firstOrNull()
                                                if (found != null) {
                                                    inspectingProduct = found
                                                    onProductClick(found)
                                                }
                                            }
                                            CmsActionType.OPEN_CART -> {
                                                showCartSheet = true
                                            }
                                            CmsActionType.OPEN_SEARCH, CmsActionType.FILTER_CATEGORY -> {
                                                activeTab = "search"
                                            }
                                            CmsActionType.OPEN_URL -> {
                                                val url = block.effectiveTarget().ifBlank { slug }
                                                try {
                                                    val raw = if (url.startsWith("http://") || url.startsWith("https://")) url else "https://$url"
                                                    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(raw))
                                                    context.startActivity(intent)
                                                } catch (_: Exception) {}
                                            }
                                            CmsActionType.OPEN_CHAT -> {
                                                // Handled when store chat route is wired
                                            }
                                        }
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }

        // ── In-Shop 3-Item Bottom Navigation Bar ────────────────────
        ShopBottomNav(
            activeTab = activeTab,
            onSelectTab = { activeTab = it },
            onExitShop = onBack, // Exits shop and returns directly to Artemify profile!
            onOpenCart = { showCartSheet = true },
            colors = colors,
            modifier = Modifier.align(Alignment.BottomCenter),
        )

        // ── Shopping Bag / Cart Sheet ───────────────────────────────
        if (showCartSheet) {
            ShopCartSheet(
                onDismiss = { showCartSheet = false },
                onCheckout = {},
                colors = colors,
            )
        }
    }
}
