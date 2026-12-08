package cloud.artemify.mobile.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.style.TextOverflow
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.ui.Lucide
import cloud.artemify.mobile.ui.LucideIconPickerDialog
import cloud.artemify.mobile.ui.ChatCustomizationStore
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.zIndex
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.RoomLastMessage
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import cloud.artemify.mobile.data.SocialConversation
import cloud.artemify.mobile.data.parseIso
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.SignInPrompt
import cloud.artemify.mobile.ui.MessagesScreen
import cloud.artemify.mobile.ui.ProfileScreen
import java.time.Instant
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

@Composable
@OptIn(ExperimentalMaterial3Api::class)
internal fun MessagesScreen(
    contentPadding: PaddingValues,
    onSignIn: () -> Unit = {},
    /** Profile hand-off: jump straight into this DM thread. */
    directChat: String? = null,
    /** Open a thread as a SHELL-level overlay (always composed, never inside
     *  the pager — the pager must never be the pane's ancestor). */
    onOpenChat: (roomId: String, meta: ChatRowView) -> Unit = { _, _ -> },
) {
    val arta = cloud.artemify.mobile.ui.LocalArta.current
    val theme = chatTheme(LocalArta.current.isDark)
    val context = LocalContext.current
    var conversations by remember { mutableStateOf(InboxCache.conversations) }
    var rooms by remember { mutableStateOf(InboxCache.rooms) }
    var subRooms by remember { mutableStateOf<List<cloud.artemify.mobile.data.RoomEntry>>(emptyList()) }
    var mutedUsernames by remember { mutableStateOf(InboxCache.muted) }
    var voiceRooms by remember { mutableStateOf(InboxCache.voiceMembers) }
    var showCreateRoomDialog by remember { mutableStateOf(false) }
    var activeVoiceStageRoom by remember { mutableStateOf<Triple<String, String, String>?>(null) }
    // Own username: own rt echoes must never fabricate a self-conversation row.
    var meName by remember { mutableStateOf(InboxCache.meName) }
    var signedOut by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf(false) }
    var pinnedKeys by remember { mutableStateOf(ChatCustomizationStore.getPinned(context)) }
    var archivedKeys by remember { mutableStateOf(ChatCustomizationStore.getArchived(context)) }
    var customFolders by remember { mutableStateOf(ChatCustomizationStore.getFolders(context)) }
    var selectedFolderId by remember { mutableStateOf("all") }
    var selectedSpaceKey by remember { mutableStateOf<String?>("dms") }
    var searchQuery by remember { mutableStateOf("") }
    var isSearching by remember { mutableStateOf(false) }
    var actionTargetChat by remember { mutableStateOf<ChatRowView?>(null) }
    var showFolderManager by remember { mutableStateOf(false) }
    var myProfile by remember { mutableStateOf<SocialProfile?>(null) }
    var showUserProfileConnectionModal by remember { mutableStateOf(false) }
    var showCreateActionModal by remember { mutableStateOf(false) }
    var showNewDmDialog by remember { mutableStateOf(false) }
    var showCreateGroupDialog by remember { mutableStateOf(false) }
    var showCreateChannelDialog by remember { mutableStateOf(false) }
    var livePingMs by remember { mutableStateOf<Long?>(null) }
    var isMeasuringPing by remember { mutableStateOf(false) }
    val refreshScope = rememberCoroutineScope()
    var refreshing by remember { mutableStateOf(false) }
    val refreshState = rememberPullToRefreshState()

    fun measureLivePing() {
        if (isMeasuringPing) return
        isMeasuringPing = true
        refreshScope.launch(kotlinx.coroutines.Dispatchers.IO) {
            val start = System.currentTimeMillis()
            val success = runCatching {
                // api.artemify.cloud/health serves the real-time cluster health check
                val healthUrl = cloud.artemify.mobile.data.API_ROOT.removeSuffix("/api") + "/health"
                val url = java.net.URL(healthUrl)
                val connection = url.openConnection() as java.net.HttpURLConnection
                connection.connectTimeout = 3000
                connection.readTimeout = 3000
                connection.requestMethod = "GET"
                connection.responseCode in 200..399
            }.getOrDefault(false)
            val elapsed = (System.currentTimeMillis() - start).coerceAtLeast(1)
            kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.Main) {
                livePingMs = if (success) elapsed else null
                isMeasuringPing = false
            }
        }
    }

    LaunchedEffect(showUserProfileConnectionModal) {
        if (showUserProfileConnectionModal) {
            measureLivePing()
        }
    }

    // Open-thread hand-off goes to the SHELL (ChatOverlay lives above the
    // pager); the messages page itself is just the list.
    LaunchedEffect(directChat) {
        if (directChat != null) {
            onOpenChat(
                directChat,
                ChatRowView(
                    key = directChat,
                    roomId = directChat,
                    name = "@" + directChat.removePrefix("g:").removePrefix("c:"),
                    avatarUrl = "",
                    verified = false,
                    isRoom = directChat.startsWith("g:") || directChat.startsWith("c:") || directChat.startsWith("r:"),
                    lastBody = "",
                    lastAt = "",
                    lastMine = false,
                    lastReadAt = null,
                    unreadCount = 0,
                ),
            )
        }
    }

    suspend fun loadInbox(silent: Boolean) {
        try {
            val list = AppGraph.api.conversations()
            if (list == null && AppGraph.api.bearerToken == null) {
                signedOut = true
                return
            }
            if (list != null) {
                conversations = list
                InboxCache.conversations = list
            }
            // Fetch all active stories so anyone in chat list with an active story gets the colored ring
            kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.IO).launch {
                runCatching { StoriesStore.refreshAll(AppGraph.api) }
            }
            runCatching { AppGraph.api.rooms() }.onSuccess { listRooms ->
                rooms = listRooms.orEmpty()
                InboxCache.rooms = listRooms.orEmpty()
            }
            // Background load of discussion/voice sub-rooms for all joined groups
            val currentGroups = (rooms.ifEmpty { InboxCache.rooms }).filter { it.room.startsWith("g:") }
            currentGroups.forEach { g ->
                val slug = g.room.removePrefix("g:")
                val grList = runCatching { AppGraph.api.groupRooms(slug) }.getOrNull().orEmpty()
                if (grList.isNotEmpty()) {
                    val newEntries = grList.map { gr ->
                        val isV = gr.slug.endsWith("-voice") || gr.name.contains("voice", ignoreCase = true) || gr.kind == "voice"
                        cloud.artemify.mobile.data.RoomEntry(
                            room = gr.room,
                            name = gr.name,
                            kind = if (isV) "voice" else "group-room",
                            parentRoom = "g:$slug",
                        )
                    }
                    subRooms = (subRooms.filter { sr -> !newEntries.any { it.room == sr.room } } + newEntries)
                }
            }
            runCatching { AppGraph.api.mutedUsernames() }.onSuccess { muted ->
                mutedUsernames = muted.orEmpty().toSet()
                InboxCache.muted = muted.orEmpty().toSet()
            }
            if (meName == null || myProfile == null) {
                runCatching { AppGraph.api.ownProfile() }.onSuccess { p ->
                    if (p != null) {
                        myProfile = p
                        meName = p.username
                        InboxCache.meName = p.username
                        cloud.artemify.mobile.ui.saveSelfUsername(context, p.username)
                    }
                }
            }
            failed = false
        } catch (err: Exception) {
            // Cached rows stay up; only a truly empty open escalates.
            if (conversations == null) failed = true
        }
    }

    LaunchedEffect(Unit) {
        loadInbox(false)
        runCatching { cloud.artemify.mobile.ui.StoriesStore.refresh(AppGraph.api) }
    }

    // Realtime: keep the rt.v1 socket wanted while the inbox is visible and
    // push frames bump rows live — new-message hunting needs no refresh.
    DisposableEffect(Unit) {
        RtClient.init(context)
        RtClient.want("messages", true)
        onDispose { RtClient.want("messages", false) }
    }
    LaunchedEffect(Unit) {
        RtClient.frames.collect { frame ->
            if (frame is RtFrame.Voice) {
                val updated = InboxCache.voiceMembers + (frame.room to frame.members)
                InboxCache.voiceMembers = updated
                voiceRooms = updated
            }
            if (frame is RtFrame.Msg) {
                if (frame.msg.body.startsWith("[CinemaSync:")) return@collect
                val nowIso = java.time.Instant.now().toString()
                val msg = frame.msg
                if (msg.room.isNotEmpty()) {
                    val slug = msg.room
                    val hit = rooms.any { it.room == slug || slug.endsWith(":" + it.room) }
                    rooms = rooms.map { entry ->
                        if (entry.room == slug || slug.endsWith(":" + entry.room)) {
                            entry.copy(
                                lastMessage = RoomLastMessage(
                                    body = msg.body,
                                    senderId = msg.from,
                                    senderUsername = msg.from,
                                    createdAt = nowIso,
                                ),
                            )
                        } else entry
                    }
                    if (!hit) {
                        runCatching { AppGraph.api.rooms() }.getOrNull()?.let { rooms = it.orEmpty() }
                    }
                } else if (msg.from.isNotEmpty()) {
                    if (msg.from == meName) {
                        // Own echo: bump the row I wrote to (msg.to) — no self stub.
                        val partner = msg.to
                        if (partner.isNotEmpty()) {
                            conversations = conversations.orEmpty().map { c ->
                                if (c.partnerUsername == partner) {
                                    c.copy(lastMessage = msg.body, lastMessageAt = nowIso, lastMine = true)
                                } else c
                            }
                        }
                        return@collect
                    }
                    val bumped = conversations.orEmpty()
                    val idx = bumped.indexOfFirst { it.partnerUsername == msg.from }
                    conversations = if (idx >= 0) {
                        bumped.mapIndexed { li, c ->
                            if (li == idx) {
                                c.copy(
                                    lastMessage = msg.body,
                                    lastMessageAt = nowIso,
                                    lastMine = false,
                                    unreadCount = c.unreadCount + 1,
                                )
                            } else c
                        }
                    } else {
                        // New partner never seen in this session — stub row.
                        val stub = SocialConversation(
                            partnerUsername = msg.from,
                            lastMessage = msg.body,
                            lastMessageAt = nowIso,
                            unreadCount = 1,
                        )
                        listOf(stub) + bumped
                    }
                }
            }
        }
    }

    if (failed) {
        Text(
            "Messages unavailable — check your connection.",
            style = ArtaTypography.labelLarge,
            color = theme.inkSoft,
            modifier = Modifier.padding(contentPadding).padding(16.dp),
        )
        return
    }

    if (signedOut) {
        SignInPrompt(
            contentPadding = contentPadding,
            message = "Your inbox lives behind a sign in.",
            onSignIn = onSignIn,
        )
        return
    }

    val merged: List<ChatRowView> = remember(conversations, rooms, pinnedKeys, archivedKeys) {
        val fromDms = conversations.orEmpty().map { ChatRow.Dm(it).view() }
        val fromRooms = rooms.map { ChatRow.Room(it).view() }
        (fromDms + fromRooms).sortedWith(
            compareByDescending<ChatRowView> { pinnedKeys.contains(it.key) }
                .thenByDescending { parseIso(it.lastAt) ?: 0L }
        )
    }

    val activeFolder = customFolders.firstOrNull { it.id == selectedFolderId }
        ?: customFolders.firstOrNull { it.enabled }
        ?: customFolders.firstOrNull()
    val filterType = activeFolder?.filterType ?: "all"

    val filtered = merged.filter { row ->
        val isArchived = archivedKeys.contains(row.key)
        if (filterType == "archived") {
            isArchived
        } else {
            if (isArchived) return@filter false
            when (filterType) {
                "all" -> true
                "unread" -> row.unreadCount > 0
                "groups" -> row.isRoom && !row.roomId.startsWith("c:")
                "channels" -> row.roomId.startsWith("c:")
                "dms" -> !row.isRoom && !row.verified
                "bots" -> row.verified && !row.isRoom
                else -> true
            }
        }
    }

    val chatListState = androidx.compose.foundation.lazy.rememberLazyListState()
    val firstFilteredKey = filtered.firstOrNull()?.key
    LaunchedEffect(firstFilteredKey) {
        if (firstFilteredKey != null) {
            chatListState.animateScrollToItem(0)
        }
    }

    Box(Modifier.fillMaxSize().background(arta.background)) {
        Row(Modifier.fillMaxSize()) {
            // ── 1. Discord / JetBrains Left Navigation Rail (68dp) ──
            val isDmsSelected = selectedSpaceKey == null || selectedSpaceKey == "dms"
            MessagesNavRail(
                rooms = rooms,
                selectedSpaceKey = selectedSpaceKey,
                onSelectSpaceKey = { selectedSpaceKey = it },
                conversations = conversations,
                theme = theme,
                arta = arta,
                contentPadding = contentPadding,
                myProfile = myProfile,
                meName = meName,
                onProfileClick = { showUserProfileConnectionModal = true },
            )

            // ── 2. Main Content Pane (JetBrains Docked Island Design) ──
            val openStoryViewer = LocalStoryViewer.current
            val paneShape = RoundedCornerShape(18.dp)
            val paneBg = if (theme.dark) Color(0xFF1E1F22) else Color(0xFFFFFFFF)
            val paneBorder = BorderStroke(1.dp, if (theme.dark) Color(0xFF2B2D33) else Color(0xFFE2E4E8))

            Surface(
                shape = paneShape,
                color = paneBg,
                border = paneBorder,
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .padding(
                        top = contentPadding.calculateTopPadding() + 4.dp,
                        bottom = contentPadding.calculateBottomPadding() + 6.dp,
                        end = 8.dp,
                    ),
            ) {
                Box(modifier = Modifier.fillMaxSize()) {
                    if (isDmsSelected) {
                        // ── Direct Messages View (Screenshot 1) ──
                        MessagesDirectList(
                            conversations = conversations,
                            onConversationsChange = { conversations = it },
                            searchQuery = searchQuery,
                            onSearchQueryChange = { searchQuery = it },
                            isSearching = isSearching,
                            onToggleSearching = { isSearching = !isSearching },
                            onCreateActionClick = { showCreateActionModal = true },
                            onOpenChat = onOpenChat,
                            openStoryViewer = { openStoryViewer(it) },
                            refreshing = refreshing,
                            onRefresh = {
                                refreshScope.launch {
                                    refreshing = true
                                    runCatching { loadInbox(true) }
                                    refreshing = false
                                }
                            },
                            refreshState = refreshState,
                            pinnedKeys = pinnedKeys,
                            mutedUsernames = mutedUsernames,
                            myProfile = myProfile,
                            meName = meName,
                            chatListState = chatListState,
                            onActionTargetChat = { actionTargetChat = it },
                            theme = theme,
                            arta = arta,
                        )
                    } else {
                // ── Group / Space View (Screenshot 0) ──
                val currentSpace = rooms.firstOrNull { it.room == selectedSpaceKey }
                val spaceSubRooms = subRooms.filter { it.parentRoom == selectedSpaceKey }
                MessagesSpaceChannels(
                    currentSpace = currentSpace,
                    selectedSpaceKey = selectedSpaceKey,
                    spaceSubRooms = spaceSubRooms,
                    voiceRooms = voiceRooms,
                    theme = theme,
                    arta = arta,
                    onCreateActionClick = { showCreateActionModal = true },
                    onOpenChat = onOpenChat,
                    onOpenVoiceStage = { rKey, rName, pRoom ->
                        activeVoiceStageRoom = Triple(rKey, rName, pRoom)
                    },
                    isSearching = isSearching,
                    onToggleSearching = { isSearching = !isSearching },
                )
            }
        }
    }
}

        activeVoiceStageRoom?.let { (rKey, rName, pRoom) ->
            val parentTitle = rooms.firstOrNull { it.room == pRoom }?.name.orEmpty()
            val isJoined = voiceRooms[rKey]?.isNotEmpty() == true
            VoiceStageSheet(
                roomKey = rKey,
                roomTitle = rName,
                parentSpaceTitle = parentTitle,
                members = voiceRooms[rKey].orEmpty(),
                isJoined = isJoined,
                theme = theme,
                accent = arta.accent,
                onDismiss = { activeVoiceStageRoom = null },
                onJoinVoice = { RtClient.joinVoice(rKey) },
                onLeaveVoice = { RtClient.leaveVoice(rKey) },
                onOpenTextChat = {
                    activeVoiceStageRoom = null
                    val entry = rooms.firstOrNull { it.room == rKey }
                    if (entry != null) {
                        onOpenChat(
                            entry.room,
                            ChatRowView(
                                key = entry.room,
                                roomId = entry.room,
                                name = entry.name,
                                avatarUrl = entry.avatarUrl,
                                verified = false,
                                isRoom = true,
                                lastBody = entry.lastMessage?.body.orEmpty(),
                                lastAt = entry.lastMessage?.createdAt.orEmpty(),
                                lastMine = entry.lastMessage?.senderId == "me",
                                lastReadAt = null,
                                unreadCount = 0,
                                parentRoom = entry.parentRoom.orEmpty(),
                                kind = entry.kind.orEmpty(),
                            ),
                        )
                    }
                },
            )
        }

        if (showCreateRoomDialog) {
            CreateRoomDialog(
                groups = rooms,
                onDismiss = { showCreateRoomDialog = false },
                onCreated = { newRoom ->
                    showCreateRoomDialog = false
                    subRooms = (subRooms + newRoom).distinctBy { it.room }
                    refreshScope.launch {
                        runCatching { AppGraph.api.rooms() }.onSuccess {
                            rooms = it.orEmpty()
                            InboxCache.rooms = it.orEmpty()
                        }
                    }
                },
            )
        }

        if (showCreateActionModal) {
            CreateActionModal(
                onDismiss = { showCreateActionModal = false },
                onNewDm = {
                    showCreateActionModal = false
                    showNewDmDialog = true
                },
                onNewGroup = {
                    showCreateActionModal = false
                    showCreateGroupDialog = true
                },
                onNewChannelRoom = {
                    showCreateActionModal = false
                    showCreateRoomDialog = true
                },
                onNewBroadcast = {
                    showCreateActionModal = false
                    showCreateChannelDialog = true
                },
                theme = theme,
                arta = arta,
            )
        }

        if (showNewDmDialog) {
            NewDmDialog(
                onDismiss = { showNewDmDialog = false },
                onConfirm = { uname ->
                    showNewDmDialog = false
                    onOpenChat(
                        uname,
                        ChatRowView(
                            key = uname,
                            roomId = uname,
                            name = "@$uname",
                            avatarUrl = "",
                            verified = false,
                            isRoom = false,
                            lastBody = "",
                            lastAt = "",
                            lastMine = false,
                            lastReadAt = null,
                            unreadCount = 0,
                        ),
                    )
                },
                theme = theme,
                arta = arta,
            )
        }

        if (showCreateGroupDialog) {
            var groupBusy by remember { mutableStateOf(false) }
            CreateGroupDialog(
                onDismiss = { showCreateGroupDialog = false },
                onConfirm = { gName, pickedIcon ->
                    groupBusy = true
                    refreshScope.launch {
                        val newGrp = AppGraph.api.createGroup(gName)
                        if (newGrp != null) {
                            ChatCustomizationStore.setSpaceIcon(context, "g:${newGrp.slug}", pickedIcon)
                            runCatching { AppGraph.api.rooms() }.onSuccess {
                                rooms = it.orEmpty()
                                InboxCache.rooms = it.orEmpty()
                            }
                            selectedSpaceKey = "g:${newGrp.slug}"
                            showCreateGroupDialog = false
                            android.widget.Toast.makeText(context, "Space '${newGrp.name}' created!", android.widget.Toast.LENGTH_SHORT).show()
                        } else {
                            android.widget.Toast.makeText(context, "Failed to create space", android.widget.Toast.LENGTH_SHORT).show()
                        }
                        groupBusy = false
                    }
                },
                theme = theme,
                arta = arta,
                busy = groupBusy,
            )
        }

        if (showCreateChannelDialog) {
            var chanBusy by remember { mutableStateOf(false) }
            CreateChannelDialog(
                onDismiss = { showCreateChannelDialog = false },
                onConfirm = { cName, pickedIcon ->
                    chanBusy = true
                    refreshScope.launch {
                        val newChan = AppGraph.api.createChannel(cName)
                        if (newChan != null) {
                            ChatCustomizationStore.setSpaceIcon(context, "c:${newChan.slug}", pickedIcon)
                            runCatching { AppGraph.api.rooms() }.onSuccess {
                                rooms = it.orEmpty()
                                InboxCache.rooms = it.orEmpty()
                            }
                            selectedSpaceKey = "c:${newChan.slug}"
                            showCreateChannelDialog = false
                            android.widget.Toast.makeText(context, "Channel '${newChan.name}' created!", android.widget.Toast.LENGTH_SHORT).show()
                        } else {
                            android.widget.Toast.makeText(context, "Failed to create channel", android.widget.Toast.LENGTH_SHORT).show()
                        }
                        chanBusy = false
                    }
                },
                theme = theme,
                arta = arta,
                busy = chanBusy,
            )
        }

        if (showUserProfileConnectionModal) {
            UserProfileConnectionModal(
                myProfile = myProfile,
                meName = meName,
                livePingMs = livePingMs,
                isMeasuringPing = isMeasuringPing,
                onMeasurePing = { measureLivePing() },
                onOpenSavedMessages = {
                    showUserProfileConnectionModal = false
                    meName?.let {
                        onOpenChat(
                            it,
                            ChatRowView(
                                key = it,
                                roomId = it,
                                name = myProfile?.displayName ?: "@$it",
                                avatarUrl = myProfile?.avatarUrl.orEmpty(),
                                verified = myProfile?.verified ?: false,
                                isRoom = false,
                                lastBody = "",
                                lastAt = "",
                                lastMine = false,
                                lastReadAt = null,
                                unreadCount = 0,
                            ),
                        )
                    }
                },
                onDismiss = { showUserProfileConnectionModal = false },
                theme = theme,
                arta = arta,
            )
        }

        actionTargetChat?.let { target ->
            val isPinned = pinnedKeys.contains(target.key)
            val isArchived = archivedKeys.contains(target.key)
            val isMuted = !target.isRoom && mutedUsernames.contains(target.key)

            ChatActionSheet(
                target = target,
                isPinned = isPinned,
                isArchived = isArchived,
                isMuted = isMuted,
                theme = theme,
                accent = arta.accent,
                onDismiss = { actionTargetChat = null },
                onTogglePin = {
                    val willPin = ChatCustomizationStore.togglePin(context, target.key)
                    pinnedKeys = if (willPin) pinnedKeys + target.key else pinnedKeys - target.key
                },
                onToggleArchive = {
                    val willArchive = ChatCustomizationStore.toggleArchive(context, target.key)
                    archivedKeys = if (willArchive) archivedKeys + target.key else archivedKeys - target.key
                },
                onToggleMute = {
                    refreshScope.launch {
                        runCatching { AppGraph.api.setThreadMuted(target.key, !isMuted) }
                        mutedUsernames = if (isMuted) mutedUsernames - target.key else mutedUsernames + target.key
                    }
                },
                onToggleRead = {
                    if (!target.isRoom) {
                        conversations = conversations.orEmpty().map { c ->
                            if (c.partnerUsername == target.key) {
                                c.copy(unreadCount = if (c.unreadCount > 0) 0 else 1)
                            } else c
                        }
                    }
                },
                onToggleBlock = if (!target.isRoom) {
                    {
                        refreshScope.launch {
                            runCatching { AppGraph.api.setThreadBlocked(target.key, true) }
                            android.widget.Toast.makeText(context, "User blocked", android.widget.Toast.LENGTH_SHORT).show()
                        }
                    }
                } else null,
                onDeleteChat = {
                    refreshScope.launch {
                        if (target.isRoom) {
                            rooms = rooms.filter { it.room != target.roomId }
                        } else {
                            runCatching { AppGraph.api.clearThreadHistory(target.key) }
                            conversations = conversations.orEmpty().filter { it.partnerUsername != target.key }
                        }
                    }
                },
            )
        }

        if (showFolderManager) {
            FolderManagerSheet(
                folders = customFolders,
                theme = theme,
                accent = arta.accent,
                onDismiss = { showFolderManager = false },
                onUpdateFolders = { updated ->
                    customFolders = updated
                    if (customFolders.none { it.id == selectedFolderId && it.enabled }) {
                        selectedFolderId = customFolders.firstOrNull { it.enabled }?.id ?: "all"
                    }
                },
            )
        }
    }
}





