package cloud.artemify.mobile.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.CouponScratchBlock
import cloud.artemify.mobile.data.CreatorBioCardBlock
import cloud.artemify.mobile.data.DailyFlashSaleBlock
import cloud.artemify.mobile.data.FAQAccordionBlock
import cloud.artemify.mobile.data.HeroCarouselBlock
import cloud.artemify.mobile.data.HotDealsBlock
import cloud.artemify.mobile.data.InfiniteMarqueeBlock
import cloud.artemify.mobile.data.LiveAnnouncementTickerBlock
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.data.ProductCarouselBlock
import cloud.artemify.mobile.data.ProductGrid2ColBlock
import cloud.artemify.mobile.data.ShippingPolicyCardBlock
import cloud.artemify.mobile.data.StoreHeaderCardBlock
import cloud.artemify.mobile.data.StorefrontBlock
import cloud.artemify.mobile.data.TrustBadgesBlock
import cloud.artemify.mobile.data.CustomerReviewsWallBlock
import cloud.artemify.mobile.data.CategoryPillSliderBlock
import cloud.artemify.mobile.data.CountdownHeroBlock
import cloud.artemify.mobile.data.NewsletterGlassBlock
import cloud.artemify.mobile.data.StoryCirclesBlock
import cloud.artemify.mobile.data.WholesaleB2BInquiryBlock

/**
 * DynamicBlockRenderer — Master Server-Driven UI (SDUI) Renderer.
 * Dispatches any StorefrontBlock to its native, high-performance Compose component.
 */
