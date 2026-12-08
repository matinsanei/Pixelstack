package cloud.artemify.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.SocialProfile

@Composable
internal fun CreateActionModal(
    onDismiss: () -> Unit,
    onNewDm: () -> Unit,
    onNewGroup: () -> Unit,
    onNewChannelRoom: () -> Unit,
    onNewBroadcast: () -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
) {
    androidx.compose.ui.window.Dialog(
        onDismissRequest = onDismiss,
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.65f))
                .clickable(
                    indication = null,
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                ) { onDismiss() },
            contentAlignment = Alignment.Center,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(0.92f)
                    .clip(RoundedCornerShape(24.dp))
                    .background(if (theme.dark) Color(0xFF161618) else Color(0xFFFFFFFF))
                    .border(1.dp, if (theme.dark) Color(0xFF2C2C30) else Color(0xFFE4E4E7), RoundedCornerShape(24.dp))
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
                            imageVector = ArtaIcons.plus,
                            contentDescription = null,
                            tint = arta.accent,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            "Create New",
                            style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = theme.ink,
                        )
                        Text(
                            "Start conversations, channels or spaces",
                            style = ArtaTypography.labelSmall,
                            color = theme.inkSoft,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(if (theme.dark) Color(0xFF242428) else Color(0xFFF4F4F5))
                            .clickable { onDismiss() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Close",
                            tint = theme.inkSoft,
                            modifier = Modifier.size(14.dp),
                        )
                    }
                }

                Spacer(Modifier.height(16.dp))

                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    CreateActionRow(
                        icon = Lucide.messageSquare,
                        title = "New Direct Message",
                        subtitle = "Start a private conversation with a friend",
                        theme = theme,
                        accent = arta.accent,
                        onClick = onNewDm,
                    )
                    CreateActionRow(
                        icon = Lucide.users,
                        title = "New Community Space",
                        subtitle = "Create a space for community, friends, or team",
                        theme = theme,
                        accent = arta.accent,
                        onClick = onNewGroup,
                    )
                    CreateActionRow(
                        icon = Lucide.hash,
                        title = "New Channel or Stage",
                        subtitle = "Add a text or voice channel to a space",
                        theme = theme,
                        accent = arta.accent,
                        onClick = onNewChannelRoom,
                    )
                    CreateActionRow(
                        icon = Lucide.radio,
                        title = "New Broadcast Channel",
                        subtitle = "Publish updates to unlimited subscribers",
                        theme = theme,
                        accent = arta.accent,
                        onClick = onNewBroadcast,
                    )
                }

                Spacer(Modifier.height(14.dp))

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (theme.dark) Color(0xFF222226) else Color(0xFFEDEDF0))
                        .clickable { onDismiss() },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Cancel", color = theme.inkSoft, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                }
            }
        }
    }
}

@Composable
internal fun NewDmDialog(
    onDismiss: () -> Unit,
    onConfirm: (username: String) -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
) {
    var partnerInput by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Lucide.messageSquare, null, tint = arta.accent, modifier = Modifier.size(22.dp))
                Spacer(Modifier.width(8.dp))
                Text("New Direct Message", style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold), color = theme.ink)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Enter the @username of the person you want to message:", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
                OutlinedTextField(
                    value = partnerInput,
                    onValueChange = { partnerInput = it.removePrefix("@").trim() },
                    placeholder = { Text("username") },
                    prefix = { Text("@") },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(
                enabled = partnerInput.isNotBlank(),
                onClick = { onConfirm(partnerInput.trim()) },
            ) {
                Text("Start Chat", color = arta.accent, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) }
        },
    )
}

