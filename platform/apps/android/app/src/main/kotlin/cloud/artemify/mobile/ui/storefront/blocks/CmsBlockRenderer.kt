package cloud.artemify.mobile.ui.storefront.blocks

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.data.CmsBlockType
import cloud.artemify.mobile.data.MarketplaceProduct

@Composable
fun CmsBlockRenderer(
    block: CmsBlock,
    onProductClick: (MarketplaceProduct) -> Unit,
    onActionClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (!block.isVisible) return

    when (block.type) {
        CmsBlockType.HERO_SLIDER -> HeroSliderBlockView(
            block = block,
            onActionClick = onActionClick,
            modifier = modifier,
        )
        CmsBlockType.ANNOUNCEMENT_TICKER -> AnnouncementTickerBlockView(
            block = block,
            onActionClick = onActionClick,
            modifier = modifier,
        )
        CmsBlockType.FEATURED_PRODUCTS -> FeaturedProductsBlockView(
            block = block,
            onProductClick = onProductClick,
            modifier = modifier,
        )
        CmsBlockType.CATEGORY_GRID -> CategoryGridBlockView(
            block = block,
            onActionClick = onActionClick,
            modifier = modifier,
        )
        CmsBlockType.PROMO_BANNER -> CampaignBannerBlockView(
            block = block,
            onActionClick = onActionClick,
            modifier = modifier,
        )
        CmsBlockType.VIDEO_REEL -> VideoReelBlockView(
            block = block,
            onActionClick = onActionClick,
            modifier = modifier,
        )
        CmsBlockType.BRAND_STORY -> BrandStoryBlockView(
            block = block,
            onActionClick = onActionClick,
            modifier = modifier,
        )
    }
}
