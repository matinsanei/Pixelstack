package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialConversation
import kotlinx.coroutines.launch

@Composable
internal fun SettingsGroupCard(
    theme: ChatUiTheme,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(theme.panel)
            .border(1.dp, theme.hairline, RoundedCornerShape(16.dp)),
        content = content,
    )
}

@Composable
internal fun SettingsItem(
    icon: ImageVector,
    label: String,
    subtitle: String? = null,
    value: String? = null,
    theme: ChatUiTheme,
    accent: Color,
    enabled: Boolean = true,
    trailing: @Composable (() -> Unit)? = null,
    onClick: (() -> Unit)? = null,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = enabled && onClick != null) { onClick?.invoke() }
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(CircleShape)
                .background(accent.copy(alpha = 0.12f)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(18.dp),
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(
                text = label,
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                color = theme.ink,
            )
            if (!subtitle.isNullOrEmpty()) {
                Text(
                    text = subtitle,
                    style = ArtaTypography.labelSmall,
                    color = theme.inkSoft,
                )
            }
        }
        if (trailing != null) {
            trailing()
        } else if (value != null) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = value,
                    style = ArtaTypography.bodyMedium,
                    color = theme.inkSoft,
                )
                if (onClick != null) {
                    Spacer(Modifier.width(6.dp))
                    Icon(
                        imageVector = ArtaIcons.chevronRight,
                        contentDescription = null,
                        tint = theme.inkSoft.copy(alpha = 0.5f),
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        } else if (onClick != null) {
            Icon(
                imageVector = ArtaIcons.chevronRight,
                contentDescription = null,
                tint = theme.inkSoft.copy(alpha = 0.5f),
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

@Composable
internal fun SettingsDivider(theme: ChatUiTheme) {
    HorizontalDivider(
        modifier = Modifier.padding(start = 58.dp),
        color = theme.hairline.copy(alpha = 0.5f),
        thickness = 0.5.dp,
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun AddMemberSheet(
    kind: String,
    slug: String,
    existingUsernames: Set<String>,
    theme: ChatUiTheme,
    accent: Color,
    onMemberAdded: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var query by remember { mutableStateOf("") }
    var addingUser by remember { mutableStateOf<String?>(null) }
    var conversations by remember { mutableStateOf<List<SocialConversation>?>(null) }
    var loadingChats by remember { mutableStateOf(true) }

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
        containerColor = theme.panel,
        tonalElevation = 8.dp,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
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
                    text = if (kind == "channels") "Add Subscribers" else "Add Members",
                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = theme.ink,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .background(theme.hairline.copy(alpha = 0.5f))
                        .clickable(onClick = onDismiss),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.close,
                        contentDescription = "Close",
                        tint = theme.inkSoft,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }

            // Direct username input
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                placeholder = { Text("Search by username...", color = theme.inkSoft) },
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = accent,
                    unfocusedBorderColor = theme.hairline,
                    focusedTextColor = theme.ink,
                    unfocusedTextColor = theme.ink,
                ),
                trailingIcon = {
                    val clean = query.trim().removePrefix("@")
                    if (clean.isNotBlank()) {
                        Text(
                            text = if (addingUser == clean) "Adding..." else "Add",
                            style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
                            color = accent,
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .clickable(enabled = addingUser == null) {
                                    scope.launch {
                                        addingUser = clean
                                        try {
                                            if (AppGraph.api.addSpaceMember(kind, slug, clean)) {
                                                onMemberAdded(clean)
                                                android.widget.Toast.makeText(context, "Added @$clean", android.widget.Toast.LENGTH_SHORT).show()
                                                query = ""
                                            } else {
                                                android.widget.Toast.makeText(context, "Failed to add user", android.widget.Toast.LENGTH_SHORT).show()
                                            }
                                        } catch (err: Exception) {
                                            android.widget.Toast.makeText(context, err.message ?: "Failed", android.widget.Toast.LENGTH_SHORT).show()
                                        } finally {
                                            addingUser = null
                                        }
                                    }
                                }
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                        )
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            )

            // Contacts / Recent chats tray
            Text(
                text = "Recent Contacts",
                style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                color = theme.inkSoft,
            )

            when {
                loadingChats -> {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(140.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        CircularProgressIndicator(strokeWidth = 2.dp, modifier = Modifier.size(24.dp), color = accent)
                    }
                }
                conversations.isNullOrEmpty() -> {
                    Text(
                        text = "No recent contacts found.",
                        style = ArtaTypography.bodyMedium,
                        color = theme.inkSoft,
                        modifier = Modifier.padding(vertical = 12.dp),
                    )
                }
                else -> {
                    val cleanQuery = query.trim().removePrefix("@").lowercase()
                    val candidates = conversations.orEmpty().filter { chat ->
                        val u = chat.partnerUsername.lowercase()
                        val d = chat.partnerDisplayName.lowercase()
                        !existingUsernames.contains(chat.partnerUsername.lowercase()) &&
                            (cleanQuery.isEmpty() || u.contains(cleanQuery) || d.contains(cleanQuery))
                    }

                    LazyColumn(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 300.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        items(candidates, key = { it.partnerUsername }) { chat ->
                            val isAdding = addingUser == chat.partnerUsername
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(theme.hairline.copy(alpha = 0.25f))
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                            ) {
                                SocialAvatar(
                                    url = chat.partnerAvatarUrl,
                                    username = chat.partnerUsername,
                                    displayName = chat.partnerDisplayName,
                                    sizeDp = 40,
                                )
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = chat.partnerDisplayName.ifBlank { "@" + chat.partnerUsername },
                                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                                        color = theme.ink,
                                        maxLines = 1,
                                    )
                                    Text(
                                        text = "@" + chat.partnerUsername,
                                        style = ArtaTypography.labelSmall,
                                        color = theme.inkSoft,
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(accent)
                                        .clickable(enabled = !isAdding) {
                                            scope.launch {
                                                addingUser = chat.partnerUsername
                                                try {
                                                    if (AppGraph.api.addSpaceMember(kind, slug, chat.partnerUsername)) {
                                                        onMemberAdded(chat.partnerUsername)
                                                        android.widget.Toast.makeText(context, "Added @" + chat.partnerUsername, android.widget.Toast.LENGTH_SHORT).show()
                                                    } else {
                                                        android.widget.Toast.makeText(context, "Failed to add", android.widget.Toast.LENGTH_SHORT).show()
                                                    }
                                                } catch (err: Exception) {
                                                    android.widget.Toast.makeText(context, err.message ?: "Failed", android.widget.Toast.LENGTH_SHORT).show()
                                                } finally {
                                                    addingUser = null
                                                }
                                            }
                                        }
                                        .padding(horizontal = 12.dp, vertical = 6.dp),
                                ) {
                                    Text(
                                        text = if (isAdding) "..." else "Add",
                                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = Color.White,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
