package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.content.MediaType
import androidx.compose.foundation.content.ReceiveContentListener
import androidx.compose.foundation.content.TransferableContent
import androidx.compose.foundation.content.consume
import androidx.compose.foundation.content.contentReceiver
import androidx.compose.foundation.content.hasMediaType
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile
import coil.compose.AsyncImage

/**
 * FeedComposerExpanded — The expanded card in Feed for writing a debate post,
 * with attachment gallery, edit chips, media pickers, and post CTA.
 */
@Composable
internal fun FeedComposerExpanded(
    me: SocialProfile,
    draft: String,
    onDraftChange: (String) -> Unit,
    attached: MutableList<FeedAttach>,
    submitting: Boolean,
    uploading: Boolean,
    onEditAttach: (FeedAttach) -> Unit,
    onPickPhotos: () -> Unit,
    onPickVideo: () -> Unit,
    onCollapse: () -> Unit,
    onSubmit: () -> Unit,
    onAddImageUri: ((android.net.Uri) -> Unit)? = null,
) {
    val arta = LocalArta.current
    val ready = draft.isNotBlank() && !submitting && !uploading

    Column(
        Modifier
            .fillMaxWidth()
            .background(arta.surfaceMuted, RoundedCornerShape(16.dp))
            .border(3.dp, arta.accent.copy(alpha = 0.18f), RoundedCornerShape(19.dp))
            .border(1.dp, if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7), RoundedCornerShape(17.dp))
            .padding(12.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            SocialAvatar(
                url = me.avatarUrl,
                username = me.username,
                displayName = me.displayName,
                sizeDp = 40,
            )
            Spacer(Modifier.width(12.dp))
            val isRtl = isRtlText(draft)
            CompositionLocalProvider(
                LocalLayoutDirection provides (if (isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr),
            ) {
                BasicTextField(
                    value = draft,
                    onValueChange = onDraftChange,
                    enabled = !submitting,
                    textStyle = ArtaTypography.bodyMedium.copy(
                        color = arta.textPrimary,
                        lineHeight = 24.sp,
                        textAlign = if (isRtl) TextAlign.Right else TextAlign.Left,
                        textDirection = if (isRtl) TextDirection.Rtl else TextDirection.Ltr,
                    ),
                    cursorBrush = SolidColor(arta.accent),
                    decorationBox = { inner ->
                        Box(
                            modifier = Modifier.fillMaxWidth(),
                            contentAlignment = Alignment.TopStart,
                        ) {
                            if (draft.isEmpty()) {
                                Text(
                                    "What's the debate?",
                                    style = ArtaTypography.bodyMedium,
                                    color = arta.textHandle,
                                    textAlign = if (isRtl) TextAlign.Right else TextAlign.Left,
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                            inner()
                        }
                    },
                    modifier = Modifier
                        .weight(1f)
                        .height(72.dp)
                        .then(
                            if (onAddImageUri != null) {
                                Modifier.contentReceiver(object : ReceiveContentListener {
                                    override fun onReceive(transferableContent: TransferableContent): TransferableContent? {
                                        if (!transferableContent.hasMediaType(MediaType.Image)) {
                                            return transferableContent
                                        }
                                        return transferableContent.consume { item ->
                                            val uri = item.uri
                                            if (uri != null) {
                                                onAddImageUri(uri)
                                                true
                                            } else false
                                        }
                                    }
                                })
                            } else Modifier
                        ),
                )
            }
        }
        if (attached.isNotEmpty() && !submitting) {
            Spacer(Modifier.height(10.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
            ) {
                attached.toList().forEach { item ->
                    Box(
                        Modifier
                            .size(68.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .border(1.dp, arta.border, RoundedCornerShape(12.dp))
                            .clickable(enabled = !item.isVideo) { onEditAttach(item) },
                    ) {
                        if (item.isVideo) {
                            Box(
                                Modifier
                                    .fillMaxSize()
                                    .background(Color(0xFF141416)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("▶", fontSize = 22.sp, color = Color.White)
                            }
                        } else {
                            AsyncImage(
                                model = item.uri,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize(),
                            )
                        }
                        if (!item.isVideo) {
                            Box(
                                Modifier
                                    .align(Alignment.BottomCenter)
                                    .fillMaxWidth()
                                    .background(Color(0xCC000000))
                                    .padding(vertical = 2.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        ArtaIcons.pencil,
                                        contentDescription = "Edit",
                                        tint = Color.White,
                                        modifier = Modifier.size(10.dp),
                                    )
                                    Spacer(Modifier.width(3.dp))
                                    Text(
                                        "Edit",
                                        fontSize = 9.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                    )
                                }
                            }
                        }
                        if (item.spoiler) {
                            Box(
                                Modifier
                                    .align(Alignment.TopStart)
                                    .padding(3.dp)
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(Color(0xD9000000))
                                    .padding(horizontal = 4.dp, vertical = 2.dp),
                            ) {
                                Text("Spoiler", fontSize = 8.sp, fontWeight = FontWeight.Bold, color = Color.White)
                            }
                        }
                        Box(
                            Modifier
                                .align(Alignment.TopEnd)
                                .padding(3.dp)
                                .size(20.dp)
                                .clip(CircleShape)
                                .background(Color(0xB3000000))
                                .clickable { attached.remove(item) },
                            contentAlignment = Alignment.Center,
                        ) {
                            Text("✕", fontSize = 11.sp, color = Color.White, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Box(
            Modifier
                .fillMaxWidth()
                .height(0.8.dp)
                .background(if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7))
        )
        Spacer(Modifier.height(8.dp))
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 2.dp),
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (arta.isDark) Color(0xFF27272A).copy(alpha = 0.5f) else Color(0xFFF4F4F5))
                    .clickable(enabled = !submitting && !uploading, onClick = onPickPhotos),
            ) {
                Icon(ArtaIcons.photoImg, "Attach photo", tint = arta.accent, modifier = Modifier.size(17.dp))
            }
            Spacer(Modifier.width(6.dp))
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (arta.isDark) Color(0xFF27272A).copy(alpha = 0.5f) else Color(0xFFF4F4F5))
                    .clickable(enabled = !submitting && !uploading && attached.size < 4, onClick = onPickVideo),
            ) {
                Text("▶", fontSize = 15.sp, color = arta.accent)
            }
            Spacer(Modifier.width(10.dp))
            Text(
                text = "Tips drag attention — keep it respectful.",
                style = ArtaTypography.labelSmall,
                color = arta.textHandle,
                modifier = Modifier.weight(1f),
            )
            if (draft.isBlank() && !submitting) {
                Box(
                    Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .clickable(onClick = onCollapse),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(ArtaIcons.caretUp, "Collapse", tint = arta.textHandle, modifier = Modifier.size(15.dp))
                }
                Spacer(Modifier.width(8.dp))
            }
            val postBtnShape = RoundedCornerShape(10.dp)
            Box(
                Modifier
                    .clip(postBtnShape)
                    .background(if (ready) arta.accent else if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7))
                    .clickable(enabled = ready, onClick = onSubmit)
                    .padding(horizontal = 20.dp, vertical = 9.dp),
            ) {
                Text(
                    if (submitting) "Posting..." else if (uploading) "Uploading..." else "Post",
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.5.sp),
                    color = if (ready) Color.White else arta.textHandle,
                )
            }
        }
    }
}