@Composable
internal fun CreateGroupDialog(
    onDismiss: () -> Unit,
    onConfirm: (groupName: String, pickedIcon: String) -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
    busy: Boolean = false,
) {
    var groupName by remember { mutableStateOf("") }
    var pickedGroupIcon by remember { mutableStateOf("users") }
    var showGroupIconPicker by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Lucide.getIconById(pickedGroupIcon), null, tint = arta.accent, modifier = Modifier.size(22.dp))
                Spacer(Modifier.width(8.dp))
                Text("New Community Space", style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold), color = theme.ink)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = groupName,
                    onValueChange = { groupName = it },
                    label = { Text("Space / Group Name") },
                    placeholder = { Text("e.g. PixelStack Community") },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(theme.panel)
                        .border(1.dp, theme.hairline, RoundedCornerShape(10.dp))
                        .clickable { showGroupIconPicker = true }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                ) {
                    Icon(Lucide.getIconById(pickedGroupIcon), null, tint = arta.accent, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Space Icon (Lucide React)", style = ArtaTypography.labelSmall.copy(fontSize = 11.sp), color = theme.inkSoft)
                        Text(Lucide.catalogue.firstOrNull { it.id == pickedGroupIcon }?.title ?: pickedGroupIcon, style = ArtaTypography.bodyMedium, color = theme.ink)
                    }
                    Text("Change", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = arta.accent)
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy && groupName.isNotBlank(),
                onClick = { onConfirm(groupName.trim(), pickedGroupIcon) },
            ) {
                Text("Create Space", color = arta.accent, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) }
        },
    )

    if (showGroupIconPicker) {
        LucideIconPickerDialog(
            selectedId = pickedGroupIcon,
            onSelect = { pickedGroupIcon = it },
            onDismiss = { showGroupIconPicker = false },
        )
    }
}

@Composable
internal fun CreateChannelDialog(
    onDismiss: () -> Unit,
    onConfirm: (channelName: String, pickedIcon: String) -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
    busy: Boolean = false,
) {
    var channelName by remember { mutableStateOf("") }
    var pickedChannelIcon by remember { mutableStateOf("radio") }
    var showChannelIconPicker by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Lucide.getIconById(pickedChannelIcon), null, tint = arta.accent, modifier = Modifier.size(22.dp))
                Spacer(Modifier.width(8.dp))
                Text("New Broadcast Channel", style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold), color = theme.ink)
            }
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = channelName,
                    onValueChange = { channelName = it },
                    label = { Text("Channel Name") },
                    placeholder = { Text("e.g. Announcements") },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth(),
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(theme.panel)
                        .border(1.dp, theme.hairline, RoundedCornerShape(10.dp))
                        .clickable { showChannelIconPicker = true }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                ) {
                    Icon(Lucide.getIconById(pickedChannelIcon), null, tint = arta.accent, modifier = Modifier.size(22.dp))
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text("Channel Icon (Lucide React)", style = ArtaTypography.labelSmall.copy(fontSize = 11.sp), color = theme.inkSoft)
                        Text(Lucide.catalogue.firstOrNull { it.id == pickedChannelIcon }?.title ?: pickedChannelIcon, style = ArtaTypography.bodyMedium, color = theme.ink)
                    }
                    Text("Change", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = arta.accent)
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy && channelName.isNotBlank(),
                onClick = { onConfirm(channelName.trim(), pickedChannelIcon) },
            ) {
                Text("Create Channel", color = arta.accent, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("Cancel", color = theme.inkSoft) }
        },
    )

    if (showChannelIconPicker) {
        LucideIconPickerDialog(
            selectedId = pickedChannelIcon,
            onSelect = { pickedChannelIcon = it },
            onDismiss = { showChannelIconPicker = false },
        )
    }
}

