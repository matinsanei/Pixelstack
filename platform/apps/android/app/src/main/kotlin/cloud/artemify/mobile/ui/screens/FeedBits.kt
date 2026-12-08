package cloud.artemify.mobile.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.LocalArta
import java.io.File

internal data class FeedAttach(
    val uri: Uri,
    val file: File,
    val spoiler: Boolean = false,
    /** Video attachments ride POST /media/video instead of the photo batch. */
    val isVideo: Boolean = false,
    val mime: String = "",
)

/** Copy a picked gallery photo into the cache as a clean JPEG (dm staging parity). */
internal fun stageFeedImage(context: android.content.Context, uri: Uri): FeedAttach {
    val file = File(context.cacheDir, "feed_" + System.currentTimeMillis() + ".jpg")
    try {
        context.contentResolver.openInputStream(uri)!!.use { input ->
            val bmp = BitmapFactory.decodeStream(input)
            if (bmp != null) {
                file.outputStream().use { out -> bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 92, out) }
            } else {
                context.contentResolver.openInputStream(uri)!!.use { raw ->
                    file.outputStream().use { out -> raw.copyTo(out) }
                }
            }
        }
    } catch (err: Exception) {
        context.contentResolver.openInputStream(uri)!!.use { raw ->
            file.outputStream().use { out -> raw.copyTo(out) }
        }
    }
    return FeedAttach(uri, file)
}

/**
 * Stage a picked video verbatim — no re-encode, raw bytes only (64MB
 * server cap enforced by the caller before upload).
 */
internal fun stageFeedVideo(context: android.content.Context, uri: Uri): FeedAttach? {
    val mime = context.contentResolver.getType(uri) ?: "video/mp4"
    val ext = when {
        mime.endsWith("webm") -> "webm"
        mime.endsWith("quicktime") -> "mov"
        else -> "mp4"
    }
    val file = File(context.cacheDir, "feed_video_" + System.currentTimeMillis() + "." + ext)
    return try {
        context.contentResolver.openInputStream(uri)?.use { input ->
            file.outputStream().use { input.copyTo(it) }
        } ?: return null
        if (file.length() == 0L) {
            file.delete()
            return null
        }
        FeedAttach(uri, file, isVideo = true, mime = mime)
    } catch (err: Exception) {
        file.delete()
        null
    }
}

/**
 * Upload a mixed photo/video attachment set → mediaIds in the original
 * attach order (photos batch through POST /media, each video through
 * POST /media/video). Throws when nothing made it up.
 */
internal suspend fun uploadFeedAttachments(attached: List<FeedAttach>): List<String> {
    if (attached.isEmpty()) return emptyList()
    val photoIdx = attached.indices.filter { !attached[it].isVideo }
    val ids = HashMap<Int, String>()
    if (photoIdx.isNotEmpty()) {
        AppGraph.api.uploadSocialMedia(photoIdx.map { attached[it].file })
            .mapNotNull { it.id }
            .forEachIndexed { i, id -> ids[photoIdx[i]] = id }
    }
    attached.forEachIndexed { idx, item ->
        if (item.isVideo && !ids.containsKey(idx)) {
            if (item.file.length() > 64L * 1024 * 1024) {
                throw IllegalStateException("Video over 64MB: " + item.file.name)
            }
            AppGraph.api.uploadSocialVideo(
                item.file.readBytes(),
                item.file.name,
                item.mime.ifBlank { "video/mp4" },
            ).id?.let { ids[idx] = it }
        }
    }
    val ordered = attached.indices.mapNotNull { ids[it] }
    if (ordered.isEmpty()) throw IllegalStateException("media upload failed")
    return ordered
}

/** PushBell — push-notification opt-in button (bell row), subscribe toggles. */

@Composable
internal fun PushBell() {
    val arta = LocalArta.current
    val context = androidx.compose.ui.platform.LocalContext.current
    val on by NotifSettings.enabled.collectAsState()
    // Android 13+: the master switch needs POST_NOTIFICATIONS to actually
    // deliver anything, so ask right where the user turns it on.
    val permission = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.RequestPermission(),
    ) { }
    Box(
        Modifier
            .size(44.dp)
            .clip(CircleShape)
            .background(if (on) arta.accent.copy(alpha = 0.14f) else arta.surfaceMuted)
            .border(1.dp, if (on) arta.accent.copy(alpha = 0.4f) else if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7), CircleShape)
            .clickable {
                val next = !on
                if (next &&
                    android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.TIRAMISU &&
                    androidx.core.content.ContextCompat.checkSelfPermission(
                        context,
                        android.Manifest.permission.POST_NOTIFICATIONS,
                    ) != android.content.pm.PackageManager.PERMISSION_GRANTED
                ) {
                    permission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
                }
                NotifSettings.set(context, next)
            },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = ArtaIcons.bell,
            contentDescription = "Push notifications",
            tint = if (on) arta.accent else arta.textHandle,
            modifier = Modifier.size(19.dp),
        )
    }
}

/** Animated luxury shimmer skeleton card for Feed loading. */
@Composable
internal fun SkeletonCard(idx: Int) {
    val arta = LocalArta.current
    val shimmer = rememberShimmerBrush()
    Column(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(arta.surfaceMuted)
            .border(1.dp, arta.border, RoundedCornerShape(16.dp))
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(shimmer),
            )
            Spacer(Modifier.width(10.dp))
            Column {
                Box(
                    Modifier
                        .width(110.dp)
                        .height(14.dp)
                        .clip(RoundedCornerShape(4.dp))
                        .background(shimmer),
                )
                Spacer(Modifier.height(5.dp))
                Box(
                    Modifier
                        .width(70.dp)
                        .height(11.dp)
                        .clip(RoundedCornerShape(4.dp))
                        .background(shimmer),
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        Box(
            Modifier
                .fillMaxWidth(0.92f)
                .height(13.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(shimmer),
        )
        Spacer(Modifier.height(6.dp))
        Box(
            Modifier
                .fillMaxWidth(0.68f)
                .height(13.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(shimmer),
        )
        if (idx % 2 == 1) {
            Spacer(Modifier.height(12.dp))
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(150.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(shimmer),
            )
        }
        Spacer(Modifier.height(14.dp))
        // Footer chips
        Row(horizontalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(16.dp)) {
            Box(
                Modifier
                    .width(42.dp)
                    .height(20.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(shimmer),
            )
            Box(
                Modifier
                    .width(42.dp)
                    .height(20.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(shimmer),
            )
            Box(
                Modifier
                    .width(42.dp)
                    .height(20.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(shimmer),
            )
        }
    }
}




