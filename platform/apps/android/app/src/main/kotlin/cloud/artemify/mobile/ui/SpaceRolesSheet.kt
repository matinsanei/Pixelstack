package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SpaceRoleEntry
import kotlinx.coroutines.launch

// ── Roles Sheet ─────────────────────────────────────────────────────────────

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun SpaceRolesSheet(
    kind: String,
    slug: String,
    roles: List<SpaceRoleEntry>,
    isDark: Boolean,
    accent: Color,
    onDismiss: () -> Unit,
    onRolesChanged: () -> Unit,
) {
    val theme = chatTheme(isDark)
    val scope = rememberCoroutineScope()
    var editingRole by remember { mutableStateOf<SpaceRoleEntry?>(null) }
    var showCreate by remember { mutableStateOf(false) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = theme.panel,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Manage Roles", style = ArtaTypography.titleMedium, color = theme.ink, modifier = Modifier.weight(1f))
                TextButton(onClick = { showCreate = true }) { Text("+ New Role", color = accent) }
            }
            Spacer(Modifier.height(8.dp))
            if (roles.isEmpty()) {
                Text("No custom roles yet. Create one to assign fine-grained permissions.", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
            } else {
                roles.forEach { r ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(theme.panel)
                            .border(1.dp, theme.hairline, RoundedCornerShape(12.dp))
                            .clickable { editingRole = r }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(r.name, style = ArtaTypography.bodyMedium, color = theme.ink)
                            Text("${r.permissions.size} permissions", style = ArtaTypography.labelMedium, color = theme.inkSoft)
                        }
                        TextButton(onClick = {
                            scope.launch {
                                AppGraph.api.deleteSpaceRole(kind, slug, r.id)
                                onRolesChanged()
                            }
                        }) { Text("Delete", color = Danger) }
                    }
                    Spacer(Modifier.height(6.dp))
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }

    editingRole?.let { role ->
        RoleEditDialog(
            role = role,
            isDark = isDark,
            accent = accent,
            onDismiss = { editingRole = null },
            onSave = { name, perms ->
                editingRole = null
                scope.launch {
                    AppGraph.api.updateSpaceRole(kind, slug, role.id, name, perms)
                    onRolesChanged()
                }
            },
        )
    }

    if (showCreate) {
        RoleEditDialog(
            role = null,
            isDark = isDark,
            accent = accent,
            onDismiss = { showCreate = false },
            onSave = { name, perms ->
                showCreate = false
                scope.launch {
                    AppGraph.api.createSpaceRole(kind, slug, name, perms)
                    onRolesChanged()
                }
            },
        )
    }
}

@Composable
private fun RoleEditDialog(
    role: SpaceRoleEntry?,
    isDark: Boolean,
    accent: Color,
    onDismiss: () -> Unit,
    onSave: (name: String, permissions: List<String>) -> Unit,
) {
    val theme = chatTheme(isDark)
    var name by remember { mutableStateOf(role?.name.orEmpty()) }
    val selected = remember { mutableStateListOf<String>().also { it.addAll(role?.permissions.orEmpty()) } }

    val adminPerms = listOf(
        "change_info" to "Change Space Info",
        "delete_messages" to "Delete Messages",
        "ban_users" to "Ban Users",
        "invite_users" to "Invite Users",
        "pin_messages" to "Pin Messages",
        "add_admins" to "Add/Remove Admins",
        "edit_tags" to "Edit Member Tags",
        "manage_story" to "Manage Stories",
        "manage_welcome" to "Manage Welcome Message",
        "manage_live" to "Manage Live Stream",
        "anonymous" to "Post Anonymously",
    )

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (role == null) "New Role" else "Edit Role", color = theme.ink) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it.take(40) },
                    label = { Text("Role name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(12.dp))
                Text("Admin Permissions", style = ArtaTypography.labelLarge, color = theme.inkSoft)
                adminPerms.forEach { (token, label) ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { if (selected.contains(token)) selected.remove(token) else selected.add(token) }
                            .padding(vertical = 4.dp),
                    ) {
                        Checkbox(
                            checked = selected.contains(token),
                            onCheckedChange = { if (it) selected.add(token) else selected.remove(token) },
                            colors = CheckboxDefaults.colors(checkedColor = accent),
                        )
                        Text(label, style = ArtaTypography.bodyMedium, color = theme.ink)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = name.isNotBlank(),
                onClick = { onSave(name.trim(), selected.toList()) },
            ) { Text("Save", color = accent) }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) } },
        containerColor = theme.panel,
    )
}
