package cloud.artemify.mobile.ui

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import android.widget.Toast
import android.widget.VideoView
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.AppGraph
import java.io.File
import kotlinx.coroutines.launch

/**
 * Selected story media model with reliable video/photo detection & duration.
 */
data class PickedStoryMedia(
    val uri: Uri,
    val isVideo: Boolean,
    val durationMs: Long,
    val mime: String,
    val name: String,
)

private fun inspectStoryMedia(context: Context, uri: Uri): PickedStoryMedia {
    var mime = context.contentResolver.getType(uri).orEmpty()
    var isVideo = mime.startsWith("video")
    var durationMs = 0L
    var displayName = "story_media"

    runCatching {
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (cursor.moveToFirst() && nameIndex >= 0) {
                displayName = cursor.getString(nameIndex) ?: displayName
            }
        }
    }

    val lower = displayName.lowercase()
    if (lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".webm") ||
        lower.endsWith(".mkv") || lower.endsWith(".3gp") || lower.endsWith(".m4v")
    ) {
        isVideo = true
    }

    try {
        val retriever = MediaMetadataRetriever()
        retriever.setDataSource(context, uri)
        val hasVideo = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO)
        val dur = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L
        val extractedMime = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_MIMETYPE)
        if (hasVideo != null && hasVideo != "no") {
            isVideo = true
        }
        if (dur > 0L) {
            durationMs = dur
            if (hasVideo != null) isVideo = true
        }
        if (!extractedMime.isNullOrBlank()) {
            mime = extractedMime
            if (extractedMime.startsWith("video")) isVideo = true
        }
        retriever.release()
    } catch (_: Exception) {}

    if (isVideo && !mime.startsWith("video")) {
        mime = "video/mp4"
    } else if (!isVideo && mime.isBlank()) {
        mime = "image/jpeg"
    }

    return PickedStoryMedia(
        uri = uri,
        isVideo = isVideo,
        durationMs = durationMs,
        mime = mime,
        name = displayName,
    )
}

private fun formatSeconds(seconds: Int): String {
    val m = seconds / 60
    val s = seconds % 60
    return String.format("%d:%02d", m, s)
}

private val PlayShapeIcon: ImageVector by lazy {
    ImageVector.Builder("play", 24.dp, 24.dp, 24f, 24f)
        .path(fill = SolidColor(Color.White)) {
            moveTo(8f, 5f)
            lineTo(19f, 12f)
            lineTo(8f, 19f)
            close()
        }.build()
}