@Composable
fun DynamicBlockRenderer(
    block: StorefrontBlock,
    onProductClick: (MarketplaceProduct) -> Unit = {},
    onActionClick: (String) -> Unit = {},
) {
    if (!block.isVisible) return

    val arta = LocalArta.current
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    when (block) {
        // ── 1. Store Header Card ────────────────────────────────────────────
        is StoreHeaderCardBlock -> {
            RenderStoreHeaderCard(block, onActionClick)
        }

        // ── 2. Live Announcement Ticker ─────────────────────────────────────
        is LiveAnnouncementTickerBlock -> {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(
                        Brush.horizontalGradient(
                            listOf(Color(0xFFFF2A85).copy(alpha = 0.20f), Color(0xFF7C4DFF).copy(alpha = 0.20f)),
                        ),
                    )
                    .border(1.dp, Color(0xFFFF2A85).copy(alpha = 0.50f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(text = "📢", fontSize = 14.sp)
                Spacer(Modifier.width(8.dp))
                Text(
                    text = block.message,
                    style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.Medium, fontSize = 12.sp),
                    color = arta.textPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        // ── 3. Hero Carousel (ReactBits 3D Tilt Carousel) ───────────────────
        is HeroCarouselBlock -> {
            if (block.slides.isNotEmpty()) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    ReactBitsCarousel(
                        items = block.slides,
                        height = 220.dp,
                        baseWidth = 320.dp,
                        effect = CarouselEffect.TILT,
                        autoplay = true,
                        autoplayDelay = 3500L,
                        onItemClick = { slide -> onActionClick(slide.targetSlug) },
                    ) { slide, isSelected ->
                        SpotlightCard(
                            modifier = Modifier.fillMaxSize(),
                            shape = RoundedCornerShape(20.dp),
                            backgroundColor = Color(0xFF0F081E),
                            spotlightColor = Color(0x66FF2A85),
                            spotlightBorderColor = Color(0xFF00E5FF),
                            borderWidth = 1.dp,
                            borderColor = Color(0x33FFFFFF),
                        ) {
                            AsyncImage(
                                model = slide.imageUrl,
                                contentDescription = slide.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize(),
                            )
                            // Scrim + Gradient Overlay
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(Color.Transparent, Color(0x99000000), Color(0xF0080414)),
                                        ),
                                    ),
                            )
                            // Slide Content
                            Column(
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(16.dp),
                            ) {
                                Text(
                                    text = slide.title,
                                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = Color.White,
                                )
                                Text(
                                    text = slide.subtitle,
                                    style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                                    color = Color(0xFFE0E0E0),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Spacer(Modifier.height(8.dp))
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(Color(0xFFFF2A85))
                                        .padding(horizontal = 12.dp, vertical = 5.dp),
                                ) {
                                    Text(
                                        text = slide.ctaText,
                                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = Color.White,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // ── 4. Countdown Hero ───────────────────────────────────────────────
        is CountdownHeroBlock -> {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(180.dp)
                    .padding(horizontal = 12.dp)
                    .clip(RoundedCornerShape(18.dp)),
            ) {
                AsyncImage(
                    model = block.backgroundImageUrl,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0x990A0618)),
                )
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = block.title,
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = Color.White,
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CountdownUnit(number = "04", label = "Days")
                        CountdownUnit(number = "12", label = "Hours")
                        CountdownUnit(number = "38", label = "Mins")
                        CountdownUnit(number = "49", label = "Secs")
                    }
                }
            }
        }

        // ── 5. Hot Deals Block ──────────────────────────────────────────────
        is HotDealsBlock -> {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(text = "🔥", fontSize = 16.sp)
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = block.title,
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xFFFF2A85).copy(alpha = 0.20f))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = "Ends in 03:42:19",
                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 10.sp),
                        color = Color(0xFFFF2A85),
                    )
                }
            }
        }

        // ── 6. Daily Flash Sale ─────────────────────────────────────────────
        is DailyFlashSaleBlock -> {
            block.product?.let { prod ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (arta.isDark) Color(0xFF1E152B) else Color(0xFFF7F2FA))
                        .border(1.dp, Color(0xFFFF2A85).copy(0.3f), RoundedCornerShape(16.dp))
                        .padding(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = block.title,
                            style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold),
                            color = Color(0xFFFF2A85),
                        )
                        Text(
                            text = "${block.claimedPercent}% claimed",
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = arta.textHandle,
                        )
                    }
                    Spacer(Modifier.height(6.dp))
                    LinearProgressIndicator(
                        progress = { block.claimedPercent / 100f },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(3.dp)),
                        color = Color(0xFFFF2A85),
                        trackColor = arta.surfaceMuted,
                    )
                }
            }
        }

        // ── 7. Infinite Marquee Block ───────────────────────────────────────
        is InfiniteMarqueeBlock -> {
            val marqueeText = block.texts.joinToString("   ✦   ") + "   ✦   "
            val transition = rememberInfiniteTransition(label = "marquee")
            val xOffset by transition.animateFloat(
                initialValue = 0f,
                targetValue = -300f,
                animationSpec = infiniteRepeatable(
                    animation = tween(12000, easing = LinearEasing),
                    repeatMode = RepeatMode.Restart,
                ),
                label = "xOffset",
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(34.dp)
                    .background(if (arta.isDark) Color(0xFF170D28) else Color(0xFFF0EBF8))
                    .border(
                        width = 1.dp,
                        brush = Brush.horizontalGradient(listOf(Color(0xFFFF2A85), Color(0xFF7C4DFF))),
                        shape = androidx.compose.ui.graphics.RectangleShape,
                    ),
                contentAlignment = Alignment.CenterStart,
            ) {
                Text(
                    text = marqueeText + marqueeText,
                    style = ArtaTypography.labelSmall.copy(
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        fontSize = 11.sp,
                    ),
                    color = if (arta.isDark) Color(0xFFF48FB1) else Color(0xFF7C4DFF),
                    maxLines = 1,
                    modifier = Modifier.offset { IntOffset(xOffset.toInt(), 0) },
                )
            }
        }

        // ── 8. Category Pill Slider ─────────────────────────────────────────
        is CategoryPillSliderBlock -> {
            var selected by remember { mutableStateOf(block.categories.firstOrNull() ?: "") }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                block.categories.forEach { cat ->
                    val isCatSelected = cat == selected
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(
                                if (isCatSelected) arta.accent else arta.surfaceMuted,
                            )
                            .border(
                                1.dp,
                                if (isCatSelected) arta.accent else arta.border,
                                RoundedCornerShape(50),
                            )
                            .clickable { selected = cat }
                            .padding(horizontal = 14.dp, vertical = 6.dp),
                    ) {
                        Text(
                            text = cat,
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Medium),
                            color = if (isCatSelected) Color.White else arta.textPrimary,
                        )
                    }
                }
            }
        }

        // ── 9. Product Grid 2-Column ────────────────────────────────────────
        is ProductGrid2ColBlock -> {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (block.title.isNotEmpty()) {
                    Text(
                        text = block.title,
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                    )
                }
                val chunked = block.products.chunked(2)
                for (pair in chunked) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        for (prod in pair) {
                            StorefrontProductCard(
                                product = prod,
                                modifier = Modifier.weight(1f),
                                onClick = { onProductClick(prod) },
                            )
                        }
                        if (pair.size == 1) {
                            Box(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        // ── 10. Interactive Coupon Scratch Block ─────────────────────────────
        is CouponScratchBlock -> {
            var isCopied by remember { mutableStateOf(false) }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(
                        Brush.horizontalGradient(
                            listOf(Color(0xFF2C1645), Color(0xFF160927)),
                        ),
                    )
                    .border(
                        1.2.dp,
                        Brush.horizontalGradient(listOf(Color(0xFFFF2A85), Color(0xFF7C4DFF))),
                        RoundedCornerShape(16.dp),
                    )
                    .padding(14.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = block.discountDescription,
                            style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            color = Color.White,
                        )
                        Text(
                            text = block.minSpendFormatted,
                            style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                            color = Color(0xFFCE93D8),
                        )
                    }

                    // Copy Coupon Pill
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(10.dp))
                            .background(if (isCopied) Color(0xFF00E676) else Color(0xFFFF2A85))
                            .clickable {
                                clipboard.setText(AnnotatedString(block.code))
                                isCopied = true
                                android.widget.Toast.makeText(context, "Promo code copied!", android.widget.Toast.LENGTH_SHORT).show()
                            }
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Text(
                            text = if (isCopied) "Copied ✓" else block.code,
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = Color.White,
                        )
                    }
                }
            }
        }

        // ── 11. Trust Badges ────────────────────────────────────────────────
        is TrustBadgesBlock -> {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                block.badges.take(4).forEach { badge ->
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.weight(1f),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(arta.surfaceMuted),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(text = "🛡️", fontSize = 14.sp)
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = badge,
                            style = ArtaTypography.labelSmall.copy(fontSize = 10.sp),
                            color = arta.textHandle,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        // ── 12. Customer Reviews Wall ───────────────────────────────────────
        is CustomerReviewsWallBlock -> {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "Verified Buyer Reviews",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    block.reviews.forEach { rev ->
                        Column(
                            modifier = Modifier
                                .width(220.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(arta.surfaceMuted)
                                .border(1.dp, arta.border, RoundedCornerShape(14.dp))
                                .padding(12.dp),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = rev.author,
                                    style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = arta.textPrimary,
                                )
                                Text(
                                    text = "★★★★★".take(rev.rating),
                                    color = Color(0xFFFFB300),
                                    fontSize = 10.sp,
                                )
                            }
                            Spacer(Modifier.height(6.dp))
                            Text(
                                text = rev.comment,
                                style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                                color = arta.textHandle,
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        // ── 13. FAQ Accordion Block ─────────────────────────────────────────
        is FAQAccordionBlock -> {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Text(
                    text = "Frequently Asked Questions",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                )
                block.faqs.forEach { faq ->
                    var expanded by remember { mutableStateOf(false) }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(arta.surfaceMuted)
                            .clickable { expanded = !expanded }
                            .padding(12.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = faq.question,
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = arta.textPrimary,
                                modifier = Modifier.weight(1f),
                            )
                            Text(
                                text = if (expanded) "▲" else "▼",
                                color = arta.textHandle,
                                fontSize = 10.sp,
                            )
                        }
                        AnimatedVisibility(visible = expanded) {
                            Text(
                                text = faq.answer,
                                style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                                color = arta.textHandle,
                                modifier = Modifier.padding(top = 8.dp),
                            )
                        }
                    }
                }
            }
        }

        // ── 14. Creator Bio Note ────────────────────────────────────────────
        is CreatorBioCardBlock -> {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(
                        Brush.linearGradient(
                            listOf(Color(0xFF1E1133), Color(0xFF0F081C)),
                        ),
                    )
                    .border(1.dp, Color(0xFF7C4DFF).copy(0.3f), RoundedCornerShape(16.dp))
                    .padding(16.dp),
            ) {
                Text(
                    text = "Note from Store Owner:",
                    style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                    color = Color(0xFFFF80AB),
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "« ${block.quote} »",
                    style = ArtaTypography.bodySmall.copy(fontSize = 12.sp, fontStyle = androidx.compose.ui.text.font.FontStyle.Italic),
                    color = Color.White,
                )
                Spacer(Modifier.height(8.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                ) {
                    Text(
                        text = "— ${block.creatorName} (${block.signatureText})",
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.sp),
                        color = Color(0xFFB388FF),
                    )
                }
            }
        }

        else -> {
            // Generic Fallback Container for other block schemas
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(arta.surfaceMuted)
                    .padding(12.dp),
            ) {
                Text(
                    text = "✦ [${block.blockType.uppercase().replace("_", " ")}]",
                    style = ArtaTypography.labelSmall.copy(color = arta.textHandle),
                )
            }
        }
    }
}

