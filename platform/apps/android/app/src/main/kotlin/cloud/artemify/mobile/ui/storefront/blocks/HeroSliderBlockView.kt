package cloud.artemify.mobile.ui.storefront.blocks

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage
import kotlinx.coroutines.launch

private data class HeroSlide(val title: String, val subtitle: String, val image: String, val cta: String)

private val MOCK_SLIDES = listOf(
    HeroSlide(
        title = "Porsche 911 GT3 RS Monolith",
        subtitle = "Bespoke carbon aerodynamic bodywork & track edition engineering",
        image = "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=1200&q=80",
        cta = "Explore Spec",
    ),
    HeroSlide(
        title = "CyberDeck Liquid Rig RTX 5090",
        subtitle = "Architectural custom watercooled battlestation with CNC titanium chassis",
        image = "https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=1200&q=80",
        cta = "View Setup",
    ),
    HeroSlide(
        title = "McLaren 720S Velocity Edition",
        subtitle = "Twin-turbocharged handcrafted engineering & aerodynamic carbon sculpture",
        image = "https://images.unsplash.com/photo-1621135802920-133df287f89c?w=1200&q=80",
        cta = "Inspect Piece",
    ),
    HeroSlide(
        title = "Obsidian Dual OLED Studio Rig",
        subtitle = "Satin acoustic minimalist workstation with artisan mechanical interfaces",
        image = "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=1200&q=80",
        cta = "Explore Setup",
    ),
    HeroSlide(
        title = "Autumn / Winter Monolith Drop",
        subtitle = "Handcrafted bespoke physical editions & digital cryptographic collectibles",
        image = "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1200&q=80",
        cta = "View Drop",
    ),
)

/**
 * HeroSliderBlockView — Fully touch-swipeable horizontal carousel using HorizontalPager.
 */
@Composable
fun HeroSliderBlockView(
    block: CmsBlock,
    onActionClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()
    val scope = rememberCoroutineScope()

    val slides = androidx.compose.runtime.remember(block.mediaUrls, block.mediaUrl, block.title, block.subtitle, block.ctaText) {
        val list = mutableListOf<HeroSlide>()
        if (block.mediaUrls.isNotEmpty()) {
            block.mediaUrls.forEachIndexed { idx, url ->
                list.add(
                    HeroSlide(
                        title = if (idx == 0) block.title.ifBlank { "Official Collection" } else "${block.title} #${idx + 1}",
                        subtitle = block.subtitle,
                        image = url,
                        cta = block.ctaText.ifBlank { "Explore" },
                    )
                )
            }
        } else if (block.mediaUrl.isNotBlank()) {
            list.add(
                HeroSlide(
                    title = block.title.ifBlank { "Official Collection" },
                    subtitle = block.subtitle,
                    image = block.mediaUrl,
                    cta = block.ctaText.ifBlank { "Explore" },
                )
            )
        } else {
            list.add(
                HeroSlide(
                    title = block.title.ifBlank { "Official Storefront" },
                    subtitle = block.subtitle.ifBlank { "Swipe through our latest drops and features" },
                    image = "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80",
                    cta = block.ctaText.ifBlank { "Explore" },
                )
            )
        }
        list
    }

    val pagerState = rememberPagerState { slides.size }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(240.dp)
            .clip(RoundedCornerShape(18.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(18.dp)),
    ) {
        // Native Gesture Swipeable HorizontalPager
        HorizontalPager(
            state = pagerState,
            modifier = Modifier.fillMaxSize(),
        ) { pageIndex ->
            val slide = slides[pageIndex]

            Box(modifier = Modifier.fillMaxSize()) {
                AsyncImage(
                    model = slide.image,
                    contentDescription = slide.title,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Crop,
                )

                // Dark vignette gradient overlay
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.45f)),
                )

                // Slide Typography & Button
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(18.dp),
                    verticalArrangement = Arrangement.Bottom,
                ) {
                    Text(
                        text = slide.title,
                        style = ArtaTypography.titleMedium.copy(
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                        ),
                        color = Color.White,
                    )

                    Spacer(Modifier.height(4.dp))

                    Text(
                        text = slide.subtitle,
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp, lineHeight = 15.sp),
                        color = Color(0xFFD4D4DC),
                        maxLines = 2,
                    )

                    Spacer(Modifier.height(14.dp))

                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(colors.accent)
                            .clickable { onActionClick(block.targetSlug) }
                            .padding(horizontal = 14.dp, vertical = 7.dp),
                    ) {
                        Text(
                            text = slide.cta,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = colors.onAccent,
                        )
                    }
                }
            }
        }

        // Slide Indicator Dots Overlay (Bottom End)
        Row(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(18.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            slides.forEachIndexed { idx, _ ->
                val isCurrent = idx == pagerState.currentPage
                Box(
                    modifier = Modifier
                        .size(if (isCurrent) 18.dp else 6.dp, 6.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(if (isCurrent) Color.White else Color.White.copy(0.4f))
                        .clickable {
                            scope.launch {
                                pagerState.animateScrollToPage(idx)
                            }
                        },
                )
            }
        }
    }
}
