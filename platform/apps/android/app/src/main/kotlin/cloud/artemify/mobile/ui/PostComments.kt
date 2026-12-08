package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthException
import cloud.artemify.mobile.data.SocialComment
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.timeAgo
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.SocialAvatar
import cloud.artemify.mobile.ui.VerifiedBadge
import cloud.artemify.mobile.ui.isRtlText
import kotlin.math.min
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

@Composable
internal fun InlineComments(post: SocialPost, onOpenProfile: (String) -> Unit) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val postId = post.id
    var comments by remember(postId) { mutableStateOf<List<SocialComment>?>(null) }
    var error by remember(postId) { mutableStateOf(false) }
    var draft by remember(postId) { mutableStateOf("") }
    var sending by remember(postId) { mutableStateOf(false) }

    LaunchedEffect(postId) {
        try {
            comments = AppGraph.api.postComments(postId)
        } catch (err: Exception) {
            error = true
        }
    }

    val sendReply = {
        val text = draft.trim()
        if (text.isNotEmpty() && !sending) {
            sending = true
            CoroutineScope(Dispatchers.Main.immediate).launch {
                try {
                    val created = AppGraph.api.createComment(postId, text)
                    comments = (comments ?: emptyList()) + created
                    draft = ""
                } catch (err: Exception) {
                    if (err is cloud.artemify.mobile.data.AuthException) {
                        Toast.makeText(context, "Sign in to reply.", Toast.LENGTH_SHORT).show()
                    } else {
                        Toast.makeText(context, "Reply failed — try again", Toast.LENGTH_SHORT).show()
                    }
                } finally {
                    sending = false
                }
            }
        }
    }
    Unit

    Column(Modifier.fillMaxWidth()) {
        // Divider — the requested separator line between post and replies.
        Box(
            Modifier
                .fillMaxWidth()
                .padding(vertical = 2.dp)
                .height(1.dp)
                .background(if (arta.isDark) Color(0x0FFFFFFF) else Color(0xFFECECEE)),
        )

        when {
            error -> Text(
                "Comments unavailable",
                style = ArtaTypography.labelMedium,
                color = arta.textHandle,
            )
            comments == null -> Box(
                Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp)
                    .height(40.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (arta.isDark) Color(0x0DFFFFFF) else Color(0xFFF1F2F4)),
            )
            else -> {
                val all = comments.orEmpty()
                val shown = all.take(4)
                shown.forEach { item ->
                    val isRtl = isRtlText(item.body)
                    // Sleek enterprise reply card
                    Row(
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 8.dp),
                    ) {
                        val commentName = item.authorDisplayName.ifBlank { "@" + item.authorUsername }
                        SocialAvatar(
                            url = item.authorAvatarUrl,
                            username = item.authorUsername,
                            displayName = commentName,
                            sizeDp = 32,
                        )
                        Column(
                            Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (arta.isDark) Color(0xFF1F1F24) else Color(0xFFF6F7F9))
                                .border(
                                    1.dp,
                                    if (arta.isDark) Color(0xFF2F2F36) else Color(0xFFE2E4E9),
                                    RoundedCornerShape(14.dp),
                                )
                                .clickable { onOpenProfile(item.authorUsername) }
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.fillMaxWidth(),
                            ) {
                                Text(
                                    commentName,
                                    style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.Bold, fontSize = 12.5.sp),
                                    color = arta.textPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false),
                                )
                                if (item.authorVerified) {
                                    Spacer(Modifier.width(4.dp))
                                    VerifiedBadge(12)
                                }
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    "@" + item.authorUsername,
                                    style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                                    color = arta.textHandle,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false),
                                )
                                Spacer(Modifier.weight(1f))
                                Text(
                                    timeAgo(item.createdAt),
                                    style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                                    color = arta.textHandle,
                                )
                            }
                            Spacer(Modifier.height(4.dp))
                            CompositionLocalProvider(
                                LocalLayoutDirection provides if (isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr,
                            ) {
                                Text(
                                    item.body,
                                    textAlign = if (isRtl) TextAlign.Right else TextAlign.Start,
                                    style = ArtaTypography.bodyMedium.copy(
                                        fontSize = 13.5.sp,
                                        lineHeight = 22.sp,
                                        color = if (arta.isDark) Color(0xFFE4E4E8) else Color(0xFF18181B),
                                    ),
                                    modifier = Modifier.fillMaxWidth(),
                                )
                            }
                        }
                    }
                }
                if (all.size > shown.size) {
                    Text(
                        "View ${all.size - shown.size} more replies →",
                        style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = arta.accent,
                        modifier = Modifier.padding(top = 8.dp, start = 4.dp),
                    )
                }
            }
        }

        // Composer AFTER the replies — field + Reply button in one row.
        Column(Modifier.fillMaxWidth()) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .padding(top = 10.dp, bottom = 8.dp)
                    .height(1.dp)
                    .background(if (arta.isDark) Color(0x0FFFFFFF) else Color(0xFFECECEE)),
            )
            // Field and Reply pill ride the same row and share one height.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(IntrinsicSize.Min),
            ) {
                val isRtl = isRtlText(draft)
                CompositionLocalProvider(
                    LocalLayoutDirection provides (if (isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr),
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (arta.isDark) Color(0xFF1B1B1F) else Color(0xFFF7F7F9))
                            .border(
                                1.dp,
                                if (arta.isDark) Color(0xFF34343A) else Color(0xFFDDDEE3),
                                RoundedCornerShape(12.dp),
                            )
                            .padding(horizontal = 14.dp, vertical = 11.dp),
                        contentAlignment = Alignment.CenterStart,
                    ) {
                        BasicTextField(
                            value = draft,
                            onValueChange = { draft = it },
                            enabled = !sending,
                            modifier = Modifier.fillMaxWidth(),
                            textStyle = ArtaTypography.bodyMedium.copy(
                                color = arta.textPrimary,
                                fontSize = 14.sp,
                                textAlign = if (isRtl) TextAlign.Right else TextAlign.Left,
                                textDirection = if (isRtl) TextDirection.Rtl else TextDirection.Ltr,
                            ),
                            cursorBrush = SolidColor(arta.accent),
                            decorationBox = { inner ->
                                Box(
                                    modifier = Modifier.fillMaxWidth(),
                                    contentAlignment = Alignment.CenterStart,
                                ) {
                                    if (draft.isEmpty()) {
                                        Text(
                                            "Write a reply...",
                                            style = ArtaTypography.bodyMedium.copy(fontSize = 14.sp),
                                            color = arta.textHandle,
                                            textAlign = if (isRtl) TextAlign.Right else TextAlign.Left,
                                            modifier = Modifier.fillMaxWidth(),
                                        )
                                    }
                                    inner()
                                }
                            },
                        )
                    }
                }
                Spacer(Modifier.width(8.dp))
                ReplyButton(
                    ready = draft.isNotBlank() && !sending,
                    sending = sending,
                    onSend = { sendReply() },
                    modifier = Modifier.fillMaxHeight(),
                )
            }
        }
    }
}

/** Modern clean Reply button */
@Composable
internal fun ReplyButton(ready: Boolean, sending: Boolean, onSend: () -> Unit, modifier: Modifier = Modifier) {
    val arta = LocalArta.current
    val btnShape = RoundedCornerShape(10.dp)
    val btnBg = if (ready) arta.accent else if (arta.isDark) Color(0xFF26262B) else Color(0xFFE4E4E7)

    Box(
        modifier = modifier
            .shadow(
                elevation = if (ready) 2.dp else 0.dp,
                shape = btnShape,
                clip = false,
            )
            .clip(btnShape)
            .background(btnBg)
            .clickable(enabled = ready && !sending, onClick = onSend)
            .padding(horizontal = 18.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = if (sending) "…" else "Reply",
            style = ArtaTypography.bodyMedium.copy(fontSize = 13.5.sp, fontWeight = FontWeight.Bold),
            color = if (ready) Color.White else arta.textHandle,
        )
    }
}