@Composable
private fun RenderStoreHeaderCard(
    block: StoreHeaderCardBlock,
    onActionClick: (String) -> Unit,
) {
    val arta = LocalArta.current
    val cardShape = RoundedCornerShape(22.dp)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp)
            .clip(cardShape)
            .background(arta.cardSurface)
            .border(1.dp, arta.border, cardShape),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Banner (120dp height)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(115.dp)
                    .background(Color(0xFF201636)),
            ) {
                if (block.bannerUrl.isNotEmpty()) {
                    AsyncImage(
                        model = block.bannerUrl,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                }
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Transparent, Color(0x66000000)),
                            ),
                        ),
                )
            }

            // Avatar + Info
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .offset(y = (-30).dp),
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    // Avatar with verified badge
                    Box {
                        AsyncImage(
                            model = block.avatarUrl,
                            contentDescription = block.storeName,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(64.dp)
                                .clip(CircleShape)
                                .border(2.5.dp, arta.cardSurface, CircleShape),
                        )
                        if (block.isVerified) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .size(18.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF00E5FF))
                                    .border(1.5.dp, arta.cardSurface, CircleShape),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("✓", fontSize = 9.sp, color = Color.Black, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    // Contact / Follow store action
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color(0xFFFF2A85))
                                .clickable { onActionClick("follow") }
                                .padding(horizontal = 14.dp, vertical = 7.dp),
                        ) {
                            Text(
                                text = "Follow",
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = Color.White,
                            )
                        }
                    }
                }

                // Name and Handle
                Column(modifier = Modifier.offset(y = (-20).dp)) {
                    Text(
                        text = block.storeName,
                        style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                    )
                    Text(
                        text = "@${block.handle}",
                        style = ArtaTypography.labelSmall.copy(fontSize = 12.sp),
                        color = Color(0xFFFF80AB),
                    )
                    if (block.bio.isNotEmpty()) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = block.bio,
                            style = ArtaTypography.bodySmall.copy(fontSize = 12.sp),
                            color = arta.textHandle,
                            maxLines = 3,
                        )
                    }

                    Spacer(Modifier.height(10.dp))

                    // Store Stats Pill Bar
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(arta.surfaceMuted)
                            .padding(vertical = 8.dp, horizontal = 12.dp),
                        horizontalArrangement = Arrangement.SpaceAround,
                    ) {
                        StoreStatItem(label = "Rating", value = "★ ${block.ratingAvg}")
                        StoreStatItem(label = "Orders", value = "${block.salesCount}")
                        StoreStatItem(label = "Shipping", value = "Express")
                    }
                }
            }
        }
    }
}

