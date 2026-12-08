package cloud.artemify.mobile.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialConversation
import cloud.artemify.mobile.data.SocialPost
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * SharePostSheet — Enterprise share & forward sheet.
 * Allows forwarding a post directly to DMs/inbox contacts from the Messages section,
 * or sharing externally to Android system share intent and copying link.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SharePostSheet(
    post: SocialPost,
    onDismiss: () -> Unit,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    var conversations by remember { mutableStateOf<List<SocialConversation>?>(null) }
    var loadingChats by remember { mutableStateOf(true) }
    var sendingUsername by remember { mutableStateOf<String?>(null) }
    var sentUsernames by remember { mutableStateOf(setOf<String>()) }

    val postUrl = "https://artemify.cloud/feed/post/${post.id}"

    LaunchedEffect(Unit) {
        try {
            val list = AppGraph.api.conversations() ?: emptyList()
            conversations = list
        } catch (_: Exception) {
            conversations = emptyList()
        } finally {
            loadingChats = false
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = if (arta.isDark) Color(0xFF141416) else Color(0xFFFFFFFF),
        tonalElevation = 8.dp,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 32.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            // Header
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    text = "Share & Forward",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold, fontSize = 16.sp),
                    color = arta.textPrimary,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .background(if (arta.isDark) Color(0x1AFFFFFF) else Color(0xFFF4F4F5))
                        .clickable(onClick = onDismiss),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.close,
                        contentDescription = "Close",
                        tint = arta.textHandle,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }

            // Post preview snippet
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (arta.isDark) Color(0xFF1E1E22) else Color(0xFFF6F7F9))
                    .border(
                        1.dp,
                        if (arta.isDark) Color(0xFF2E2E36) else Color(0xFFE4E4E8),
                        RoundedCornerShape(14.dp),
                    )
                    .padding(12.dp),
            ) {
                SocialAvatar(
                    url = post.authorAvatarUrl,
                    username = post.authorUsername,
                    displayName = post.authorDisplayName,
                    sizeDp = 38,
                )
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        text = post.authorDisplayName.ifBlank { "@" + post.authorUsername },
                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.5.sp),
                        color = arta.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = post.body.ifBlank { "Post with media" },
                        style = ArtaTypography.labelMedium.copy(fontSize = 12.sp),
                        color = arta.textHandle,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            // Section: Direct contacts from Messages
            Text(
                text = "Send via Direct Message",
                style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
                color = arta.textHandle,
            )

            when {
                loadingChats -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(100.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        CircularProgressIndicator(
                            strokeWidth = 2.dp,
                            modifier = Modifier.size(24.dp),
                            color = arta.accent,
                        )
                    }
                }
                conversations.isNullOrEmpty() -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (arta.isDark) Color(0x0DFFFFFF) else Color(0xFFFAFAFA))
                            .padding(vertical = 16.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "No recent chats found",
                            style = ArtaTypography.bodySmall,
                            color = arta.textHandle,
                        )
                    }
                }
                else -> {
                    val chatList = conversations.orEmpty().take(5)
                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height((chatList.size * 56).coerceAtMost(220).dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        items(chatList, key = { it.partnerUsername }) { chat ->
                            val isSent = chat.partnerUsername in sentUsernames
                            val isSending = chat.partnerUsername == sendingUsername

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(if (arta.isDark) Color(0xFF1B1B1F) else Color(0xFFF9F9FA))
                                    .border(
                                        1.dp,
                                        if (arta.isDark) Color(0xFF28282E) else Color(0xFFEBECEF),
                                        RoundedCornerShape(12.dp),
                                    )
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                            ) {
                                SocialAvatar(
                                    url = chat.partnerAvatarUrl,
                                    username = chat.partnerUsername,
                                    displayName = chat.partnerDisplayName,
                                    sizeDp = 34,
                                )
                                Spacer(Modifier.width(10.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = chat.partnerDisplayName.ifBlank { "@" + chat.partnerUsername },
                                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold, fontSize = 13.sp),
                                        color = arta.textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = "@" + chat.partnerUsername,
                                        style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                                        color = arta.textHandle,
                                        maxLines = 1,
                                    )
                                }
                                Spacer(Modifier.width(8.dp))

                                // Modern Clean Send Button
                                val sendBtnShape = RoundedCornerShape(8.dp)
                                Box(
                                    modifier = Modifier
                                        .clip(sendBtnShape)
                                        .background(
                                            if (isSent) Color(0xFF10B981) else arta.accent
                                        )
                                        .clickable(enabled = !isSending && !isSent) {
                                            sendingUsername = chat.partnerUsername
                                            scope.launch {
                                                try {
                                                    AppGraph.api.sendDm(chat.partnerUsername, postUrl)
                                                    sentUsernames = sentUsernames + chat.partnerUsername
                                                    Toast.makeText(
                                                        context,
                                                        "Sent to @${chat.partnerUsername}",
                                                        Toast.LENGTH_SHORT,
                                                    ).show()
                                                    delay(600)
                                                    onDismiss()
                                                } catch (err: Exception) {
                                                    Toast.makeText(context, "Failed to send", Toast.LENGTH_SHORT).show()
                                                } finally {
                                                    sendingUsername = null
                                                }
                                            }
                                        }
                                        .padding(horizontal = 14.dp, vertical = 7.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = when {
                                            isSending -> "…"
                                            isSent -> "Sent ✓"
                                            else -> "Send"
                                        },
                                        style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.Bold, fontSize = 12.sp),
                                        color = Color.White,
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Divider
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(if (arta.isDark) Color(0xFF26262B) else Color(0xFFEBECEF)),
            )

            // Section: External share options
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                // External App Share Button
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (arta.isDark) Color(0xFF202025) else Color(0xFFF1F2F5))
                        .border(
                            1.dp,
                            if (arta.isDark) Color(0xFF32323A) else Color(0xFFDDDEE3),
                            RoundedCornerShape(12.dp),
                        )
                        .clickable {
                            val intent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_TEXT, postUrl)
                            }
                            runCatching {
                                context.startActivity(Intent.createChooser(intent, "Share post"))
                                onDismiss()
                            }
                        }
                        .padding(vertical = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.share2,
                            contentDescription = "External Share",
                            tint = arta.textPrimary,
                            modifier = Modifier.size(16.dp),
                        )
                        Text(
                            text = "Share via...",
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
                            color = arta.textPrimary,
                        )
                    }
                }

                // Copy Link Button
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (arta.isDark) Color(0xFF202025) else Color(0xFFF1F2F5))
                        .border(
                            1.dp,
                            if (arta.isDark) Color(0xFF32323A) else Color(0xFFDDDEE3),
                            RoundedCornerShape(12.dp),
                        )
                        .clickable {
                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            clipboard.setPrimaryClip(ClipData.newPlainText("Post link", postUrl))
                            Toast.makeText(context, "Link copied to clipboard", Toast.LENGTH_SHORT).show()
                            onDismiss()
                        }
                        .padding(vertical = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.link,
                            contentDescription = "Copy Link",
                            tint = arta.textPrimary,
                            modifier = Modifier.size(16.dp),
                        )
                        Text(
                            text = "Copy link",
                            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
                            color = arta.textPrimary,
                        )
                    }
                }
            }
        }
    }
}
