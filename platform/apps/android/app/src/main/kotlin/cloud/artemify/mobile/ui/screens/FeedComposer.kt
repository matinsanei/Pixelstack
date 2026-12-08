package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cloud.artemify.mobile.ui.screens.MediaEditDialog
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthException
import cloud.artemify.mobile.ui.GestureTrace
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.SocialAvatar
import cloud.artemify.mobile.ui.isRtlText
import coil.compose.AsyncImage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

@Composable
internal fun ComposerRow(
    me: SocialProfile?,
    expanded: Boolean,
    draft: String,
    onExpand: () -> Unit,
    onCollapse: () -> Unit,
    onDraftChange: (String) -> Unit,
    onSignIn: () -> Unit,
    onPosted: (SocialPost) -> Unit,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    var submitting by remember { mutableStateOf(false) }
    if (me == null) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(50))
                .background(arta.surfaceMuted)
                .border(1.dp, if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7), RoundedCornerShape(50))
                .clickable(onClick = onSignIn)
                .padding(start = 12.dp, top = 10.dp, bottom = 10.dp, end = 8.dp),
        ) {
            Box(
                Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(if (arta.isDark) Color(0x1AFFFFFF) else Color(0xFFF4F4F5)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(ArtaIcons.userStroke, null, tint = arta.textHandle, modifier = Modifier.size(15.dp))
            }
            Spacer(Modifier.width(12.dp))
            Text(
                "Sign in to start a debate...",
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium, fontSize = 13.sp),
                color = arta.textHandle,
                modifier = Modifier.weight(1f),
            )
            Box(
                Modifier
                    .clip(RoundedCornerShape(50))
                    .background(arta.accent)
                    .padding(horizontal = 14.dp, vertical = 7.dp),
            ) {
                Text(
                    "Sign in",
                    style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = Color.White,
                )
            }
        }
        return
    }
    // Photo attach rides the web contract: stage cache copies, POST /media,
    // then createPost with the returned mediaIds.
    val attached = remember { mutableStateListOf<FeedAttach>() }
    var uploading by remember { mutableStateOf(false) }
    var editingAttach by remember { mutableStateOf<FeedAttach?>(null) }
    val photosPicked = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia(4)
    ) { uris ->
        uris.take(4).forEach { attached.add(stageFeedImage(context, it)) }
    }
    // Video attach: staged verbatim, uploaded via POST /media/video.
    val videoPicked = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null && attached.size < 4) {
            stageFeedVideo(context, uri)?.let { attached.add(it) }
        }
    }
    fun submitPost() {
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
                onDraftChange("")
                attached.clear()
                onCollapse()
                onPosted(created)
                Toast.makeText(context, "Posted", Toast.LENGTH_SHORT).show()
            } catch (err: Exception) {
                uploading = false
                GestureTrace.log(
                    "post_err " + err::class.java.simpleName + " " + (err.message ?: ""),
                )
                val message =
                    if (err is AuthException) "Sign in to post"
                    else "Posting failed — " + (err.message ?: err::class.java.simpleName)
                Toast.makeText(context, message, Toast.LENGTH_LONG).show()
            } finally {
                submitting = false
            }
        }
    }

    // Theme-synced expand: fade + vertical unfold instead of the hard swap.
    AnimatedContent(
        targetState = expanded,
        transitionSpec = {
            (fadeIn(tween(190)) + expandVertically(tween(240)) + slideInVertically(tween(240)) { it / 4 })
                .togetherWith(fadeOut(tween(120)) + shrinkVertically(tween(180)))
        },
        label = "feedComposer",
    ) { ex ->
        if (!ex) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
                    .clip(RoundedCornerShape(24.dp))
                    .background(arta.surfaceMuted)
                    .border(1.dp, if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7), RoundedCornerShape(24.dp))
                    .clickable(onClick = onExpand)
                    .padding(start = 5.dp, end = 10.dp),
            ) {
                SocialAvatar(
                    url = me.avatarUrl,
                    username = me.username,
                    displayName = me.displayName,
                    sizeDp = 38,
                )
                Spacer(Modifier.width(10.dp))
                Text(
                    "Start a debate...",
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium, fontSize = 13.5.sp),
                    color = arta.textHandle,
                    modifier = Modifier.weight(1f),
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(arta.accent.copy(alpha = 0.12f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(ArtaIcons.plus, null, tint = arta.accent, modifier = Modifier.size(15.dp))
                    }
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .background(arta.accent.copy(alpha = 0.12f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(ArtaIcons.sparklesFill, null, tint = arta.accent, modifier = Modifier.size(14.dp))
                    }
                }
            }
        } else {
            FeedComposerExpanded(
                me = me,
                draft = draft,
                onDraftChange = onDraftChange,
                attached = attached,
                submitting = submitting,
                uploading = uploading,
                onEditAttach = { editingAttach = it },
                onPickPhotos = {
                    photosPicked.launch(
                        androidx.activity.result.PickVisualMediaRequest(
                            androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia.ImageOnly
                        )
                    )
                },
                onPickVideo = { videoPicked.launch("video/*") },
                onCollapse = onCollapse,
                onSubmit = { submitPost() },
                onAddImageUri = { uri ->
                    if (attached.size < 4) {
                        attached.add(stageFeedImage(context, uri))
                    }
                },
            )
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

