package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.ui.screens.MediaEditDialog
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * FeedComposeSheet — Full-screen enterprise composer with rich Markdown formatting
 * toolbar, live preview mode, full RTL/LTR auto-detection, photo attach & editing.
 */
@Composable
fun FeedComposeSheet(
    me: SocialProfile,
    onDismiss: () -> Unit,
    onPosted: (SocialPost) -> Unit,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    var textValue by remember { mutableStateOf(TextFieldValue("")) }
    var isPreview by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }
    var uploading by remember { mutableStateOf(false) }
    val attached = remember { mutableStateListOf<FeedAttach>() }
    var editingAttach by remember { mutableStateOf<FeedAttach?>(null) }

    val photosPicked = rememberLauncherForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(4),
    ) { uris ->
        uris.take(4 - attached.size).forEach { uri ->
            val mime = context.contentResolver.getType(uri) ?: ""
            if (mime.startsWith("video")) {
                stageFeedVideo(context, uri)?.let { attached.add(it) }
            } else {
                attached.add(stageFeedImage(context, uri))
            }
        }
    }

    val videoPicked = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent(),
    ) { uri ->
        if (uri != null && attached.size < 4) {
            stageFeedVideo(context, uri)?.let { attached.add(it) }
        }
    }

    // Markdown helper: wraps current selection or inserts placeholder with cursor placed inside
    fun insertMarkdown(prefix: String, suffix: String = "", placeholder: String = "") {
        val raw = textValue.text
        val sel = textValue.selection
        val start = sel.min.coerceIn(0, raw.length)
        val end = sel.max.coerceIn(0, raw.length)

        if (start != end) {
            val selectedText = raw.substring(start, end)
            val replacement = "$prefix$selectedText$suffix"
            val newText = raw.replaceRange(start, end, replacement)
            val newCursor = start + prefix.length + selectedText.length + suffix.length
            textValue = TextFieldValue(
                text = newText,
                selection = TextRange(newCursor, newCursor),
            )
        } else {
            val insert = if (placeholder.isNotEmpty()) "$prefix$placeholder$suffix" else prefix
            val newText = raw.replaceRange(start, end, insert)
            val cursorStart = start + prefix.length
            val cursorEnd = cursorStart + placeholder.length
            textValue = TextFieldValue(
                text = newText,
                selection = TextRange(cursorStart, cursorEnd),
            )
        }
    }

    val draft = textValue.text
    val ready = draft.isNotBlank() && !submitting && !uploading

    fun submitPost() {
        if (!ready) return
        submitting = true
        CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate).launch {
            try {
                var mediaIds: List<String> = emptyList()
                if (attached.isNotEmpty()) {
                    uploading = true
                    mediaIds = AppGraph.api
                        .uploadSocialMedia(attached.toList().map { it.file })
                        .mapNotNull { it.id }
                    uploading = false
                    if (mediaIds.isEmpty()) throw IllegalStateException("media upload failed")
                }
                val created = AppGraph.api.createPost(
                    draft.trim(),
                    mediaIds,
                    spoilers = attached.map { it.spoiler },
                )
                onPosted(created)
                onDismiss()
            } catch (err: Exception) {
                uploading = false
                Toast.makeText(context, "Failed to post: ${err.message ?: "unknown"}", Toast.LENGTH_SHORT).show()
            } finally {
                submitting = false
            }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = if (arta.isDark) Color(0xFF0C0C0E) else Color(0xFFFFFFFF),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .systemBarsPadding()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
            ) {
                // Top Header: Close, Write/Preview Switcher, Publish
                FeedComposeTopBar(
                    isPreview = isPreview,
                    onTogglePreview = { isPreview = it },
                    ready = ready,
                    submitting = submitting,
                    uploading = uploading,
                    onDismiss = onDismiss,
                    onPublish = { submitPost() },
                )

                // Author Profile Info Row
                FeedComposeAuthorRow(me = me)

                // Markdown Helper Toolbar (when in Write mode)
                if (!isPreview) {
                    FeedComposeToolbar(
                        onInsertMarkdown = { prefix, suffix, placeholder ->
                            insertMarkdown(prefix, suffix, placeholder)
                        },
                    )
                }

                // Editor / Live Preview Pane
                val isRtl = isRtlText(draft)
                if (isPreview) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF161619) else Color(0xFFF7F7F9))
                            .border(
                                1.dp,
                                if (arta.isDark) Color(0xFF2C2C32) else Color(0xFFE2E3E8),
                                RoundedCornerShape(14.dp),
                            )
                            .padding(14.dp)
                            .verticalScroll(rememberScrollState()),
                    ) {
                        if (draft.isBlank()) {
                            Text(
                                "Nothing to preview yet. Switch to Write tab to type your post with Markdown.",
                                style = ArtaTypography.bodyMedium,
                                color = arta.textHandle,
                            )
                        } else {
                            MdMessageBody(
                                text = draft,
                                ink = arta.textPrimary,
                                accent = arta.accent,
                                fillMaxWidth = true,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                } else {
                    CompositionLocalProvider(
                        LocalLayoutDirection provides (if (isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr),
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (arta.isDark) Color(0xFF141416) else Color(0xFFF7F7F9))
                                .border(
                                    1.dp,
                                    if (arta.isDark) Color(0xFF2C2C32) else Color(0xFFDDDEE3),
                                    RoundedCornerShape(14.dp),
                                )
                                .padding(14.dp),
                            contentAlignment = Alignment.TopStart,
                        ) {
                            BasicTextField(
                                value = textValue,
                                onValueChange = { textValue = it },
                                enabled = !submitting && !uploading,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .fillMaxHeight(),
                                textStyle = ArtaTypography.bodyMedium.copy(
                                    color = arta.textPrimary,
                                    fontSize = 15.5.sp,
                                    lineHeight = 24.sp,
                                    textAlign = if (isRtl) TextAlign.Right else TextAlign.Left,
                                    textDirection = if (isRtl) TextDirection.Rtl else TextDirection.Ltr,
                                ),
                                cursorBrush = SolidColor(arta.accent),
                                decorationBox = { innerTextField ->
                                    Box(
                                        modifier = Modifier.fillMaxWidth(),
                                        contentAlignment = Alignment.TopStart,
                                    ) {
                                        if (textValue.text.isEmpty()) {
                                            Text(
                                                "What's on your mind? Share your thoughts, code, or debate...",
                                                style = ArtaTypography.bodyMedium.copy(fontSize = 15.5.sp),
                                                color = arta.textHandle,
                                                textAlign = if (isRtl) TextAlign.Right else TextAlign.Left,
                                                modifier = Modifier.fillMaxWidth(),
                                            )
                                        }
                                        innerTextField()
                                    }
                                },
                            )
                        }
                    }
                }

                // Attached Photos Thumbnails
                if (attached.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    FeedComposeAttachmentsRow(
                        attached = attached.toList(),
                        onEdit = { editingAttach = it },
                        onRemove = { attached.remove(it) },
                    )
                }

                // Bottom Action Toolbar
                Spacer(Modifier.height(10.dp))
                FeedComposeBottomBar(
                    attachedCount = attached.size,
                    charCount = draft.length,
                    onPickMedia = {
                        photosPicked.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo),
                        )
                    },
                    onPickVideo = { videoPicked.launch("video/*") },
                )
            }
        }
    }

    editingAttach?.let { attachItem ->
        MediaEditDialog(
            sourceFile = attachItem.file,
            initialSpoiler = attachItem.spoiler,
            onDismiss = { editingAttach = null },
            onSaved = { newFile, newUri, isSpoiler ->
                val idx = attached.indexOf(attachItem)
                if (idx >= 0) {
                    attached[idx] = FeedAttach(newUri, newFile, isSpoiler)
                }
                editingAttach = null
            },
        )
    }
}