/**
 * Story Composer Sheet — create and share a new story with photo/video preview,
 * accurate video identification, duration/time cut controls, and text caption.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoryComposerSheet(
    onStoryPosted: () -> Unit,
    onDismiss: () -> Unit,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var storyText by remember { mutableStateOf("") }
    var pickedMedia by remember { mutableStateOf<PickedStoryMedia?>(null) }
    var publishing by remember { mutableStateOf(false) }

    var videoViewRef by remember { mutableStateOf<VideoView?>(null) }
    var isPlaying by remember { mutableStateOf(true) }
    var cutLengthSec by remember { mutableIntStateOf(30) }
    var startOffsetSec by remember { mutableIntStateOf(0) }
    var selectedTtlHours by remember { mutableIntStateOf(24) }

    LaunchedEffect(pickedMedia?.uri) {
        val totalSec = ((pickedMedia?.durationMs ?: 0L) / 1000).toInt().coerceAtLeast(1)
        cutLengthSec = totalSec.coerceAtMost(60)
        startOffsetSec = 0
    }

    val photoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent(),
    ) { uri ->
        uri?.let { pickedMedia = inspectStoryMedia(context, it).copy(isVideo = false) }
    }

    val videoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent(),
    ) { uri ->
        uri?.let { pickedMedia = inspectStoryMedia(context, it).copy(isVideo = true) }
    }

    val anyMediaPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent(),
    ) { uri ->
        uri?.let { pickedMedia = inspectStoryMedia(context, it) }
    }

    ModalBottomSheet(
        onDismissRequest = { if (!publishing) onDismiss() },
        containerColor = if (arta.isDark) Color(0xFF18181B) else Color(0xFFFFFFFF),
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .navigationBarsPadding()
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Header
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "New Story",
                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                    modifier = Modifier.weight(1f),
                )
                IconButton(enabled = !publishing, onClick = onDismiss) {
                    Icon(
                        imageVector = ArtaIcons.close,
                        contentDescription = "Close",
                        tint = arta.textHandle,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }

            // Media Preview & Controls
            val currentMedia = pickedMedia
            if (currentMedia != null) {
                val isVideo = currentMedia.isVideo
                val totalSec = (currentMedia.durationMs / 1000).toInt().coerceAtLeast(1)

                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    // Preview Box
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(230.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color.Black),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (isVideo) {
                            AndroidView(
                                factory = { ctx ->
                                    VideoView(ctx).apply {
                                        setVideoURI(currentMedia.uri)
                                        setOnPreparedListener { mp ->
                                            mp.isLooping = true
                                            mp.setVolume(1f, 1f)
                                            start()
                                            isPlaying = true
                                        }
                                        videoViewRef = this
                                    }
                                },
                                modifier = Modifier
                                    .fillMaxSize()
                                    .clickable {
                                        val vv = videoViewRef
                                        if (vv != null) {
                                            if (isPlaying) {
                                                vv.pause()
                                                isPlaying = false
                                            } else {
                                                vv.start()
                                                isPlaying = true
                                            }
                                        }
                                    },
                            )
                            if (!isPlaying) {
                                Box(
                                    modifier = Modifier
                                        .size(48.dp)
                                        .clip(CircleShape)
                                        .background(Color.Black.copy(alpha = 0.65f)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = PlayShapeIcon,
                                        contentDescription = "Play",
                                        tint = Color.White,
                                        modifier = Modifier.size(24.dp),
                                    )
                                }
                            }
                        } else {
                            AsyncImage(
                                model = currentMedia.uri,
                                contentDescription = "Selected photo",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize(),
                            )
                        }

                        // Top-left type & duration badge
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .align(Alignment.TopStart)
                                .padding(10.dp)
                                .clip(RoundedCornerShape(8.dp))
                                .background(Color.Black.copy(alpha = 0.65f))
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(
                                text = if (isVideo) "Video • ${formatSeconds(totalSec)}" else "Photo",
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = Color.White,
                            )
                        }

                        // Remove button
                        IconButton(
                            onClick = {
                                videoViewRef?.stopPlayback()
                                videoViewRef = null
                                pickedMedia = null
                            },
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(8.dp)
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(Color.Black.copy(alpha = 0.65f)),
                        ) {
                            Icon(
                                imageVector = ArtaIcons.close,
                                contentDescription = "Remove media",
                                tint = Color.White,
                                modifier = Modifier.size(16.dp),
                            )
                        }
                    }

                    // Video Duration & Time Cut
                    if (isVideo && totalSec > 10) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (arta.isDark) Color(0xFF232327) else Color(0xFFF4F4F5),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Text(
                                        text = "Story Clip Length",
                                        style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                        color = arta.textPrimary,
                                    )
                                    Text(
                                        text = "${formatSeconds(startOffsetSec)} ➜ ${formatSeconds(minOf(totalSec, startOffsetSec + cutLengthSec))} (${cutLengthSec}s)",
                                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                        color = arta.accent,
                                    )
                                }

                                // Quick presets
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    val presets = listOf(totalSec.coerceAtMost(60), 30, 15).distinct().sortedDescending()
                                    presets.forEach { sec ->
                                        val selected = cutLengthSec == sec
                                        val label = if (sec == totalSec.coerceAtMost(60)) "Full (${sec}s)" else "${sec}s"
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(8.dp))
                                                .background(if (selected) arta.accent else if (arta.isDark) Color(0xFF2F2F36) else Color(0xFFE4E4E8))
                                                .clickable {
                                                    cutLengthSec = sec
                                                    startOffsetSec = startOffsetSec.coerceIn(0, (totalSec - sec).coerceAtLeast(0))
                                                    videoViewRef?.seekTo(startOffsetSec * 1000)
                                                }
                                                .padding(horizontal = 12.dp, vertical = 6.dp),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Text(
                                                text = label,
                                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                                color = if (selected) Color.White else arta.textPrimary,
                                            )
                                        }
                                    }
                                }

                                // Start offset seek slider
                                if (totalSec > cutLengthSec) {
                                    Column(modifier = Modifier.fillMaxWidth()) {
                                        Text(
                                            text = "Start at: ${formatSeconds(startOffsetSec)}",
                                            style = ArtaTypography.labelSmall,
                                            color = arta.textHandle,
                                        )
                                        Slider(
                                            value = startOffsetSec.toFloat(),
                                            onValueChange = { newVal ->
                                                startOffsetSec = newVal.toInt()
                                                videoViewRef?.seekTo(startOffsetSec * 1000)
                                            },
                                            valueRange = 0f..(totalSec - cutLengthSec).toFloat(),
                                            colors = SliderDefaults.colors(
                                                thumbColor = arta.accent,
                                                activeTrackColor = arta.accent,
                                            ),
                                            modifier = Modifier.fillMaxWidth(),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                // Media Picker Options: Photo or Video
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    // Add Photo Button
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF232327) else Color(0xFFF4F4F5))
                            .clickable { photoPicker.launch("image/*") }
                            .padding(vertical = 16.dp, horizontal = 12.dp),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.photoImg,
                            contentDescription = "Photo",
                            tint = arta.accent,
                            modifier = Modifier.size(20.dp),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Photo",
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = arta.textPrimary,
                        )
                    }

                    // Add Video Button
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF232327) else Color(0xFFF4F4F5))
                            .clickable { videoPicker.launch("video/*") }
                            .padding(vertical = 16.dp, horizontal = 12.dp),
                    ) {
                        Icon(
                            imageVector = PlayShapeIcon,
                            contentDescription = "Video",
                            tint = arta.accent,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Video",
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = arta.textPrimary,
                        )
                    }
                }
            }

            // Caption / Text input
            OutlinedTextField(
                value = storyText,
                onValueChange = { storyText = it.take(500) },
                placeholder = { Text("Write a caption or text story...", color = arta.textHandle) },
                minLines = 3,
                maxLines = 5,
                shape = RoundedCornerShape(14.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = arta.accent,
                    unfocusedBorderColor = if (arta.isDark) Color(0xFF2E2E36) else Color(0xFFE4E4E8),
                    focusedTextColor = arta.textPrimary,
                    unfocusedTextColor = arta.textPrimary,
                    cursorColor = arta.accent,
                ),
                modifier = Modifier.fillMaxWidth(),
            )

            // Story Lifetime / Expiration Time Selector
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = if (arta.isDark) Color(0xFF232327) else Color(0xFFF4F4F5),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier.padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "Story Duration",
                            style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
                            color = arta.textPrimary,
                        )
                        Text(
                            text = "${selectedTtlHours} hours",
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = arta.accent,
                        )
                    }

                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        val ttlOptions = listOf(6, 12, 24, 48)
                        ttlOptions.forEach { hours ->
                            val selected = selectedTtlHours == hours
                            val label = "${hours}h"
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (selected) arta.accent else if (arta.isDark) Color(0xFF2F2F36) else Color(0xFFE4E4E8))
                                    .clickable { selectedTtlHours = hours }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = label,
                                    style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                    color = if (selected) Color.White else arta.textPrimary,
                                )
                            }
                        }
                    }
                }
            }

            // Share button
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(
                        if (storyText.isNotBlank() || pickedMedia != null) arta.accent
                        else arta.accent.copy(alpha = 0.4f),
                    )
                    .clickable(enabled = (storyText.isNotBlank() || pickedMedia != null) && !publishing) {
                        scope.launch {
                            publishing = true
                            try {
                                val mediaIds = mutableListOf<String>()
                                var durationMsToPost: Long? = null

                                pickedMedia?.let { media ->
                                    val tempFile = File(context.cacheDir, "story-upload-" + System.currentTimeMillis() + if (media.isVideo) ".mp4" else ".jpg")
                                    try {
                                        context.contentResolver.openInputStream(media.uri)?.use { input ->
                                            tempFile.outputStream().use { input.copyTo(it) }
                                        }
                                        if (media.isVideo) {
                                            if (tempFile.length() > 64L * 1024 * 1024) {
                                                throw IllegalStateException("Video over 64MB")
                                            }
                                            val uploaded = AppGraph.api.uploadSocialVideo(
                                                file = tempFile,
                                                mime = media.mime,
                                            )
                                            uploaded.id?.let { mediaIds.add(it) }
                                            durationMsToPost = (cutLengthSec * 1000L).coerceAtLeast(1000L)
                                        } else {
                                            val uploaded = AppGraph.api.uploadSocialMedia(listOf(tempFile))
                                            uploaded.firstOrNull()?.id?.let { mediaIds.add(it) }
                                            durationMsToPost = 5000L
                                        }
                                    } finally {
                                        tempFile.delete()
                                    }
                                }

                                val ok = AppGraph.api.postUserStory(
                                    body = storyText.trim().ifBlank { null },
                                    mediaIds = mediaIds,
                                    durationMs = durationMsToPost ?: 0L,
                                    ttlHours = selectedTtlHours,
                                )
                                if (ok) {
                                    Toast.makeText(context, "Story shared!", Toast.LENGTH_SHORT).show()
                                    onStoryPosted()
                                } else {
                                    Toast.makeText(context, "Failed to share story", Toast.LENGTH_SHORT).show()
                                }
                            } catch (err: Exception) {
                                Toast.makeText(context, err.message ?: "Failed", Toast.LENGTH_SHORT).show()
                            } finally {
                                publishing = false
                            }
                        }
                    }
                    .padding(vertical = 14.dp),
            ) {
                if (publishing) {
                    CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(18.dp), color = Color.White)
                    Spacer(Modifier.width(8.dp))
                }
                Text(
                    text = if (publishing) "Sharing..." else "Share to Story",
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                    color = Color.White,
                )
            }
        }
    }
}
