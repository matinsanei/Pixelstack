package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

/**
 * Instagram-style image gallery.
 *  - 1 image → single image, 4:3 ratio
 *  - 2+ images → HorizontalPager, 1:1 ratio, dot indicators + counter badge
 */
@Composable
fun PostImageGallery(
    mediaUrls: List<String>,
    modifier: Modifier = Modifier,
    onOpen: ((Int) -> Unit)? = null,
) {
    if (mediaUrls.isEmpty()) return

    if (mediaUrls.size == 1) {
        AsyncImage(
            model = mediaUrls[0],
            contentDescription = "Post image",
            contentScale = ContentScale.Crop,
            modifier = modifier
                .fillMaxWidth()
                .aspectRatio(4f / 3f)
                .clip(RoundedCornerShape(10.dp))
                .background(Color(0xFF18181B)),
        )
        return
    }

    // Multiple images
    val pagerState = rememberPagerState(pageCount = { mediaUrls.size })

    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(1f)
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0xFF18181B)),
    ) {
        HorizontalPager(
            state = pagerState,
            modifier = Modifier.fillMaxSize(),
            pageSpacing = 0.dp,
            beyondViewportPageCount = 1,
        ) { page ->
            AsyncImage(
                model = mediaUrls[page],
                contentDescription = "Image ${page + 1} of ${mediaUrls.size}",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        }

        // Top-right counter badge: "2 / 5"
        Text(
            text = "${pagerState.currentPage + 1} / ${mediaUrls.size}",
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            color = Color.White,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(10.dp)
                .background(Color(0x99000000), RoundedCornerShape(50))
                .padding(horizontal = 8.dp, vertical = 3.dp),
        )

        // Bottom dot indicators
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(5.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            repeat(mediaUrls.size) { idx ->
                Box(
                    modifier = Modifier
                        .size(if (idx == pagerState.currentPage) 7.dp else 5.dp)
                        .clip(CircleShape)
                        .background(
                            if (idx == pagerState.currentPage) Color.White
                            else Color.White.copy(alpha = 0.4f)
                        ),
                )
            }
        }
    }
}
