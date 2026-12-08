package cloud.artemify.mobile.ui

import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlin.math.absoluteValue

enum class CarouselEffect {
    TILT,
    SCALE,
    SLIDE
}

/**
 * ReactBitsCarousel — 1:1 Jetpack Compose implementation of ReactBits Carousel
 * (https://reactbits.dev/components/carousel).
 *
 * Source mechanics matching ReactBits:
 * - props: items, baseWidth, effect ("tilt" | "scale" | "slide"), round, autoplay, autoplayDelay, pauseOnHover, loop.
 * - 3D Tilt perspective transform using cameraDistance, rotationY, and scale interpolation.
 * - Round card support (CircleShape when round = true).
 * - Autoplay timer loop with touch pause.
 */
@Composable
fun <T> ReactBitsCarousel(
    items: List<T>,
    modifier: Modifier = Modifier,
    height: Dp = 230.dp,
    baseWidth: Dp = 300.dp,
    effect: CarouselEffect = CarouselEffect.TILT,
    round: Boolean = false,
    autoplay: Boolean = false,
    autoplayDelay: Long = 3000L,
    pauseOnHover: Boolean = true,
    cardCornerRadius: Dp = 20.dp,
    onItemClick: ((T) -> Unit)? = null,
    itemContent: @Composable (item: T, isSelected: Boolean) -> Unit,
) {
    if (items.isEmpty()) return

    val pagerState = rememberPagerState(
        initialPage = 0,
        pageCount = { items.size },
    )

    var isPaused by remember { mutableStateOf(false) }

    // Autoplay Timer Loop
    if (autoplay && items.size > 1) {
        LaunchedEffect(isPaused, pagerState.currentPage) {
            if (!isPaused) {
                delay(autoplayDelay)
                val nextPage = (pagerState.currentPage + 1) % items.size
                pagerState.animateScrollToPage(nextPage, animationSpec = tween(600))
            }
        }
    }

    val screenWidth = LocalConfiguration.current.screenWidthDp.dp
    val horizontalPadding = ((screenWidth - baseWidth) / 2).coerceAtLeast(16.dp)
    val cardShape = if (round) CircleShape else RoundedCornerShape(cardCornerRadius)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .pointerInput(Unit) {
                if (pauseOnHover) {
                    detectTapGestures(
                        onPress = {
                            isPaused = true
                            tryAwaitRelease()
                            isPaused = false
                        }
                    )
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        HorizontalPager(
            state = pagerState,
            contentPadding = PaddingValues(horizontal = horizontalPadding),
            pageSpacing = 16.dp,
            modifier = Modifier
                .fillMaxWidth()
                .height(height),
        ) { page ->
            val pageOffset = ((pagerState.currentPage - page) + pagerState.currentPageOffsetFraction)
            val absOffset = pageOffset.absoluteValue.coerceIn(0f, 1f)

            // ReactBits effect calculations
            val scale = when (effect) {
                CarouselEffect.TILT -> 1f - (0.12f * absOffset)
                CarouselEffect.SCALE -> 1f - (0.22f * absOffset)
                CarouselEffect.SLIDE -> 1f
            }

            val rotationY = when (effect) {
                CarouselEffect.TILT -> -20f * pageOffset.coerceIn(-1.5f, 1.5f)
                else -> 0f
            }

            val alpha = 1f - (0.35f * absOffset)
            val item = items[page]
            val isSelected = page == pagerState.currentPage

            Box(
                modifier = Modifier
                    .width(baseWidth)
                    .height(height)
                    .graphicsLayer {
                        this.scaleX = scale
                        this.scaleY = scale
                        this.rotationY = rotationY
                        this.alpha = alpha
                        this.cameraDistance = 14f * density // 3D Perspective Depth
                    }
                    .clip(cardShape)
                    .clickable(enabled = onItemClick != null) {
                        onItemClick?.invoke(item)
                    },
            ) {
                itemContent(item, isSelected)
            }
        }
    }
}
