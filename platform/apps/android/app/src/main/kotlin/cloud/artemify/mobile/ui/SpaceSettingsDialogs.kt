package cloud.artemify.mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.GroupRoom
import cloud.artemify.mobile.data.SpaceMember

enum class SpaceEditorTarget(val title: String, val voice: Boolean = false) {
    Name("Space name"),
    Description("Description"),
    RoomAdd("Add room", voice = true),
    RoomRename("Rename room"),
    Invite("Invite link"),
}

@Composable
internal fun SpaceEditorDialog(
    target: SpaceEditorTarget,
    initialText: String,
    theme: ChatUiTheme,
    accent: Color,
    busy: Boolean,
    onDismiss: () -> Unit,
    onConfirm: (text: String, isVoice: Boolean) -> Unit,
) {
    var editorText by remember(target) { mutableStateOf(initialText) }
    var newVoice by remember(target) { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(target.title, color = theme.ink) },
        text = {
            Column {
                OutlinedTextField(
                    value = editorText,
                    onValueChange = { editorText = it },
                    singleLine = true,
                    textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                )
                if (target.voice) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(top = 8.dp),
                    ) {
                        Text(
                            "Voice channel",
                            style = ArtaTypography.bodyMedium,
                            color = theme.inkSoft,
                            modifier = Modifier.weight(1f),
                        )
                        Switch(
                            checked = newVoice,
                            onCheckedChange = { newVoice = it },
                            colors = SwitchDefaults.colors(checkedTrackColor = accent),
                        )
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy,
                onClick = { onConfirm(editorText.trim(), newVoice) },
            ) { Text("Save", color = accent) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) } },
    )
}

@Composable
internal fun SpaceConfirmKickDialog(
    member: SpaceMember,
    theme: ChatUiTheme,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Remove @" + member.username + "?", color = theme.ink) },
        text = { Text("They can still rejoin with an invite.", color = theme.inkSoft) },
        confirmButton = {
            TextButton(onClick = onConfirm) { Text("Remove", color = Danger) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) } },
    )
}

@Composable
internal fun SpaceConfirmDeleteRoomDialog(
    room: GroupRoom,
    theme: ChatUiTheme,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Delete room \"" + room.name + "\"?", color = theme.ink) },
        text = { Text("All messages in the room are destroyed.", color = theme.inkSoft) },
        confirmButton = {
            TextButton(onClick = onConfirm) { Text("Delete", color = Danger) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) } },
    )
}

@Composable
internal fun SpaceMemberActionsDialog(
    target: SpaceMember,
    role: String,
    canManage: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onToggleAdmin: () -> Unit,
    onEditTag: () -> Unit,
    onBan: () -> Unit,
    onKick: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("@" + target.username, color = theme.ink) },
        text = {
            Column {
                if (role == "owner") {
                    TextButton(onClick = onToggleAdmin) {
                        Text(
                            if (target.role == "admin") "Remove admin" else "Make admin",
                            color = accent,
                        )
                    }
                }
                if (canManage) {
                    TextButton(onClick = onEditTag) { Text("Edit member tag", color = accent) }
                }
                if (canManage && target.role != "owner") {
                    TextButton(onClick = onBan) { Text("Ban member", color = Danger) }
                }
                if (canManage && target.role != "owner") {
                    TextButton(onClick = onKick) { Text("Remove from space", color = Danger) }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close", color = theme.inkSoft) }
        },
        dismissButton = {},
    )
}

@Composable
internal fun SpaceTagEditDialog(
    target: SpaceMember,
    initialTag: String,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit,
) {
    var tagEditValue by remember { mutableStateOf(initialTag) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit tag for @" + target.username, color = theme.ink) },
        text = {
            OutlinedTextField(
                value = tagEditValue,
                onValueChange = { tagEditValue = it.take(30) },
                label = { Text("Tag (e.g. Moderator, VIP)") },
                singleLine = true,
            )
        },
        confirmButton = {
            TextButton(onClick = { onSave(tagEditValue) }) { Text("Save", color = accent) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) } },
    )
}

@Composable
internal fun SpaceBanConfirmDialog(
    target: SpaceMember,
    theme: ChatUiTheme,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Ban @" + target.username + "?", color = theme.ink) },
        text = { Text("They will be removed and blocked from rejoining.", color = theme.inkSoft) },
        confirmButton = {
            TextButton(onClick = onConfirm) { Text("Ban", color = Danger) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) } },
    )
}

@Composable
internal fun SpaceSlowModeDialog(
    currentSeconds: Int,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onSelect: (Int) -> Unit,
) {
    val options = listOf(0 to "Off", 10 to "10s", 30 to "30s", 60 to "1 min", 300 to "5 min", 900 to "15 min", 3600 to "1 hour")
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Slow Mode", color = theme.ink) },
        text = {
            Column {
                options.forEach { (seconds, label) ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                            .clickable { onSelect(seconds) }
                            .padding(vertical = 10.dp),
                    ) {
                        RadioButton(
                            selected = currentSeconds == seconds,
                            onClick = null,
                            colors = RadioButtonDefaults.colors(selectedColor = accent),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(label, color = theme.ink)
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Close", color = theme.inkSoft) } },
        dismissButton = {},
    )
}

@Composable
internal fun SpaceWelcomeMessageDialog(
    initialText: String,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit,
) {
    var welcomeText by remember { mutableStateOf(initialText) }
    var saving by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = { if (!saving) onDismiss() },
        title = { Text("Welcome Message", color = theme.ink) },
        text = {
            OutlinedTextField(
                value = welcomeText,
                onValueChange = { welcomeText = it.take(500) },
                label = { Text("Shown to new members") },
                minLines = 3,
                enabled = !saving,
            )
        },
        confirmButton = {
            TextButton(
                enabled = !saving,
                onClick = {
                    saving = true
                    onSave(welcomeText)
                },
            ) { Text(if (saving) "Saving..." else "Save", color = accent) }
        },
        dismissButton = {
            TextButton(
                enabled = !saving,
                onClick = onDismiss,
            ) { Text("Cancel", color = theme.inkSoft) }
        },
    )
}