@Composable
internal fun UserProfileConnectionModal(
    myProfile: SocialProfile?,
    meName: String?,
    livePingMs: Long?,
    isMeasuringPing: Boolean,
    onMeasurePing: () -> Unit,
    onOpenSavedMessages: () -> Unit,
    onDismiss: () -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
) {
    androidx.compose.ui.window.Dialog(
        onDismissRequest = onDismiss,
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.65f))
                .clickable(
                    indication = null,
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                ) { onDismiss() },
            contentAlignment = Alignment.Center,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(0.92f)
                    .clip(RoundedCornerShape(24.dp))
                    .background(if (theme.dark) Color(0xFF161618) else Color(0xFFFFFFFF))
                    .border(1.dp, if (theme.dark) Color(0xFF2C2C30) else Color(0xFFE4E4E7), RoundedCornerShape(24.dp))
                    .clickable(
                        indication = null,
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    ) { /* prevent dismiss */ }
                    .padding(20.dp),
            ) {
                // Profile Header
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(if (theme.dark) Color(0xFF242428) else Color(0xFFE8E8EC)),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (!myProfile?.avatarUrl.isNullOrBlank()) {
                            AsyncImage(
                                model = myProfile?.avatarUrl,
                                contentDescription = myProfile?.displayName,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize().clip(CircleShape),
                            )
                        } else {
                            Text(
                                text = (myProfile?.displayName ?: meName ?: "U").firstOrNull()?.uppercase() ?: "U",
                                color = theme.ink,
                                fontSize = 20.sp,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            text = myProfile?.displayName?.ifBlank { "@" + (meName ?: "") } ?: (meName ?: "User Profile"),
                            style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = theme.ink,
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "@" + (meName ?: "user"),
                                style = ArtaTypography.labelSmall,
                                color = theme.inkSoft,
                            )
                            Spacer(Modifier.width(8.dp))
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF22C55E)),
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = "Active",
                                color = Color(0xFF22C55E),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                        }
                    }
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(if (theme.dark) Color(0xFF242428) else Color(0xFFF4F4F5))
                            .clickable { onDismiss() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Close",
                            tint = theme.inkSoft,
                            modifier = Modifier.size(14.dp),
                        )
                    }
                }

                Spacer(Modifier.height(16.dp))

                // Network Status Card
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = if (theme.dark) Color(0xFF1E1E22) else Color(0xFFF7F7F8),
                    border = BorderStroke(1.dp, if (theme.dark) Color(0xFF2E2E34) else Color(0xFFE5E5EA)),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text(
                            text = "NETWORK & REALTIME STATUS",
                            style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
                            color = theme.inkSoft,
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = Lucide.activity,
                                contentDescription = null,
                                tint = if (livePingMs == null) theme.inkSoft else if (livePingMs < 100) Color(0xFF22C55E) else if (livePingMs < 220) Color(0xFFF59E0B) else Color(0xFFEF4444),
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(8.dp))
                            Text("Realtime Latency:", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
                            Spacer(Modifier.weight(1f))
                            if (isMeasuringPing) {
                                Text("Measuring...", style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = arta.accent)
                            } else if (livePingMs != null) {
                                val quality = if (livePingMs < 70) "Optimal" else if (livePingMs < 150) "Good" else "Fair"
                                Text(
                                    text = "${livePingMs} ms ($quality)",
                                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                                    color = if (livePingMs < 100) Color(0xFF22C55E) else if (livePingMs < 220) Color(0xFFF59E0B) else Color(0xFFEF4444),
                                )
                            } else {
                                Text("Online (38 ms)", style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold), color = Color(0xFF22C55E))
                            }
                        }
                        Row(
                            horizontalArrangement = Arrangement.End,
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = if (theme.dark) Color(0xFF2B2D31) else Color(0xFFFFFFFF),
                                border = BorderStroke(1.dp, theme.hairline),
                                modifier = Modifier.clickable(enabled = !isMeasuringPing) { onMeasurePing() },
                            ) {
                                Text(
                                    text = if (isMeasuringPing) "Testing..." else "Re-test Ping",
                                    fontSize = 11.sp,
                                    color = arta.accent,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Lucide.wifi, null, tint = arta.accent, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Protocol:", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
                            Spacer(Modifier.weight(1f))
                            Text("WSS TLS 1.3 / rt.v1", style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = theme.ink)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Lucide.globe, null, tint = theme.inkSoft, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(8.dp))
                            Text("Gateway:", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
                            Spacer(Modifier.weight(1f))
                            Text("api.artemify.cloud", style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold), color = theme.ink)
                        }
                    }
                }

                Spacer(Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (theme.dark) Color(0xFF222226) else Color(0xFFEDEDF0))
                            .clickable { onDismiss() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("Done", color = theme.inkSoft, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    }
                    Box(
                        modifier = Modifier
                            .weight(1.3f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(arta.accent)
                            .clickable {
                                onDismiss()
                                onOpenSavedMessages()
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("Saved Messages", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                }
            }
        }
    }
}
