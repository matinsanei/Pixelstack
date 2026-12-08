package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialMessage
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.ChatAvatar
import cloud.artemify.mobile.ui.ChatUiTheme
import kotlinx.coroutines.launch

/**
 * Enterprise Native-style Forward Sheet:
 * Allows user to choose destination chats/groups/channels or Saved Messages,
 * preview the forwarded quotation, and send it directly with proper attribution.
 */
@Composable
internal fun ForwardMessageDialog(
    message: SocialMessage,
    senderDisplayName: String,
    theme: ChatUiTheme,
    accent: Color,
    /** "g:…"/"c:…"/"r:…" when the forwarded message came from a room. */
    srcRoom: String? = null,
    onDismiss: () -> Unit,
    onForwarded: (targetName: String, targetRoom: String) -> Unit = { _, _ -> },
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var searchQuery by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }

    // Aggregate destinations from InboxCache
    val allTargets = remember {
        val list = mutableListOf<ForwardTarget>()
        // Saved Messages at the top
        list.add(
            ForwardTarget(
                key = "saved_messages",
                title = "Saved Messages",
                subtitle = "Forward to yourself",
                avatarUrl = "",
                isSaved = true,
            )
        )
        // Active conversations
        InboxCache.conversations.orEmpty().forEach { c ->
            list.add(
                ForwardTarget(
                    key = c.partnerUsername,
                    title = c.partnerDisplayName.ifBlank { c.partnerUsername },
                    subtitle = c.lastMessage,
                    avatarUrl = c.partnerAvatarUrl,
                    isRoom = false,
                )
            )
        }
        // Active group/channel rooms
        InboxCache.rooms.forEach { r ->
            list.add(
                ForwardTarget(
                    key = r.room,
                    title = r.name.ifBlank { r.room },
                    subtitle = "Group / Channel",
                    avatarUrl = r.avatarUrl,
                    isRoom = true,
                )
            )
        }
        list
    }

    val selectedTargets = remember { mutableStateListOf<ForwardTarget>() }

    val filteredTargets = remember(searchQuery, allTargets) {
        if (searchQuery.isBlank()) allTargets
        else {
            val q = searchQuery.trim().lowercase()
            allTargets.filter { it.title.lowercase().contains(q) || it.subtitle.lowercase().contains(q) }
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.94f)
                .fillMaxHeight(0.82f)
                .clip(RoundedCornerShape(24.dp)),
            color = theme.panel,
            border = androidx.compose.foundation.BorderStroke(1.dp, theme.hairline),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(16.dp),
            ) {
                // Header
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            "Forward Message",
                            style = ArtaTypography.titleMedium,
                            color = theme.ink,
                        )
                        Text(
                            if (selectedTargets.isEmpty()) "Select destination chats" else "${selectedTargets.size} chats selected",
                            style = ArtaTypography.labelSmall,
                            color = theme.inkSoft,
                        )
                    }
                    TextButton(onClick = onDismiss) {
                        Text("Cancel", color = theme.inkSoft)
                    }
                }

                Spacer(Modifier.height(10.dp))

                // Search Box
                OutlinedTextField(
                    value = searchQuery,
                    onValueChange = { searchQuery = it },
                    placeholder = { Text("Search chats, groups…", color = theme.inkSoft, style = ArtaTypography.bodySmall) },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = theme.hairline.copy(alpha = 0.35f),
                        unfocusedContainerColor = theme.hairline.copy(alpha = 0.2f),
                        focusedBorderColor = accent,
                        unfocusedBorderColor = Color.Transparent,
                        focusedTextColor = theme.ink,
                        unfocusedTextColor = theme.ink,
                    ),
                    leadingIcon = {
                        Icon(imageVector = ArtaIcons.search, contentDescription = null, tint = theme.inkSoft, modifier = Modifier.size(16.dp))
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp),
                )

                Spacer(Modifier.height(10.dp))

                // Target Chats List
                LazyColumn(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    items(filteredTargets, key = { it.key }) { target ->
                        val isSelected = selectedTargets.contains(target)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (isSelected) accent.copy(alpha = 0.12f) else Color.Transparent)
                                .clickable {
                                    if (isSelected) selectedTargets.remove(target)
                                    else selectedTargets.add(target)
                                }
                                .padding(horizontal = 8.dp, vertical = 6.dp),
                        ) {
                            if (target.isSaved) {
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(42.dp)
                                        .clip(CircleShape)
                                        .background(accent),
                                ) {
                                    Icon(
                                        imageVector = ArtaIcons.bookmark,
                                        contentDescription = null,
                                        tint = Color.White,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                            } else {
                                ChatAvatar(
                                    url = target.avatarUrl,
                                    name = target.title,
                                    size = 42.dp,
                                    theme = theme,
                                    onClick = null,
                                )
                            }

                            Spacer(Modifier.width(12.dp))

                            Column(Modifier.weight(1f)) {
                                Text(
                                    target.title,
                                    style = ArtaTypography.titleSmall,
                                    color = theme.ink,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    target.subtitle,
                                    style = ArtaTypography.labelSmall,
                                    color = theme.inkSoft,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }

                            Checkbox(
                                checked = isSelected,
                                onCheckedChange = { chk ->
                                    if (chk) selectedTargets.add(target) else selectedTargets.remove(target)
                                },
                                colors = CheckboxDefaults.colors(
                                    checkedColor = accent,
                                    uncheckedColor = theme.inkSoft,
                                ),
                            )
                        }
                    }
                }

                Spacer(Modifier.height(8.dp))

                // Message Preview Box (Native style quote bar)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(theme.hairline.copy(alpha = 0.35f))
                        .padding(10.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .width(3.dp)
                                .height(32.dp)
                                .background(accent),
                        )
                        Spacer(Modifier.width(8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                "Forwarded from ${senderDisplayName.ifBlank { message.senderUsername ?: "User" }}",
                                style = ArtaTypography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = accent,
                            )
                            Text(
                                message.body.ifBlank { if (!message.url.isNullOrEmpty()) "[Photo / Media]" else "Message" },
                                style = ArtaTypography.bodySmall,
                                color = theme.inkSoft,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }

                Spacer(Modifier.height(10.dp))

                // Forward Action Button
                Button(
                    enabled = selectedTargets.isNotEmpty() && !sending,
                    onClick = {
                        sending = true
                        scope.launch {
                            try {
                                // Server-side forward (POST /messages/forward):
                                // copies text + media and stamps the
                                // "Forwarded from" attribution there — no
                                // client-side prefix.
                                var firstOk: String? = null
                                selectedTargets.forEach { target ->
                                    if (firstOk == null) firstOk = target.key
                                    if (target.isSaved) {
                                        runCatching { AppGraph.api.toggleSaveMessage(message.id, srcRoom) }
                                    } else if (target.isRoom) {
                                        runCatching {
                                            AppGraph.api.forwardMessage(
                                                id = message.id,
                                                srcRoom = srcRoom,
                                                room = target.key,
                                            )
                                        }.getOrThrow()
                                    } else {
                                        val peer = target.key
                                            .removePrefix("dm:")
                                            .removePrefix("direct:")
                                            .trimStart('@')
                                        AppGraph.api.forwardMessage(
                                            id = message.id,
                                            srcRoom = srcRoom,
                                            peer = peer,
                                        )
                                    }
                                }
                                val first = selectedTargets.firstOrNull()
                                Toast.makeText(
                                    context,
                                    "Message forwarded to ${if (selectedTargets.size == 1) first?.title ?: "chat" else "${selectedTargets.size} chats"}",
                                    Toast.LENGTH_SHORT,
                                ).show()
                                if (first != null) {
                                    onForwarded(first.title, first.key)
                                }
                                onDismiss()
                            } catch (err: Exception) {
                                Toast.makeText(context, err.message ?: "Forward failed", Toast.LENGTH_SHORT).show()
                            } finally {
                                sending = false
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = accent),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    if (sending) {
                        CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    } else {
                        Text(
                            if (selectedTargets.isEmpty()) "Select chats to forward" else "Send to ${selectedTargets.size} ${if (selectedTargets.size == 1) "chat" else "chats"}",
                            style = ArtaTypography.labelLarge,
                            color = Color.White,
                        )
                    }
                }
            }
        }
    }
}

private data class ForwardTarget(
    val key: String,
    val title: String,
    val subtitle: String,
    val avatarUrl: String,
    val isRoom: Boolean = false,
    val isSaved: Boolean = false,
)
