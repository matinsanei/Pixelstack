package cloud.artemify.mobile.ui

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
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun FolderManagerSheet(
    folders: List<CustomChatFolder>,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onUpdateFolders: (List<CustomChatFolder>) -> Unit,
) {
    val context = LocalContext.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var showAddDialog by remember { mutableStateOf(false) }
    var newFolderName by remember { mutableStateOf("") }
    var newFolderFilter by remember { mutableStateOf("groups") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = theme.panel,
        tonalElevation = 6.dp,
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
                Column(Modifier.weight(1f)) {
                    Text(
                        "Chat Folders",
                        style = ArtaTypography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = theme.ink,
                    )
                    Text(
                        "Customize and organize your chat tabs",
                        style = ArtaTypography.labelMedium,
                        color = theme.inkSoft,
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(accent.copy(alpha = 0.14f))
                        .clickable { showAddDialog = true }
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(ArtaIcons.plus, contentDescription = null, tint = accent, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Add", color = accent, style = ArtaTypography.labelMedium, fontWeight = FontWeight.Bold)
                    }
                }
            }

            // List of folders
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(theme.wall)
                    .border(1.dp, theme.hairline, RoundedCornerShape(16.dp)),
            ) {
                items(folders, key = { it.id }) { item ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                item.name,
                                style = ArtaTypography.bodyMedium,
                                fontWeight = FontWeight.SemiBold,
                                color = theme.ink,
                            )
                            Text(
                                "Type: ${item.filterType.replaceFirstChar { it.uppercase() }}",
                                style = ArtaTypography.labelSmall,
                                color = theme.inkSoft,
                            )
                        }

                        if (item.id != "all") {
                            Switch(
                                checked = item.enabled,
                                onCheckedChange = {
                                    val updated = ChatCustomizationStore.toggleFolder(context, item.id)
                                    onUpdateFolders(updated)
                                },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color.White,
                                    checkedTrackColor = accent,
                                    uncheckedThumbColor = theme.inkSoft,
                                    uncheckedTrackColor = theme.hairline,
                                ),
                            )
                            if (item.id.startsWith("folder-")) {
                                Spacer(Modifier.width(8.dp))
                                Icon(
                                    ArtaIcons.trash,
                                    contentDescription = "Delete",
                                    tint = Color(0xFFEF4444),
                                    modifier = Modifier
                                        .size(18.dp)
                                        .clip(CircleShape)
                                        .clickable {
                                            val updated = ChatCustomizationStore.deleteFolder(context, item.id)
                                            onUpdateFolders(updated)
                                        },
                                )
                            }
                        }
                    }
                    Box(Modifier.fillMaxWidth().height(1.dp).background(theme.hairline.copy(alpha = 0.5f)))
                }
            }

            // Reset to defaults
            TextButton(
                onClick = {
                    val def = ChatCustomizationStore.resetFolders(context)
                    onUpdateFolders(def)
                },
                modifier = Modifier.align(Alignment.CenterHorizontally),
            ) {
                Text("Reset to default folders", color = theme.inkSoft, style = ArtaTypography.labelMedium)
            }
        }
    }

    if (showAddDialog) {
        androidx.compose.material3.AlertDialog(
            onDismissRequest = { showAddDialog = false },
            title = { Text("New Folder", color = theme.ink) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newFolderName,
                        onValueChange = { newFolderName = it },
                        label = { Text("Folder Name") },
                        placeholder = { Text("e.g. Work or Friends") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Text("Select Chat Type:", style = ArtaTypography.labelMedium, color = theme.inkSoft)
                    val types = listOf(
                        "groups" to "Groups",
                        "dms" to "Direct Messages",
                        "channels" to "Channels",
                        "unread" to "Unread",
                        "archived" to "Archived",
                        "bots" to "Bots",
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        types.take(3).forEach { (tKey, tName) ->
                            val sel = newFolderFilter == tKey
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (sel) accent else theme.panel)
                                    .border(1.dp, if (sel) accent else theme.hairline, RoundedCornerShape(8.dp))
                                    .clickable { newFolderFilter = tKey }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    tName,
                                    fontSize = 11.sp,
                                    fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal,
                                    color = if (sel) Color.White else theme.ink,
                                )
                            }
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        types.drop(3).forEach { (tKey, tName) ->
                            val sel = newFolderFilter == tKey
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(if (sel) accent else theme.panel)
                                    .border(1.dp, if (sel) accent else theme.hairline, RoundedCornerShape(8.dp))
                                    .clickable { newFolderFilter = tKey }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    tName,
                                    fontSize = 11.sp,
                                    fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal,
                                    color = if (sel) Color.White else theme.ink,
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(
                    enabled = newFolderName.isNotBlank(),
                    onClick = {
                        val updated = ChatCustomizationStore.addFolder(context, newFolderName.trim(), newFolderFilter)
                        onUpdateFolders(updated)
                        newFolderName = ""
                        showAddDialog = false
                    },
                ) { Text("Create", color = accent) }
            },
            dismissButton = {
                TextButton(onClick = { showAddDialog = false }) { Text("Cancel", color = theme.inkSoft) }
            },
        )
    }
}
