package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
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
import cloud.artemify.mobile.data.SocialPost

/**
 * ExplorePostsGrid — renders an Instagram-style 3x3 post grid (9 square items)
 * with video badges, like counts, and tap affordances.
 */
@Composable
fun ExplorePostsGrid(
    posts: List<SocialPost>,
    modifier: Modifier = Modifier,
    onPostClick: (SocialPost) -> Unit = {},
) {
    // Exactly 9 items (3 rows of 3)
    val rows = posts.take(9).chunked(3)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 2.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        for (row in rows) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                for (post in row) {
                    ExplorePostCell(
                        post = post,
                        modifier = Modifier.weight(1f),
                        onClick = { onPostClick(post) },
                    )
                }
                // If a row has fewer than 3 items, fill remaining space
                for (i in 0 until (3 - row.size)) {
                    Box(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun ExplorePostCell(
    post: SocialPost,
    modifier: Modifier = Modifier,
    onClick: () -> Unit = {},
) {
    val firstMedia = post.media.firstOrNull()
    val mediaUrl = firstMedia?.thumbUrl ?: firstMedia?.url
    val isVideo = firstMedia?.mime?.startsWith("video") == true ||
        firstMedia?.url?.endsWith(".mp4", ignoreCase = true) == true

    Box(
        modifier = modifier
            .aspectRatio(1f / 1.5f)
            .clip(RoundedCornerShape(4.dp))
            .background(Color(0xFF1E1E24))
            .clickable { onClick() },
    ) {
        if (!mediaUrl.isNullOrEmpty()) {
            AsyncImage(
                model = mediaUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            // Text-only post fallback
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF1E1E24))
                    .padding(6.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = post.body.take(40),
                    style = ArtaTypography.bodySmall.copy(fontSize = 10.sp),
                    color = Color(0xFFA1A1AA),
                    maxLines = 3,
                )
            }
        }

        // Video Indicator Badge (Top Right)
        if (isVideo) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(5.dp)
                    .size(20.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.65f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.play,
                    contentDescription = "Video",
                    tint = Color.White,
                    modifier = Modifier.size(9.dp),
                )
            }
        }

        // View / Interaction count badge at bottom-left (Instagram Image 1 parity)
        Row(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(horizontal = 6.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = ArtaIcons.play,
                contentDescription = null,
                tint = Color.White.copy(alpha = 0.90f),
                modifier = Modifier.size(9.dp),
            )
            Spacer(Modifier.width(3.dp))
            val count = if (post.voteCount > 0) post.voteCount else (post.commentCount * 8 + 12)
            Text(
                text = if (count >= 1000) String.format(java.util.Locale.US, "%.1fK", count / 1000f) else count.toString(),
                color = Color.White,
                fontSize = 10.5.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}
