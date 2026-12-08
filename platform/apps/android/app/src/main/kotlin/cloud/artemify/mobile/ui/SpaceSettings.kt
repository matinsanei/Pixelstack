package cloud.artemify.mobile.ui

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.GroupRoom
import cloud.artemify.mobile.data.SpaceBanEntry
import cloud.artemify.mobile.data.SpaceInfo
import cloud.artemify.mobile.data.SpaceMember
import cloud.artemify.mobile.data.SpaceRoleEntry
import kotlinx.coroutines.launch


@Composable
internal fun SpaceSettingsSheet(
    kind: String, // "groups" | "channels"
    slug: String,
    role: String,
    isDark: Boolean,
    accent: Color,
    onClose: () -> Unit,
) {
    val theme = chatTheme(isDark)
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var info by remember { mutableStateOf<SpaceInfo?>(null) }
    var members by remember { mutableStateOf<List<SpaceMember>>(emptyList()) }
    var rooms by remember { mutableStateOf<List<GroupRoom>>(emptyList()) }
    var error by remember { mutableStateOf<String?>(null) }
    var editor by remember { mutableStateOf<SpaceEditorTarget?>(null) }
    var targetMember by remember { mutableStateOf<SpaceMember?>(null) }
    var addMemberOpen by remember { mutableStateOf(false) }
    var addMemberName by remember { mutableStateOf("") }
    var roomRenameTarget by remember { mutableStateOf<GroupRoom?>(null) }
    var confirmKick by remember { mutableStateOf<SpaceMember?>(null) }
    var confirmDeleteRoom by remember { mutableStateOf<GroupRoom?>(null) }
    var busy by remember { mutableStateOf(false) }
    // New management state
    var showSlowModeDialog by remember { mutableStateOf(false) }
    var showWelcomeDialog by remember { mutableStateOf(false) }
    var showRolesSheet by remember { mutableStateOf(false) }
    var showBansSheet by remember { mutableStateOf(false) }
    var spaceRoles by remember { mutableStateOf<List<cloud.artemify.mobile.data.SpaceRoleEntry>>(emptyList()) }
    var spaceBans by remember { mutableStateOf<List<cloud.artemify.mobile.data.SpaceBanEntry>>(emptyList()) }
    var editingRole by remember { mutableStateOf<cloud.artemify.mobile.data.SpaceRoleEntry?>(null) }
    var showCreateRoleDialog by remember { mutableStateOf(false) }
    var tagEditTarget by remember { mutableStateOf<SpaceMember?>(null) }
    var tagEditValue by remember { mutableStateOf("") }
    var showBanConfirm by remember { mutableStateOf<SpaceMember?>(null) }

    val canManage = role == "owner" || role == "admin"

    fun toast(message: String?) {
        android.widget.Toast.makeText(context, message ?: "Failed", android.widget.Toast.LENGTH_SHORT).show()
    }

    fun reload() {
        scope.launch {
            try {
                info = AppGraph.api.spaceInfo(kind, slug) ?: info
                AppGraph.api.spaceMembers(kind, slug)?.let { members = it }
                if (kind == "groups") AppGraph.api.groupRooms(slug)?.let { rooms = it }
                if (canManage) {
                    AppGraph.api.getSpaceRoles(kind, slug)?.let { spaceRoles = it }
                    AppGraph.api.getSpaceBans(kind, slug)?.let { spaceBans = it }
                }
                error = null
            } catch (err: Exception) {
                error = err.message
            }
        }
    }
    LaunchedEffect(kind, slug) { reload() }

    val avatarPicked = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            busy = true
            try {
                val staged = java.io.File(context.cacheDir, "space-avatar-" + System.currentTimeMillis())
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                }
                if (staged.length() == 0L) {
                    staged.delete()
                    return@launch
                }
                val url = AppGraph.api.uploadSpaceAvatar(staged)
                if (!url.isNullOrBlank() && AppGraph.api.updateSpace(kind, slug, avatarUrl = url)) {
                    info = (info ?: SpaceInfo(slug = slug, name = "Space")).copy(avatarUrl = url)
                }
                staged.delete()
            } catch (err: Exception) {
                toast(err.message)
            } finally {
                busy = false
            }
        }
    }

    var editorText by remember(editor) { mutableStateOf("") }

    editor?.let { ed ->
        SpaceEditorDialog(
            target = ed,
            initialText = editorText,
            theme = theme,
            accent = accent,
            busy = busy,
            onDismiss = { editor = null },
            onConfirm = { text, isVoice ->
                val target = editor
                editor = null
                scope.launch {
                    busy = true
                    try {
                        when (target) {
                            SpaceEditorTarget.Name -> if (AppGraph.api.updateSpace(kind, slug, name = text)) {
                                info = (info ?: SpaceInfo(slug = slug)).copy(name = text)
                            }
                            SpaceEditorTarget.Description -> if (AppGraph.api.updateSpace(kind, slug, description = text)) {
                                info = (info ?: SpaceInfo(slug = slug)).copy(description = text)
                            }
                            SpaceEditorTarget.RoomAdd -> {
                                val base = text.lowercase()
                                    .replace(Regex("[^a-z0-9]+"), "-")
                                    .trim('-')
                                    .take(48)
                                if (base.isNotEmpty()) {
                                    val roomSlug =
                                        if (isVoice && !base.endsWith("-voice")) base + "-voice" else base
                                    AppGraph.api.createGroupRoom(slug, text, roomSlug)?.let { fresh ->
                                        rooms = rooms + fresh
                                    }
                                }
                            }
                            SpaceEditorTarget.RoomRename -> {
                                val room = roomRenameTarget
                                if (room != null && AppGraph.api.renameGroupRoom(slug, room.id, text)) {
                                    rooms = rooms.map { if (it.id == room.id) it.copy(name = text) else it }
                                }
                            }
                            SpaceEditorTarget.Invite -> {
                                val code = AppGraph.api.inviteCode(kind, slug)
                                if (code != null) {
                                    val cm = context.getSystemService(
                                        android.content.Context.CLIPBOARD_SERVICE,
                                    ) as android.content.ClipboardManager
                                    cm.setPrimaryClip(android.content.ClipData.newPlainText("invite", code))
                                    android.widget.Toast
                                        .makeText(context, "Invite link copied", android.widget.Toast.LENGTH_SHORT)
                                        .show()
                                } else {
                                    toast("Invite unavailable")
                                }
                            }
                            null -> Unit
                        }
                    } catch (err: Exception) {
                        toast(err.message)
                    } finally {
                        busy = false
                    }
                }
            },
        )
    }

    confirmKick?.let { doomed ->
        SpaceConfirmKickDialog(
            member = doomed,
            theme = theme,
            onDismiss = { confirmKick = null },
            onConfirm = {
                val who = doomed
                confirmKick = null
                scope.launch {
                    if (AppGraph.api.kickSpaceMember(kind, slug, who.username)) {
                        members = members.filter { it.username != who.username }
                    }
                }
            },
        )
    }

    confirmDeleteRoom?.let { doomed ->
        SpaceConfirmDeleteRoomDialog(
            room = doomed,
            theme = theme,
            onDismiss = { confirmDeleteRoom = null },
            onConfirm = {
                val room = doomed
                confirmDeleteRoom = null
                scope.launch {
                    if (AppGraph.api.deleteGroupRoom(slug, room.id)) {
                        rooms = rooms.filter { it.id != room.id }
                    }
                }
            },
        )
    }

    if (addMemberOpen) {
        val existing = remember(members) { members.map { it.username.lowercase() }.toSet() }
        AddMemberSheet(
            kind = kind,
            slug = slug,
            existingUsernames = existing,
            theme = theme,
            accent = accent,
            onMemberAdded = { who ->
                scope.launch {
                    try {
                        members = AppGraph.api.spaceMembers(kind, slug).orEmpty()
                    } catch (_: Exception) {}
                }
            },
            onDismiss = { addMemberOpen = false },
        )
    }

    targetMember?.let { target ->
        SpaceMemberActionsDialog(
            target = target,
            role = role,
            canManage = canManage,
            theme = theme,
            accent = accent,
            onDismiss = { targetMember = null },
            onToggleAdmin = {
                val who = target
                targetMember = null
                scope.launch {
                    val next = if (who.role == "admin") "member" else "admin"
                    val roleSlug = if (kind == "channels" && next == "member") "subscriber" else next
                    if (AppGraph.api.setSpaceRole(kind, slug, who.username, roleSlug)) {
                        members = members.map {
                            if (it.username == who.username) it.copy(role = roleSlug) else it
                        }
                    }
                }
            },
            onEditTag = {
                tagEditTarget = target
                tagEditValue = target.tag.orEmpty()
                targetMember = null
            },
            onBan = {
                showBanConfirm = target
                targetMember = null
            },
            onKick = {
                confirmKick = target
                targetMember = null
            },
        )
    }

    // Tag edit dialog
    tagEditTarget?.let { target ->
        SpaceTagEditDialog(
            target = target,
            initialTag = tagEditValue,
            theme = theme,
            accent = accent,
            onDismiss = { tagEditTarget = null },
            onSave = { updatedTag ->
                val t = tagEditTarget ?: return@SpaceTagEditDialog
                tagEditTarget = null
                scope.launch {
                    AppGraph.api.updateSpaceMember(kind, slug, t.username, tag = updatedTag.trim().ifEmpty { null })
                    members = members.map { if (it.username == t.username) it.copy(tag = updatedTag.trim().ifEmpty { null }) else it }
                }
            },
        )
    }

    // Ban confirm dialog
    showBanConfirm?.let { target ->
        SpaceBanConfirmDialog(
            target = target,
            theme = theme,
            onDismiss = { showBanConfirm = null },
            onConfirm = {
                val t = showBanConfirm ?: return@SpaceBanConfirmDialog
                showBanConfirm = null
                scope.launch {
                    AppGraph.api.banSpaceMember(kind, slug, t.username)
                    members = members.filter { it.username != t.username }
                    AppGraph.api.getSpaceBans(kind, slug)?.let { spaceBans = it }
                }
            },
        )
    }

    // Slow mode dialog
    if (showSlowModeDialog) {
        SpaceSlowModeDialog(
            currentSeconds = info?.slowModeSeconds ?: 0,
            theme = theme,
            accent = accent,
            onDismiss = { showSlowModeDialog = false },
            onSelect = { seconds ->
                showSlowModeDialog = false
                scope.launch {
                    try {
                        val result = AppGraph.api.updateSpaceSettings(kind = kind, slug = slug, slowModeSeconds = seconds)
                        if (result) {
                            info = info?.copy(slowModeSeconds = seconds)
                        }
                    } catch (err: Exception) {
                        toast("Failed to update slow mode")
                    }
                }
            },
        )
    }

    // Welcome message dialog
    if (showWelcomeDialog) {
        SpaceWelcomeMessageDialog(
            initialText = info?.welcomeMessage ?: "",
            theme = theme,
            accent = accent,
            onDismiss = { showWelcomeDialog = false },
            onSave = { updatedText ->
                scope.launch {
                    try {
                        val trimmed = updatedText.trim()
                        val welcomeMsg = if (trimmed.isEmpty()) null else trimmed
                        val result = AppGraph.api.updateSpaceSettings(kind = kind, slug = slug, welcomeMessage = welcomeMsg)
                        if (result) {
                            info = info?.copy(welcomeMessage = trimmed)
                            showWelcomeDialog = false
                        } else {
                            toast("Failed to update welcome message")
                        }
                    } catch (err: Exception) {
                        toast("Error: ${err.message}")
                    }
                }
            },
        )
    }

    // Roles sheet
    if (showRolesSheet) {
        SpaceRolesSheet(
            kind = kind,
            slug = slug,
            roles = spaceRoles,
            isDark = isDark,
            accent = accent,
            onDismiss = { showRolesSheet = false },
            onRolesChanged = { scope.launch { AppGraph.api.getSpaceRoles(kind, slug)?.let { spaceRoles = it } } },
        )
    }

    // Bans sheet
    if (showBansSheet) {
        SpaceBansSheet(
            kind = kind,
            slug = slug,
            bans = spaceBans,
            isDark = isDark,
            accent = accent,
            onDismiss = { showBansSheet = false },
            onUnban = { username ->
                scope.launch {
                    AppGraph.api.unbanSpaceMember(kind, slug, username)
                    spaceBans = spaceBans.filter { it.username != username }
                }
            },
        )
    }

    // ── sheet ───────────────────────────────────────────────────────────
    BackHandler(enabled = true) { onClose() }
    Box(
        Modifier
            .fillMaxSize()
            .background(theme.wall)
            .clickable(
                indication = null,
                interactionSource = remember { MutableInteractionSource() },
            ) { },
    ) {
        Column(Modifier.fillMaxSize().statusBarsPadding()) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .clickable { onClose() },
                ) {
                    Icon(
                        imageVector = ArtaIcons.arrowLeft,
                        contentDescription = "Back",
                        tint = theme.ink,
                        modifier = Modifier.size(22.dp),
                    )
                }
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(
                        text = if (kind == "channels") "Channel Settings" else "Group Settings",
                        style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = theme.ink,
                    )
                    Text(
                        "@" + slug,
                        style = ArtaTypography.labelSmall,
                        color = theme.inkSoft,
                    )
                }
            }

            LazyColumn(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 8.dp, bottom = 120.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                spaceHeroAndManagementSections(
                    info = info,
                    kind = kind,
                    slug = slug,
                    canManage = canManage,
                    busy = busy,
                    theme = theme,
                    accent = accent,
                    adminsCount = members.count { it.role == "owner" || it.role == "admin" },
                    rolesCount = spaceRoles.size,
                    bansCount = spaceBans.size,
                    onPickAvatar = { avatarPicked.launch("image/*") },
                    onEditName = { currentName ->
                        editorText = currentName
                        editor = SpaceEditorTarget.Name
                    },
                    onEditDescription = { currentDesc ->
                        editorText = currentDesc
                        editor = SpaceEditorTarget.Description
                    },
                    onVisibilityChanged = { want ->
                        scope.launch {
                            busy = true
                            val ok = AppGraph.api.updateSpace(
                                kind,
                                slug,
                                visibility = if (want) "public" else "private",
                            )
                            busy = false
                            if (ok) info = (info ?: SpaceInfo(slug = slug)).copy(visibility = if (want) "public" else "private")
                        }
                    },
                    onCopyInvite = {
                        val clip = android.content.ClipData.newPlainText("Invite Link", "https://artemify.cloud/" + slug)
                        val cm = context.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as? android.content.ClipboardManager
                        cm?.setPrimaryClip(clip)
                        toast("Invite link copied to clipboard")
                    },
                    onOpenRoles = { showRolesSheet = true },
                    onOpenBans = { showBansSheet = true },
                    onOpenSlowMode = { showSlowModeDialog = true },
                    onOpenWelcome = { showWelcomeDialog = true },
                    onLiveToggle = { want ->
                        scope.launch {
                            busy = true
                            AppGraph.api.setSpaceLive(kind, slug, if (want) "start" else "stop")
                            busy = false
                            info = info?.copy(liveActive = want)
                        }
                    },
                )

                // SECTION: DISCUSSION ROOMS (if groups)
                if (kind == "groups") {
                    spaceRoomsSection(
                        rooms = rooms,
                        canManage = canManage,
                        busy = busy,
                        theme = theme,
                        accent = accent,
                        onAddRoom = {
                            editorText = ""
                            editor = SpaceEditorTarget.RoomAdd
                        },
                        onRenameRoom = { room ->
                            roomRenameTarget = room
                            editorText = room.name
                            editor = SpaceEditorTarget.RoomRename
                        },
                        onDeleteRoom = { room -> confirmDeleteRoom = room },
                    )
                }

                // SECTION: MEMBERS / SUBSCRIBERS
                spaceMembersSection(
                    kind = kind,
                    members = members,
                    canManage = canManage,
                    busy = busy,
                    theme = theme,
                    accent = accent,
                    onAddMember = { addMemberOpen = true },
                    onSelectMember = { member -> targetMember = member },
                )

                // DANGER ZONE
                item {
                    SettingsGroupCard(theme = theme) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onClose() }
                                .padding(vertical = 14.dp),
                        ) {
                            Icon(
                                imageVector = ArtaIcons.logout,
                                contentDescription = null,
                                tint = Danger,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                text = if (role == "owner") "Delete and leave " + (if (kind == "channels") "channel" else "group") else "Leave " + (if (kind == "channels") "channel" else "group"),
                                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = Danger,
                            )
                        }
                    }
                }
                error?.let { message ->
                    item {
                        Text(message, color = Danger, style = ArtaTypography.labelMedium, modifier = Modifier.padding(8.dp))
                    }
                }
            }
        }
    }
}