@Composable
private fun StoreStatItem(label: String, value: String) {
    val arta = LocalArta.current
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = value,
            style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
            color = arta.textPrimary,
        )
        Text(
            text = label,
            style = ArtaTypography.labelSmall.copy(fontSize = 10.sp),
            color = arta.textHandle,
        )
    }
}

@Composable
private fun CountdownUnit(number: String, label: String) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(Color(0x66000000))
            .border(1.dp, Color(0x33FFFFFF), RoundedCornerShape(8.dp))
            .padding(horizontal = 8.dp, vertical = 4.dp),
    ) {
        Text(
            text = number,
            style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = Color(0xFFFF80AB),
        )
        Text(
            text = label,
            style = ArtaTypography.labelSmall.copy(fontSize = 9.sp),
            color = Color.White,
        )
    }
}

@Composable
private fun StorefrontProductCard(
    product: MarketplaceProduct,
    modifier: Modifier = Modifier,
    onClick: () -> Unit = {},
) {
    val arta = LocalArta.current
    val cardShape = RoundedCornerShape(16.dp)

    // ReactBits SpotlightCard — dynamic pointer-following specular spotlight & illuminated borders
    SpotlightCard(
        modifier = modifier,
        shape = cardShape,
        backgroundColor = if (arta.isDark) Color(0xFF140D24) else arta.surfaceMuted,
        spotlightColor = Color(0x5500E5FF),
        spotlightBorderColor = Color(0xFFFF2A85),
        borderWidth = 1.dp,
        borderColor = arta.border,
        onClick = onClick,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(1f)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF1E1E24)),
            ) {
                AsyncImage(
                    model = product.imageUrl,
                    contentDescription = product.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
                product.discountPercent?.let { discount ->
                    Box(
                        modifier = Modifier
                            .padding(6.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(Color(0xFFFF2A85))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                            .align(Alignment.TopStart),
                    ) {
                        Text(
                            text = "$discount%",
                            color = Color.White,
                            style = ArtaTypography.labelSmall.copy(
                                fontWeight = FontWeight.Bold,
                                fontSize = 10.sp,
                            ),
                        )
                    }
                }
            }

            Spacer(Modifier.height(6.dp))
            Text(
                text = product.title,
                style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                color = arta.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = product.priceFormatted,
                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, color = Color(0xFFFF2A85)),
            )
        }
    }
}
