package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import coil.compose.AsyncImage
import coil.request.ImageRequest
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.shape.CircleShape

internal fun isVideoAttachment(url: String, mime: String? = null): Boolean {
    if (mime?.startsWith("video") == true) return true
    val clean = url.substringBefore("?").lowercase()
    return clean.endsWith(".mp4") || clean.endsWith(".webm") || clean.endsWith(".mov") || clean.endsWith(".mkv") || clean.contains("/video")
}

@Composable
internal fun MediaGrid(post: SocialPost, onDoubleTapVote: () -> Unit) {
    val media = post.media.take(4)
    val openViewer = LocalMediaViewer.current

    // If all media are images (no videos), use the pager gallery
    val allImages = media.all { !isVideoAttachment(it.url, it.mime) }

    if (allImages && media.isNotEmpty()) {
        PostImageGallery(
            mediaUrls = media.map { it.thumbUrl ?: it.url },
            onOpen = { idx -> openViewer(media.map { it.url }, idx) },
        )
        if (post.media.size > 4) {
            androidx.compose.material3.Text(
                "+" + (post.media.size - 4) + " more",
                style = ArtaTypography.labelMedium,
                color = LocalArta.current.textHandle,
            )
        }
        return
    }

    // Mixed or video media: stacked column layout
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        media.forEachIndexed { index, item ->
            MediaCell(
                url = item.thumbUrl ?: item.url,
                rawUrl = item.url,
                mime = item.mime,
                spoiler = item.spoiler,
                postId = post.id,
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(if (media.size > 1) 2f else 4f / 3f),
                onDoubleTap = onDoubleTapVote,
                onOpen = {
                    openViewer(
                        media.map { it.url },
                        index,
                    )
                },
            )
        }
        if (post.media.size > 4) {
            androidx.compose.material3.Text(
                "+" + (post.media.size - 4) + " more",
                style = ArtaTypography.labelMedium,
                color = LocalArta.current.textHandle,
            )
        }
    }
}

@Composable
internal fun MediaCell(
    url: String,
    rawUrl: String = url,
    mime: String? = null,
    spoiler: Boolean,
    postId: String = "",
    modifier: Modifier = Modifier,
    onDoubleTap: () -> Unit = {},
    onOpen: () -> Unit,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    var revealed by rememberSaveable(url) { mutableStateOf(false) }
    val hidden = spoiler && !revealed
    val isVideo = isVideoAttachment(rawUrl, mime)
    // Double-tap upvote: heart pulse on media (web parity beat).
    val heart = remember { Animatable(0f) }

    SpoilerMediaBox(
        hidden = hidden,
        onReveal = { revealed = true },
        modifier = modifier,
        shape = mediaShape,
    ) {
        if (isVideo && !hidden) {
            FeedVideoPlayer(
                videoUrl = rawUrl,
                thumbUrl = url,
                postId = postId,
                onDoubleTapVote = onDoubleTap,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(arta.surfaceMuted)
                    .combinedClickable(
                        onClick = { if (hidden) revealed = true else onOpen() },
                        onDoubleClick = {
                            if (!hidden) {
                                onDoubleTap()
                                kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Main.immediate).launch {
                                    heart.snapTo(0f)
                                    heart.animateTo(
                                        1f,
                                        tween(durationMillis = 550, easing = LinearOutSlowInEasing),
                                    )
                                }
                            }
                        },
                    ),
                contentAlignment = Alignment.Center,
            ) {
                AsyncImage(
                    model = url,
                    contentDescription = if (hidden) "Spoiler image — tap to reveal" else "Post attachment",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
                if (heart.value > 0f && heart.value < 1f) {
                    Icon(
                        imageVector = ArtaIcons.heartFill,
                        contentDescription = "Upvoted",
                        tint = Color(0xFFFF3366),
                        modifier = Modifier
                            .size(56.dp)
                            .graphicsLayer {
                                val t = heart.value
                                scaleX = 0.7f + 0.35f * t
                                scaleY = 0.7f + 0.35f * t
                                alpha = (1f - t)
                            },
                    )
                }
            }
        }
    }
}

/**
 * InlineComments — fully redesigned reply section:
 *   · hairline divider between the post and the replies
 *   · carded reply bubbles (visible bg + border, real cards, not stacked text)
 *   · tap author → profile
 *   · full-width "Write a reply" field with the Reply pill under it
 * The whole section expands/collapses with a smooth vertical animation.
 */






