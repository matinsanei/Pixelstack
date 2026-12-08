package cloud.artemify.mobile.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.FeedSort
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.feedFeedPage

/**
 * ExploreDiscoverTab — Instagram-style Explore screen with:
 *  - 3x3 post grid (9 square items)
 *  - Glowing neon gradient divider line
 *  - Continuous rhythm for endless discovery
 */
@Composable
fun ExploreDiscoverTab(
    onOpenProfile: (String) -> Unit,
    onOpenPostIndex: (Int) -> Unit = {},
    onPostsLoaded: (List<SocialPost>) -> Unit = {},
    onProductClick: (MarketplaceProduct) -> Unit = {},
) {
    val context = LocalContext.current
    var posts by remember { mutableStateOf<List<SocialPost>>(emptyList()) }
    var isLoading by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        isLoading = true
        try {
            val explorePosts = AppGraph.api.exploreFeed(limit = 36)
            val result = if (explorePosts.isNotEmpty()) {
                explorePosts
            } else {
                val hotFeed = AppGraph.api.feedFeedPage(sort = FeedSort.HOT, cursor = "", limit = 36)
                hotFeed.posts
            }
            posts = result
            onPostsLoaded(result)
        } catch (_: Exception) {
            posts = emptyList()
        } finally {
            isLoading = false
        }
    }

    if (isLoading && posts.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(300.dp),
            contentAlignment = Alignment.Center,
        ) {
            CircularProgressIndicator(
                color = LocalArta.current.accent,
                modifier = Modifier.size(36.dp),
            )
        }
        return
    }

    // Split posts into chunks of 9 (3x3 grids)
    val chunks = posts.chunked(9)

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        chunks.forEachIndexed { _, chunk ->
            // 3x3 Instagram Post Grid (9 items)
            ExplorePostsGrid(
                posts = chunk,
                onPostClick = { clickedPost ->
                    val idx = posts.indexOfFirst { it.id == clickedPost.id }
                    if (idx >= 0) {
                        onOpenPostIndex(idx)
                    }
                },
            )
        }

        Spacer(Modifier.height(16.dp))
    }
}
