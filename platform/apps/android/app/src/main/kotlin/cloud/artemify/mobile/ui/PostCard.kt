package cloud.artemify.mobile.ui

import android.content.Intent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.timeAgo
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.PostCard
import cloud.artemify.mobile.ui.SocialAvatar
import cloud.artemify.mobile.ui.VerifiedBadge
import cloud.artemify.mobile.ui.isRtlText

import android.widget.Toast
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import cloud.artemify.mobile.data.AppGraph
import kotlinx.coroutines.launch

@Composable
fun PostCard(
    post: SocialPost,
    saved: Boolean,
    onVote: (String) -> Unit,
    onSave: (String) -> Unit,
    onAuthorClick: () -> Unit = {},
    onAuthorPosts: () -> Unit = {},
    onOpenPost: () -> Unit = {},
    onDelete: () -> Unit = {},
    onOpenProfile: (String) -> Unit = {},
    ownUsername: String = "",
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var commentsOpen by rememberSaveable { mutableStateOf(false) }
    var shareModalOpen by rememberSaveable { mutableStateOf(false) }
    var editDialogOpen by rememberSaveable { mutableStateOf(false) }
    var localBody by rememberSaveable(post.id) { mutableStateOf(post.body) }
    var editBodyText by rememberSaveable(post.id, editDialogOpen) { mutableStateOf(localBody) }
    var savingEdit by remember { mutableStateOf(false) }
    val isMine = ownUsername.isNotEmpty() && ownUsername == post.authorUsername

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .background(arta.surfaceMuted, cardShape)
            .border(BorderStroke(1.dp, if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7)), cardShape)
            .padding(12.dp),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            VoteRail(voted = post.hasVoted, voteCount = post.voteCount, onVote = { onVote(post.id) })
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                // Header matches the web card: avatar + name (+ you-chip)
                // with "@user · time · in group" on its own line beneath.
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.clickable(onClick = onAuthorClick),
                ) {
                    val authorName = post.authorDisplayName.ifBlank { "@" + post.authorUsername }
                    SocialAvatar(
                        url = post.authorAvatarUrl,
                        username = post.authorUsername,
                        displayName = authorName,
                        sizeDp = 36,
                    )
                    Spacer(Modifier.width(8.dp))
                    Column(Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = authorName,
                                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 14.sp),
                                color = arta.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (post.authorVerified) {
                                Spacer(Modifier.width(4.dp))
                                VerifiedBadge(14)
                            }
                        }
                        Text(
                            text = "@" + post.authorUsername + " · " + timeAgo(post.createdAt) +
                                (if (post.groupSlug.isNotEmpty()) " · in " + post.groupSlug else ""),
                            style = ArtaTypography.labelMedium,
                            color = arta.textHandle,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (isMine) {
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "you",
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                            color = arta.textHandle,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(if (arta.isDark) Color(0x0DFFFFFF) else Color(0xFFF4F4F5))
                                .padding(horizontal = 6.dp, vertical = 2.dp),
                        )
                    }
                }

                if (localBody.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    MdMessageBody(
                        text = localBody,
                        ink = if (arta.isDark) Color(0xFFE4E4E8) else Color(0xFF18181B),
                        accent = arta.accent,
                        fillMaxWidth = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .combinedClickable(
                                onClick = onOpenPost,
                                onDoubleClick = { if (!post.hasVoted) onVote(post.id) },
                            ),
                    )
                }

                // Plugin slots (server-driven UI): the only web scope.
                if (post.pluginStack.isNotEmpty()) {
                    post.pluginStack.forEach { slot ->
                        Spacer(Modifier.height(10.dp))
                        PluginBlock(slug = slot.pluginSlug, props = slot.props)
                    }
                } else if (post.pluginId.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    // Single-plugin posts carry the component id directly.
                    PluginBlock(slug = post.pluginId, props = null, componentIdHint = post.pluginId)
                }

                if (post.media.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    MediaGrid(post, onDoubleTapVote = { onVote(post.id) })
                }

                Spacer(Modifier.height(8.dp))
                ActionRow(
                    commentCount = post.commentCount,
                    saved = saved,
                    isMine = isMine,
                    onComment = { commentsOpen = !commentsOpen },
                    onSave = { onSave(post.id) },
                    onDelete = onDelete,
                    onShare = { shareModalOpen = true },
                    onEdit = if (isMine) { { editDialogOpen = true } } else null,
                )
            }
        }

        if (editDialogOpen) {
            androidx.compose.ui.window.Dialog(
                onDismissRequest = { if (!savingEdit) editDialogOpen = false },
                properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.65f))
                        .clickable(
                            indication = null,
                            interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                        ) { if (!savingEdit) editDialogOpen = false },
                    contentAlignment = Alignment.Center,
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth(0.92f)
                            .clip(RoundedCornerShape(24.dp))
                            .background(if (arta.isDark) Color(0xFF161618) else Color(0xFFFFFFFF))
                            .border(1.dp, if (arta.isDark) Color(0xFF2C2C30) else Color(0xFFE4E4E7), RoundedCornerShape(24.dp))
                            .clickable(
                                indication = null,
                                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                            ) { /* prevent dismiss */ }
                            .padding(20.dp),
                    ) {
                        // Header
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(38.dp)
                                    .clip(CircleShape)
                                    .background(arta.accent.copy(alpha = 0.15f)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = ArtaIcons.pencil,
                                    contentDescription = null,
                                    tint = arta.accent,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(
                                    "Edit Post",
                                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = arta.textPrimary,
                                )
                                Text(
                                    "Make changes to your published post",
                                    style = ArtaTypography.labelSmall,
                                    color = arta.textHandle,
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .size(32.dp)
                                    .clip(CircleShape)
                                    .background(if (arta.isDark) Color(0xFF242428) else Color(0xFFF4F4F5))
                                    .clickable { if (!savingEdit) editDialogOpen = false },
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = ArtaIcons.close,
                                    contentDescription = "Close",
                                    tint = arta.textHandle,
                                    modifier = Modifier.size(14.dp),
                                )
                            }
                        }

                        Spacer(Modifier.height(16.dp))

                        // Text Area Input
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (arta.isDark) Color(0xFF1E1E22) else Color(0xFFF7F7F8))
                                .border(1.dp, if (arta.isDark) Color(0xFF333338) else Color(0xFFE0E0E4), RoundedCornerShape(16.dp))
                                .padding(14.dp),
                        ) {
                            androidx.compose.foundation.text.BasicTextField(
                                value = editBodyText,
                                onValueChange = { editBodyText = it },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 100.dp, max = 220.dp),
                                textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary),
                                decorationBox = { innerTextField ->
                                    if (editBodyText.isEmpty()) {
                                        Text("What's on your mind?", style = ArtaTypography.bodyMedium, color = arta.textHandle)
                                    }
                                    innerTextField()
                                },
                            )
                        }

                        Spacer(Modifier.height(18.dp))

                        // Actions Row
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(44.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(if (arta.isDark) Color(0xFF222226) else Color(0xFFEDEDF0))
                                    .clickable(enabled = !savingEdit) { editDialogOpen = false },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("Cancel", color = arta.textHandle, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            }
                            Box(
                                modifier = Modifier
                                    .weight(1.3f)
                                    .height(44.dp)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(
                                        if (editBodyText.trim().isNotEmpty() && !savingEdit) arta.accent
                                        else arta.accent.copy(alpha = 0.4f)
                                    )
                                    .clickable(enabled = !savingEdit && editBodyText.trim().isNotEmpty()) {
                                        scope.launch {
                                            savingEdit = true
                                            val trimmed = editBodyText.trim()
                                            try {
                                                val ok = AppGraph.api.editPost(post.id, trimmed)
                                                if (ok) {
                                                    localBody = trimmed
                                                    editDialogOpen = false
                                                    Toast.makeText(context, "Post updated", Toast.LENGTH_SHORT).show()
                                                } else {
                                                    Toast.makeText(context, "Failed to update post", Toast.LENGTH_SHORT).show()
                                                }
                                            } catch (err: Exception) {
                                                Toast.makeText(context, err.message ?: "Edit failed", Toast.LENGTH_SHORT).show()
                                            } finally {
                                                savingEdit = false
                                            }
                                        }
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                if (savingEdit) {
                                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                                } else {
                                    Text("Save Changes", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                                }
                            }
                        }
                    }
                }
            }
        }

        if (shareModalOpen) {
            SharePostSheet(
                post = post,
                onDismiss = { shareModalOpen = false },
            )
        }

        if (commentsOpen) {
            Spacer(Modifier.height(10.dp))
        }
        // Smooth expand/collapse — the section grows in instead of popping.
        AnimatedVisibility(
            visible = commentsOpen,
            enter = expandVertically(
                expandFrom = Alignment.Top,
                animationSpec = tween(280, easing = FastOutSlowInEasing),
            ) + fadeIn(tween(220, easing = FastOutSlowInEasing)),
            exit = shrinkVertically(
                shrinkTowards = Alignment.Top,
                animationSpec = tween(220, easing = FastOutSlowInEasing),
            ) + fadeOut(tween(160)),
        ) {
            InlineComments(post, onOpenProfile)
        }
    }
}






