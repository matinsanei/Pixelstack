package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.RoomEntry
import kotlinx.coroutines.launch

/**
 * Global Create Room Dialog: creates a text or voice channel under an owned/joined space.
 */
@Composable
internal fun CreateRoomDialog(
    groups: List<RoomEntry>,
    onDismiss: () -> Unit,
    onCreated: (RoomEntry) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var isVoice by remember { mutableStateOf(false) }
    var selectedIconId by remember(isVoice) { mutableStateOf(if (isVoice) "volume-2" else "hash") }
    var showIconPicker by remember { mutableStateOf(false) }
    val userSpaces = remember(groups) {
        val owned = groups.filter {
            (it.role == "owner" || it.role == "admin" || it.role.isEmpty()) &&
            (it.room.startsWith("g:") || it.room.startsWith("c:"))
        }
        if (owned.isNotEmpty()) owned else groups.filter { it.room.startsWith("g:") || it.room.startsWith("c:") }
    }
    var selectedSpaceSlug by remember(userSpaces) {
        mutableStateOf(userSpaces.firstOrNull()?.room?.removePrefix("g:")?.removePrefix("c:") ?: "")
    }
    var busy by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = Lucide.getIconById(selectedIconId),
                    contentDescription = null,
                    tint = LocalArta.current.accent,
                    modifier = Modifier.size(22.dp),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    if (isVoice) "New Voice Channel" else "New Chat Channel",
                    color = LocalArta.current.textPrimary,
                    style = ArtaTypography.titleMedium,
                )
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                // Type selector
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(LocalArta.current.fieldSurface)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (!isVoice) LocalArta.current.accent else Color.Transparent)
                            .clickable { isVoice = false; selectedIconId = "hash" }
                            .padding(vertical = 8.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Lucide.hash,
                                contentDescription = null,
                                tint = if (!isVoice) Color.White else LocalArta.current.textHandle,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                "Text Channel",
                                style = ArtaTypography.labelMedium,
                                color = if (!isVoice) Color.White else LocalArta.current.textHandle,
                            )
                        }
                    }
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (isVoice) LocalArta.current.accent else Color.Transparent)
                            .clickable { isVoice = true; selectedIconId = "volume-2" }
                            .padding(vertical = 8.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Lucide.volume2,
                                contentDescription = null,
                                tint = if (isVoice) Color.White else LocalArta.current.textHandle,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                "Voice Stage",
                                style = ArtaTypography.labelMedium,
                                color = if (isVoice) Color.White else LocalArta.current.textHandle,
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    singleLine = true,
                    label = { Text("Channel Name") },
                    placeholder = { Text(if (isVoice) "e.g. general-voice" else "e.g. general-chat") },
                    enabled = !busy,
                    modifier = Modifier.fillMaxWidth(),
                )

                // Lucide Icon Selector Row
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(LocalArta.current.fieldSurface)
                        .clickable { showIconPicker = true }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                ) {
                    Icon(
                        imageVector = Lucide.getIconById(selectedIconId),
                        contentDescription = null,
                        tint = LocalArta.current.accent,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = "Channel Icon (Lucide React)",
                            style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                            color = LocalArta.current.textHandle,
                        )
                        Text(
                            text = Lucide.catalogue.firstOrNull { it.id == selectedIconId }?.title ?: selectedIconId,
                            style = ArtaTypography.bodyMedium,
                            color = LocalArta.current.textPrimary,
                        )
                    }
                    Text(
                        text = "Change",
                        style = ArtaTypography.labelSmall.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold),
                        color = LocalArta.current.accent,
                    )
                }

                if (userSpaces.isNotEmpty()) {
                    Text(
                        "Space (Group / Channel):",
                        style = ArtaTypography.labelSmall,
                        color = LocalArta.current.textHandle,
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        userSpaces.take(5).forEach { space ->
                            val slug = space.room.removePrefix("g:").removePrefix("c:")
                            val isSel = selectedSpaceSlug == slug
                            val roleText = if (space.role.isNotBlank()) " (${space.role})" else " (Owner)"
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (isSel) LocalArta.current.accent.copy(alpha = 0.12f) else Color.Transparent)
                                    .clickable { selectedSpaceSlug = slug }
                                    .padding(horizontal = 8.dp, vertical = 6.dp),
                            ) {
                                RadioButton(selected = isSel, onClick = { selectedSpaceSlug = slug })
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    space.name.ifBlank { slug } + roleText,
                                    style = ArtaTypography.bodyMedium,
                                    color = LocalArta.current.textPrimary,
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy && name.isNotBlank(),
                onClick = {
                    busy = true
                    scope.launch {
                        try {
                            val baseSlug = name.trim().lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').ifBlank { "room" }
                            val slug = if (isVoice) "$baseSlug-voice" else baseSlug
                            var targetSlug = selectedSpaceSlug
                            if (targetSlug.isBlank()) {
                                // Auto-create backing space if user has none
                                val autoGroup = AppGraph.api.createGroup(name.trim())
                                if (autoGroup != null) {
                                    targetSlug = autoGroup.slug
                                }
                            }
                            if (targetSlug.isBlank()) {
                                android.widget.Toast.makeText(context, "Please select or create a space first.", android.widget.Toast.LENGTH_SHORT).show()
                                return@launch
                            }
                            val room = AppGraph.api.createGroupRoom(targetSlug, name.trim(), slug)
                            if (room != null) {
                                ChatCustomizationStore.setSpaceIcon(context, room.room, selectedIconId)
                                onCreated(
                                    RoomEntry(
                                        room = room.room,
                                        name = name.trim(),
                                        kind = if (isVoice) "voice" else "group-room",
                                        parentRoom = "g:$targetSlug",
                                    )
                                )
                                android.widget.Toast.makeText(context, if (isVoice) "Voice Stage created!" else "Channel created!", android.widget.Toast.LENGTH_SHORT).show()
                            } else {
                                android.widget.Toast.makeText(context, "Failed to create channel", android.widget.Toast.LENGTH_SHORT).show()
                            }
                        } catch (err: Exception) {
                            android.widget.Toast.makeText(context, err.message ?: "Failed", android.widget.Toast.LENGTH_SHORT).show()
                        } finally {
                            busy = false
                        }
                    }
                },
            ) { Text("Create", color = LocalArta.current.accent) }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("Cancel") }
        },
    )

    if (showIconPicker) {
        LucideIconPickerDialog(
            selectedId = selectedIconId,
            onSelect = { selectedIconId = it },
            onDismiss = { showIconPicker = false },
        )
    }
}
