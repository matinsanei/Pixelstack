package cloud.artemify.mobile.ui

import android.content.Context
import cloud.artemify.mobile.data.CinemaState
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.widget.Toast
import android.widget.VideoView
import androidx.activity.compose.BackHandler
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.material3.OutlinedTextField
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.material3.Surface
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.ui.zIndex
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.R
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthException
import cloud.artemify.mobile.data.GiftCatalog
import cloud.artemify.mobile.data.GroupRoom
import cloud.artemify.mobile.data.MessageReaction
import cloud.artemify.mobile.data.RoomThreadPage
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import cloud.artemify.mobile.data.SocialMessage
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.ThreadPage
import cloud.artemify.mobile.data.SpaceMember
import cloud.artemify.mobile.data.timeAgo
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import coil.size.Size
import java.io.File
import java.time.Instant
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.put
import org.json.JSONObject

// Popup state for Native-style keyboard/emoji/attach management
private enum class PopupState {
    Hidden,
    Keyboard,
    EmojiPanel,
    AttachPanel,
}

@Composable
fun ChatScreen(
    username: String,
    contentPadding: PaddingValues,
    displayName: String = "",
    avatarUrl: String = "",
    /** For r:{id} sub-rooms — the parent group slug (settings + rail context). */
    parentRoomSlug: String = "",
    onBack: () -> Unit = {},
    onOpenProfile: () -> Unit = {},
    onOpenUserProfile: (String) -> Unit = {},
    /** Rail taps: swap the pane in place (roomRef, parentGroupSlug). */
    onOpenRoomRequested: (String, String) -> Unit = { _, _ -> },
) {
    val arta = cloud.artemify.mobile.ui.LocalArta.current
    val openMediaViewer = cloud.artemify.mobile.ui.LocalMediaViewer.current
    val theme = chatTheme(arta.isDark)
    val context = LocalContext.current
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    val isRoom =
        username.startsWith("g:") || username.startsWith("c:") || username.startsWith("r:")
    val shortName = username.removePrefix("g:").removePrefix("c:").removePrefix("r:")
    val selfUser = loadSelfUsername(context)
    val isSavedMessages = username == "core:saved-messages" ||
        username.equals("saved", ignoreCase = true) ||
        (selfUser != null && username.equals(selfUser, ignoreCase = true))
    // Space settings context: groups and sub-rooms -> group; channels -> channel; DMs -> dm.
    val spaceKind = when {
        username.startsWith("c:") -> "channels"
        username.startsWith("g:") || username.startsWith("r:") -> "groups"
        else -> "dm"
    }
    val spaceSlug = when {
        username.startsWith("r:") -> parentRoomSlug
        username.startsWith("g:") || username.startsWith("c:") -> shortName
        else -> {
            val self = loadSelfUsername(context).orEmpty()
            listOf(self, shortName).filter { it.isNotBlank() }.sorted().joinToString("-")
        }
    }

    val initialCached = remember(username, selfUser, isSavedMessages) {
        val cacheKey = if (isSavedMessages) "core:saved-messages" else username
        cloud.artemify.mobile.data.ChatCache.get(context, cacheKey).map { msg ->
            if (selfUser != null && !msg.senderUsername.isNullOrBlank()) {
                val isMine = msg.senderUsername.equals(selfUser, ignoreCase = true)
                msg.copy(senderId = if (isMine) "me" else "them")
            } else msg
        }
    }
    var acked by remember(username) { mutableStateOf<List<SocialMessage>>(initialCached) }
    var stickerFiles by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var menuAnchorY by remember { mutableStateOf(0f) }
    var rootHpx by remember { mutableStateOf(0f) }
    var selecting by remember { mutableStateOf(false) }
    val selectedIds = remember { mutableStateListOf<String>() }
    var unseenCount by remember { mutableStateOf(0) }
    var animFiles by remember { mutableStateOf<Map<String, Any>>(emptyMap()) }
    var animCount by remember { mutableStateOf(-1) }
    LaunchedEffect(Unit) {
        withContext(Dispatchers.IO) {
            runCatching {
                val raw = AppGraph.api.fetchText("https://artemify.cloud/mock/stickers/manifest.json")
                val arr = org.json.JSONArray(raw)
                val map = mutableMapOf<String, String>()
                for (i in 0 until arr.length()) {
                    val entry = arr.getJSONObject(i)
                    map[entry.getString("slug")] = entry.getString("file")
                }
                stickerFiles = map
            }
            // Native-style gift catalog: ~853 Lottie models on MinIO,
            // absolute URLs merge with the legacy web packs. The first
            // shelf cells get their disk cache warmed in the background so
            // the first open is a parse-only path, no network burst.
            runCatching {
                val catalog = GiftCatalog.slugs()
                stickerFiles = stickerFiles + catalog
                scope.launch {
                    catalog.entries.take(6).forEach { (_, url) ->
                        withContext(Dispatchers.IO) {
                            runCatching {
                                if (!isAllowedArtemifyUrl(url)) return@runCatching
                                val dir = File(context.cacheDir, "gifts")
                                dir.mkdirs()
                                val file = File(dir, "${safeCacheKey(url)}.json")
                                if (!file.exists() || file.length() == 0L) {
                                    file.writeText(fetchGiftText(url))
                                }
                            }
                        }
                    }
                }
            }
            runCatching {
                val raw = AppGraph.api.fetchText("https://artemify.cloud/emoji/anim/manifest.json")
                val obj = org.json.JSONObject(raw)
                val map = mutableMapOf<String, Any>()
                for (key in obj.keys()) {
                    val v = obj.opt(key) ?: continue
                    if (v is String) {
                        val file = if (v.startsWith("http")) v else "https://artemify.cloud" + v
                        map[key] = file
                    } else if (v is org.json.JSONArray) {
                        val list = ArrayList<String>()
                        for (j in 0 until v.length()) {
                            val entry = v.optString(j)
                            if (entry.isNotEmpty()) {
                                val file = if (entry.startsWith("http")) entry else "https://artemify.cloud" + entry
                                list.add(file)
                            }
                        }
                        if (list.isNotEmpty()) map[key] = list
                    }
                }
                animFiles = map
                animCount = map.size
            }
        }.onFailure { animCount = -2 }
    }
    var unreadIds by remember(username) { mutableStateOf<List<String>>(emptyList()) }
    val isBottomVisible by remember {
        derivedStateOf {
            listState.firstVisibleItemIndex <= 1 ||
            listState.layoutInfo.visibleItemsInfo.any { it.index <= 1 }
        }
    }
    LaunchedEffect(isBottomVisible) {
        if (isBottomVisible) {
            unseenCount = 0
            if (unreadIds.isNotEmpty()) {
                unreadIds = emptyList()
            }
        }
    }
    var typing by remember { mutableStateOf(false) }
    var loading by remember(username) { mutableStateOf(initialCached.isEmpty()) }
    var hasMore by remember { mutableStateOf(false) }
    var loadingMore by remember { mutableStateOf(false) }
    var pinned by remember { mutableStateOf("") }
    var pinDismissed by remember { mutableStateOf(false) }
    var roomName by remember { mutableStateOf("") }
    var roomRole by remember(username) { mutableStateOf("") }
    var roomSenderNames by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var roomSenderAvatars by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var forwardTargetMessage by remember { mutableStateOf<SocialMessage?>(null) }
    var canPostRoom by remember { mutableStateOf(true) }
    var draft by rememberSaveable(username) { mutableStateOf(ChatDrafts.get(context, shortName)) }
    var muted by remember { mutableStateOf(false) }
    var blocked by remember { mutableStateOf(false) }
    var rtTick by remember { mutableStateOf(0) }
    var rtDebug by remember { mutableStateOf(false) }
    var highlightId by remember { mutableStateOf<String?>(null) }
    var highlightFlashJob: kotlinx.coroutines.Job? by remember { mutableStateOf(null) }
    var composerTopY by remember { mutableStateOf(0f) }
    var composerHeight by remember { mutableStateOf(0f) }
    var lastTypingAt by remember { mutableStateOf(0L) }
    val rtc by RtClient.status.collectAsState()

    // ── Voice Recording State ──
    var isRecordingVoice by remember { mutableStateOf(false) }
    var voiceDurationSec by remember { androidx.compose.runtime.mutableIntStateOf(0) }
    var activeVoiceFile by remember { mutableStateOf<File?>(null) }
    var voiceRecorder by remember { mutableStateOf<android.media.MediaRecorder?>(null) }
    var voiceStartMs by remember { androidx.compose.runtime.mutableLongStateOf(0L) }

    val recordAudioPermission = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (!granted) {
            android.widget.Toast.makeText(context, "Microphone permission is required to record voice notes", android.widget.Toast.LENGTH_SHORT).show()
        }
    }

    LaunchedEffect(isRecordingVoice) {
        if (isRecordingVoice) {
            voiceDurationSec = 0
            while (isRecordingVoice) {
                kotlinx.coroutines.delay(1000)
                voiceDurationSec++
            }
        }
    }

    fun startVoiceRecording() {
        val hasPerm = androidx.core.content.ContextCompat.checkSelfPermission(
            context,
            android.Manifest.permission.RECORD_AUDIO,
        ) == android.content.pm.PackageManager.PERMISSION_GRANTED
        if (!hasPerm) {
            recordAudioPermission.launch(android.Manifest.permission.RECORD_AUDIO)
            return
        }
        val file = File(context.cacheDir, "voice_${System.currentTimeMillis()}.m4a")
        activeVoiceFile = file
        voiceStartMs = System.currentTimeMillis()
        try {
            val recorder = if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
                android.media.MediaRecorder(context)
            } else {
                @Suppress("DEPRECATION")
                android.media.MediaRecorder()
            }.apply {
                setAudioSource(android.media.MediaRecorder.AudioSource.MIC)
                setOutputFormat(android.media.MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(android.media.MediaRecorder.AudioEncoder.AAC)
                setAudioEncodingBitRate(96000)
                setAudioSamplingRate(44100)
                setOutputFile(file.absolutePath)
                prepare()
                start()
            }
            voiceRecorder = recorder
            isRecordingVoice = true
        } catch (e: Exception) {
            android.widget.Toast.makeText(context, "Could not start audio recorder", android.widget.Toast.LENGTH_SHORT).show()
            voiceRecorder = null
            activeVoiceFile = null
            isRecordingVoice = false
        }
    }

    // ── Extras ────────────────────────────────────────────────────────
    var notJoined by remember(username) { mutableStateOf(false) }
    var groupRooms by remember(username) { mutableStateOf<List<GroupRoom>>(emptyList()) }
    var voiceRooms by remember(username) { mutableStateOf<Map<String, List<RtFrame.VoiceMemberView>>>(emptyMap()) }
    var peerProfile by remember(username) { mutableStateOf<SocialProfile?>(null) }
    var spaceSettingsOpen by remember(username) { mutableStateOf(false) }
    var activeVoiceStage by remember(username) { mutableStateOf(false) }
    var cinemaState by remember(username) { mutableStateOf<cloud.artemify.mobile.data.CinemaState?>(null) }
    var cinemaExpanded by remember(username) { mutableStateOf(true) }
    var cinemaDockedTop by remember(username) { mutableStateOf(false) }
    var cinemaDismissed by remember(username) { mutableStateOf(false) }
    var cinemaFullscreen by remember(username) { mutableStateOf(false) }
    var showStartCinemaDialog by remember(username) { mutableStateOf(false) }
    var cinemaUrlInput by remember(username) { mutableStateOf("") }
    var cinemaTitleInput by remember(username) { mutableStateOf("") }

    LaunchedEffect(username) {
        val cs = runCatching { AppGraph.api.getCinema(spaceKind, spaceSlug) }.getOrNull()
        cinemaState = cs
        if (cs != null && cs.active && cs.url.isNotBlank()) {
            val selfUser = loadSelfUsername(context)
            val isLeaderUser = (selfUser != null && cs.startedBy.equals(selfUser, ignoreCase = true)) || cs.startedBy == "me"
            // If this client was already watching in this space, sync to newest position
            if (CinemaSessionManager.state != null && !CinemaSessionManager.isDismissed && CinemaSessionManager.spaceSlug == spaceSlug) {
                CinemaSessionManager.start(spaceKind, spaceSlug, cs, isLeaderUser, ref = username)
            }
        } else if (CinemaSessionManager.spaceSlug == spaceSlug && CinemaSessionManager.state != null) {
            CinemaSessionManager.stop()
        }
    }

    val initialOutbox = remember(username, selfUser, isSavedMessages) {
        if (isSavedMessages) cloud.artemify.mobile.data.ChatCache.getOutbox(context, "core:saved-messages")
        else emptyList()
    }
    // Keyed by the chat only: resolving selfUser later in the same session
    // must not wipe ordinary-chat pending/failed messages. Saved Messages
    // outbox entries are merged in below once the account is known.
    val pending = remember(username) {
        mutableStateListOf<SocialMessage>().apply { addAll(initialOutbox) }
    }
    val failedClientIds = remember(username) {
        mutableStateListOf<String>().apply {
            initialOutbox.mapNotNullTo(this) { it.clientId ?: it.id }
        }
    }
    LaunchedEffect(initialOutbox) {
        initialOutbox.forEach { msg ->
            val duplicate = pending.any {
                it.id == msg.id || (msg.clientId != null && it.clientId == msg.clientId)
            }
            if (!duplicate) pending.add(msg)
            val failedId = msg.clientId ?: msg.id
            if (!failedClientIds.contains(failedId)) failedClientIds.add(failedId)
        }
    }
    val revealedSpoilers = remember(username) { mutableStateListOf<String>() }
    val seenMessageIds = remember(username) { mutableSetOf<String>() }
    var initialLoadDone by remember(username) { mutableStateOf(false) }

    LaunchedEffect(acked.isNotEmpty()) {
        if (acked.isNotEmpty() && !initialLoadDone) {
            acked.forEach { seenMessageIds.add(it.id) }
            initialLoadDone = true
        }
    }

    LaunchedEffect(listState.firstVisibleItemIndex, listState.firstVisibleItemScrollOffset) {
        if (isBottomVisible) {
            unseenCount = 0
            if (unreadIds.isNotEmpty()) unreadIds = emptyList()
        } else if (unreadIds.isNotEmpty()) {
            val visibleMsgIds = mutableSetOf<String>()
            val reversed = (acked + pending.toList()).asReversed()
            for (info in listState.layoutInfo.visibleItemsInfo) {
                reversed.getOrNull(info.index)?.let { visibleMsgIds.add(it.id) }
            }
            if (visibleMsgIds.isNotEmpty()) {
                val remaining = unreadIds.filterNot { visibleMsgIds.contains(it) }
                if (remaining.size != unreadIds.size) {
                    unreadIds = remaining
                }
            }
        }
    }

    var menuFor by remember { mutableStateOf<SocialMessage?>(null) }
    var headerMenu by remember { mutableStateOf(false) }
    var attachOpen by remember { mutableStateOf(false) }
    // Native-style popup state: keyboard XOR emoji panel
    var popupState by remember { mutableStateOf<PopupState>(PopupState.Hidden) }
    var emojiOpen by remember { mutableStateOf(false) }
    var stickerOpen by remember { mutableStateOf(false) }
    val inputFocusRequester = remember { androidx.compose.ui.focus.FocusRequester() }
    val focusManager = androidx.compose.ui.platform.LocalFocusManager.current
    var keyboardHeight by remember { mutableStateOf(320.dp) }
    val density = LocalDensity.current
    
    // Composition forms (web parity): poll / checklist / date / article.
    var formKind by remember { mutableStateOf<String?>(null) }
    val keyboard = androidx.compose.ui.platform.LocalSoftwareKeyboardController.current
    
    // Helper function to show popup (Native pattern)
    fun showPopup(newState: PopupState) {
        when (newState) {
            PopupState.Hidden -> {
                emojiOpen = false
                stickerOpen = false
                focusManager.clearFocus()
                keyboard?.hide()
                popupState = PopupState.Hidden
            }
            PopupState.Keyboard -> {
                emojiOpen = false
                stickerOpen = false
                popupState = PopupState.Keyboard
                scope.launch {
                    delay(50)
                    inputFocusRequester.requestFocus()
                }
            }
            PopupState.EmojiPanel -> {
                popupState = PopupState.EmojiPanel
                emojiOpen = true
                stickerOpen = false
                focusManager.clearFocus()
                keyboard?.hide()
            }
            PopupState.AttachPanel -> {
                popupState = PopupState.AttachPanel
                emojiOpen = false
                stickerOpen = false
                focusManager.clearFocus()
                keyboard?.hide()
            }
        }
    }
    
    var editing by remember { mutableStateOf<SocialMessage?>(null) }
    var replyTo by remember { mutableStateOf<SocialMessage?>(null) }
    var confirmClear by remember { mutableStateOf(false) }
    var confirmDelete by remember { mutableStateOf<SocialMessage?>(null) }
    var inChatSearchOpen by remember { mutableStateOf(false) }
    var inChatSearchQuery by remember { mutableStateOf("") }

    LaunchedEffect(replyTo) {
        if (replyTo != null) {
            popupState = PopupState.Keyboard
            emojiOpen = false
            stickerOpen = false
            delay(50)
            runCatching {
                inputFocusRequester.requestFocus()
                keyboard?.show()
            }
        }
    }

    // Double-tap send shield (web parity: identical body within 1200ms once).
    var lastSendMs by remember { mutableStateOf(0L) }
    var lastSendBody by remember { mutableStateOf("") }

    val effectiveHeader = when {
        isSavedMessages -> "Saved Messages"
        isRoom -> roomName.ifEmpty { shortName }
        else -> displayName.ifEmpty { "@" + shortName }
    }

    // Own messages: glide to the bottom instead of teleporting.
    suspend fun scrollBottomAnimated() {
        unseenCount = 0
        unreadIds = emptyList()
        // Wait for layout update to complete before scrolling
        delay(150)
        runCatching {
            // Initial scroll
            listState.animateScrollToItem(0, 0)
            // Short delay before second scroll pass
            delay(50)
            listState.scrollToItem(0, 0)
        }
        unseenCount = 0
        unreadIds = emptyList()
    }

    suspend fun deliverPhoto(uri: android.net.Uri, caption: String) {
        val staged = File(context.cacheDir, "dm_" + System.currentTimeMillis() + ".jpg")
        try {
            context.contentResolver.openInputStream(uri)!!.use { input ->
                val bmp = BitmapFactory.decodeStream(input)
                if (bmp != null) {
                    staged.outputStream().use { out -> bmp.compress(android.graphics.Bitmap.CompressFormat.JPEG, 92, out) }
                } else {
                    // Undecodable payload — ship raw bytes but keep the name.
                    context.contentResolver.openInputStream(uri)!!.use { raw ->
                        staged.outputStream().use { raw.copyTo(it) }
                    }
                }
            }
            val sent = AppGraph.api.sendDmPhoto(shortName, staged, caption = caption)
            acked = acked + sent
            scrollBottomAnimated()
        } catch (err: Exception) {
            android.widget.Toast.makeText(
                context, err.message ?: "Photo send failed", android.widget.Toast.LENGTH_SHORT
            ).show()
        }
    }

    fun sendTextMessage(outgoing: String) {
        if (isSavedMessages && loadSelfUsername(context).isNullOrBlank()) {
            android.widget.Toast.makeText(context, "Sign in required to sync Saved Messages", android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        val tempId = (if (isSavedMessages) "saved-" else "tmp-") + System.currentTimeMillis() + "-" + (0..9999).random()
        val temporary = SocialMessage(
            id = tempId,
            clientId = tempId,
            senderId = "me",
            body = outgoing,
            createdAt = java.time.Instant.now().toString(),
        )
        pending.add(temporary)
        if (isSavedMessages) {
            cloud.artemify.mobile.data.ChatCache.addOutbox(context, "core:saved-messages", temporary)
        }
        scope.launch { scrollBottomAnimated() }

        // Background asynchronous dispatch:
        scope.launch(Dispatchers.IO) {
            var delivered: SocialMessage? = null
            try {
                delivered = if (isSavedMessages) {
                    AppGraph.api.savePersonalNote(outgoing, tempId)
                } else {
                    RtClient.sendText(username, outgoing, tempId)?.let { rt ->
                        SocialMessage(
                            id = rt.id,
                            clientId = rt.clientId.ifEmpty { tempId },
                            senderId = "me",
                            body = rt.body,
                            createdAt = Instant.ofEpochMilli(rt.createdAtMs).toString(),
                        )
                    } ?: if (isRoom) {
                        AppGraph.api.sendRoomMessage(username, outgoing, tempId)
                    } else {
                        AppGraph.api.sendDm(shortName, outgoing, tempId)
                    }
                }
                withContext(Dispatchers.Main) {
                    val resolved = delivered?.let {
                        if (it.clientId.isNullOrEmpty()) it.copy(clientId = tempId) else it
                    }
                    if (resolved != null) {
                        // Atomic swap: purge optimistic item and insert/update acked simultaneously
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                        failedClientIds.removeAll { it == tempId }
                        if (isSavedMessages) {
                            val confirmedIds = listOfNotNull(tempId, resolved.id, resolved.clientId).toSet()
                            cloud.artemify.mobile.data.ChatCache.removeOutbox(context, "core:saved-messages", confirmedIds)
                        }
                        val already = acked.any { it.id == resolved.id || (resolved.clientId != null && it.clientId == resolved.clientId) }
                        if (!already) {
                            acked = acked + resolved
                        } else {
                            acked = acked.map { if (it.id == resolved.id) resolved else it }
                        }
                        val cacheKey = if (isSavedMessages) "core:saved-messages" else username
                        cloud.artemify.mobile.data.ChatCache.put(context, cacheKey, acked)
                        scrollBottomAnimated()
                    }
                }
            } catch (err: Exception) {
                withContext(Dispatchers.Main) {
                    if (err !is AuthException) {
                        if (!failedClientIds.contains(tempId)) failedClientIds.add(tempId)
                        if (isSavedMessages) {
                            cloud.artemify.mobile.data.ChatCache.addOutbox(context, "core:saved-messages", temporary)
                        }
                        if (isRoom) canPostRoom = false
                        val toastMsg = when {
                            isSavedMessages && err is UnsupportedOperationException ->
                                "Saved locally — sync endpoint unavailable"
                            isSavedMessages -> "Not synced — server sync failed"
                            else -> "Will retry when online"
                        }
                        android.widget.Toast.makeText(context, toastMsg, android.widget.Toast.LENGTH_SHORT).show()
                    } else if (isSavedMessages) {
                        if (!failedClientIds.contains(tempId)) failedClientIds.add(tempId)
                        cloud.artemify.mobile.data.ChatCache.addOutbox(context, "core:saved-messages", temporary)
                        android.widget.Toast.makeText(context, "Sign in required to sync Saved Messages", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }
            } finally {
                withContext(Dispatchers.Main) {
                    if (delivered != null) {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                    }
                }
            }
        }
    }

    fun stopVoiceRecording(send: Boolean) {
        if (!isRecordingVoice) return
        isRecordingVoice = false
        val rec = voiceRecorder
        voiceRecorder = null
        val file = activeVoiceFile
        activeVoiceFile = null
        val durationMs = (System.currentTimeMillis() - voiceStartMs).coerceAtLeast(500)

        runCatching {
            rec?.stop()
            rec?.release()
        }

        if (send && file != null && file.exists() && durationMs >= 800) {
            scope.launch(Dispatchers.IO) {
                val tempId = "tmp-" + System.currentTimeMillis()
                val sec = durationMs / 1000
                val body = ":audio:Voice Note|${sec}s"
                val temporary = SocialMessage(
                    id = tempId,
                    clientId = tempId,
                    senderId = "me",
                    body = body,
                    durationMs = durationMs.toInt(),
                    createdAt = java.time.Instant.now().toString(),
                    url = file.absolutePath,
                )
                withContext(Dispatchers.Main) {
                    pending.add(temporary)
                    scrollBottomAnimated()
                }
                val delivered = if (isRoom) {
                    AppGraph.api.sendRoomMedia(username, file, kind = "voice", durationMs = durationMs, caption = body, clientId = tempId)
                } else {
                    AppGraph.api.sendDmAudio(shortName, file, kind = "voice", durationMs = durationMs, caption = body, clientId = tempId)
                }
                withContext(Dispatchers.Main) {
                    val resolved = delivered?.let {
                        if (it.clientId.isNullOrEmpty()) it.copy(clientId = tempId) else it
                    }
                    if (resolved != null) {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                        val already = acked.any { it.id == resolved.id || (resolved.clientId != null && it.clientId == resolved.clientId) }
                        if (!already) acked = acked + resolved else acked = acked.map { if (it.id == resolved.id) resolved else it }
                        cloud.artemify.mobile.data.ChatCache.put(context, username, acked)
                        scrollBottomAnimated()
                    } else {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                    }
                }
            }
        } else {
            file?.delete()
        }
    }

    fun joinCinemaSession(messageBody: String = "") {
        val extractedUrl = Regex("""https?://[^\s"<>]+""").find(messageBody)?.value ?: ""
        val extractedTitle = messageBody
            .removePrefix("Cinema Mode Started:")
            .removePrefix("Cinema Mode:")
            .removePrefix("[Cinema]")
            .substringBefore(" • ")
            .substringBefore("\n")
            .trim(' ', '"', '«', '»')
            .ifBlank { "Watch Together" }

        scope.launch {
            val cs = runCatching { AppGraph.api.getCinema(spaceKind, spaceSlug) }.getOrNull()
            val selfUser = loadSelfUsername(context)
            if (cs != null && cs.active && cs.url.isNotBlank()) {
                val isLeaderUser = (selfUser != null && cs.startedBy.equals(selfUser, ignoreCase = true)) || cs.startedBy == "me"
                cinemaState = cs
                CinemaSessionManager.start(spaceKind, spaceSlug, cs, isLeaderUser, ref = username)
            } else if (CinemaSessionManager.state != null && CinemaSessionManager.state!!.active) {
                CinemaSessionManager.rejoin()
            } else if (extractedUrl.isNotBlank()) {
                val fallback = CinemaState(
                    active = true,
                    url = extractedUrl,
                    title = extractedTitle,
                    isPlaying = true,
                    positionSec = 0.0,
                    startedBy = "",
                )
                cinemaState = fallback
                CinemaSessionManager.start(spaceKind, spaceSlug, fallback, leader = false, ref = username)
            } else {
                CinemaSessionManager.stop()
                cinemaState = null
                android.widget.Toast.makeText(context, "Cinema session is no longer active", android.widget.Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun send() {
        val text = draft.trim()
        if (text.isEmpty()) return
        // Check identity before the caller-side draft/reply clearing below so
        // a rejected Saved Messages send keeps the composition intact.
        if (isSavedMessages && loadSelfUsername(context).isNullOrBlank()) {
            android.widget.Toast.makeText(context, "Sign in required to sync Saved Messages", android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        val editTarget = editing
        val replyTarget = replyTo

        if (editTarget != null) {
            editing = null
            draft = ""
            ChatDrafts.set(context, shortName, "")
            scope.launch {
                if (isRoom) {
                    android.widget.Toast.makeText(context, "Cannot edit room messages", android.widget.Toast.LENGTH_SHORT).show()
                } else {
                    try {
                        val updated = AppGraph.api.editDm(shortName, editTarget.id, text)
                        acked = acked.map { if (it.id == updated.id) updated else it }
                    } catch (err: Exception) {
                        android.widget.Toast.makeText(context, err.message ?: "Edit failed", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }
            }
            return
        }

        // Quote-encoded reply ("> by\n> excerpt"), single flat server message.
        val outgoing = if (replyTarget != null) {
            val by = if (replyTarget.senderId == "me") "You"
            else (replyTarget.senderUsername ?: displayName.ifEmpty { shortName })
            "> $by\n> ${replyExcerpt(replyTarget)}\n$text"
        } else {
            text
        }
        if (outgoing.length > 2000) {
            android.widget.Toast.makeText(context, "Message too long (2000 max)", android.widget.Toast.LENGTH_SHORT).show()
            return
        }

        // Enterprise Optimistic UI: Zero-delay instantaneous update on the UI thread!
        // Clear draft & reply immediately so user can type and spam the next message right away.
        unseenCount = 0
        unreadIds = emptyList()
        replyTo = null
        draft = ""
        ChatDrafts.set(context, shortName, "")
        lastSendMs = System.currentTimeMillis()
        lastSendBody = outgoing
        sendTextMessage(outgoing)
    }

    fun react(target: SocialMessage, emoji: String) {
        scope.launch {
            try {
                if (isRoom) {
                    val fresh = AppGraph.api.toggleRoomReaction(username, target.id, emoji)
                    acked = acked.map { if (it.id == target.id) it.copy(reactions = fresh) else it }
                } else {
                    AppGraph.api.toggleReaction(shortName, target.id, emoji)
                    acked = acked.map { if (it.id != target.id) it else {
                        val pills = it.reactions.toMutableList()
                        val index = pills.indexOfFirst { pill -> pill.emoji == emoji }
                        if (index >= 0) {
                            val old = pills[index]
                            val chosen = !old.chosen
                            val count = (old.count + if (chosen) 1 else -1).coerceAtLeast(0)
                            if (count == 0) pills.removeAt(index)
                            else pills[index] = old.copy(count = count, chosen = chosen)
                        } else {
                            pills.add(MessageReaction(emoji = emoji, count = 1, chosen = true))
                        }
                        it.copy(reactions = pills)
                    } }
                }
            } catch (err: Exception) {
                android.widget.Toast.makeText(context, err.message ?: "Reaction failed", android.widget.Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun pin(target: SocialMessage) {
        scope.launch {
            try {
                AppGraph.api.pinMessage(shortName, target.id)
                pinned = target.body
                pinDismissed = false
            } catch (err: Exception) {
                android.widget.Toast.makeText(context, err.message ?: "Pin failed", android.widget.Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun unpin() {
        pinDismissed = true
        scope.launch {
            try {
                AppGraph.api.unpinMessage(shortName)
                pinned = ""
            } catch (err: Exception) {
                pinDismissed = false
            }
        }
    }

    fun jumpToMessage(match: (SocialMessage) -> Boolean) {
        scope.launch {
            val display = buildDisplay(acked, pending, unreadIds, selfUser)
            val reversed = display.asReversed()
            val targetIndex = reversed.indexOfFirst { row -> row is ThreadRow.Msg && match(row.message) }
            if (targetIndex >= 0) {
                runCatching { listState.animateScrollToItem(targetIndex) }
                val hit = reversed[targetIndex] as? ThreadRow.Msg
                if (hit != null) {
                    highlightFlashJob?.cancel()
                    highlightFlashJob = launch {
                        highlightId = hit.message.id
                        delay(2800)
                        if (highlightId == hit.message.id) highlightId = null
                    }
                }
            }
        }
    }

    fun jumpToQuote(excerpt: String) {
        val cleanExcerpt = excerpt.trim()
        jumpToMessage { msg ->
            val rep = replyExcerpt(msg).trim()
            rep.equals(cleanExcerpt, ignoreCase = true) ||
            (cleanExcerpt.length >= 6 && msg.body.contains(cleanExcerpt.take(40))) ||
            (rep.length >= 6 && cleanExcerpt.contains(rep.take(40)))
        }
    }

    fun jumpToPinned() = jumpToMessage { pinnedPreview(it.body) == pinnedPreview(pinned) }

    // Special-composition send: encoded poll/check/date/article/gift bodies
    // ride the standard text ladder (RtClient socket first, REST fallback).
    fun sendEncodedBody(body: String) {
        if (isSavedMessages && loadSelfUsername(context).isNullOrBlank()) {
            android.widget.Toast.makeText(context, "Sign in required to sync Saved Messages", android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        unseenCount = 0
        unreadIds = emptyList()
        val tempId = (if (isSavedMessages) "saved-" else "tmp-") + System.currentTimeMillis() + "-" + (0..9999).random()
        val temporary = SocialMessage(
            id = tempId,
            clientId = tempId,
            senderId = "me",
            body = body,
            createdAt = java.time.Instant.now().toString(),
        )
        pending.add(temporary)
        if (isSavedMessages) {
            cloud.artemify.mobile.data.ChatCache.addOutbox(context, "core:saved-messages", temporary)
        }
        scope.launch { scrollBottomAnimated() }
        scope.launch(Dispatchers.IO) {
            var delivered: SocialMessage? = null
            try {
                delivered = if (isSavedMessages) {
                    AppGraph.api.savePersonalNote(body, tempId)
                } else {
                    RtClient.sendText(username, body, tempId)?.let { rt ->
                        SocialMessage(
                            id = rt.id,
                            clientId = rt.clientId.ifEmpty { tempId },
                            senderId = "me",
                            body = rt.body,
                            createdAt = Instant.ofEpochMilli(rt.createdAtMs).toString(),
                        )
                    } ?: if (isRoom) {
                        AppGraph.api.sendRoomMessage(username, body, tempId)
                    } else {
                        AppGraph.api.sendDm(shortName, body, tempId)
                    }
                }
                withContext(Dispatchers.Main) {
                    val resolved = delivered?.let {
                        if (it.clientId.isNullOrEmpty()) it.copy(clientId = tempId) else it
                    }
                    if (resolved != null) {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                        failedClientIds.removeAll { it == tempId }
                        if (isSavedMessages) {
                            val confirmedIds = listOfNotNull(tempId, resolved.id, resolved.clientId).toSet()
                            cloud.artemify.mobile.data.ChatCache.removeOutbox(context, "core:saved-messages", confirmedIds)
                        }
                        val already = acked.any { it.id == resolved.id || (resolved.clientId != null && it.clientId == resolved.clientId) }
                        if (!already) {
                            acked = acked + resolved
                        } else {
                            acked = acked.map { if (it.id == resolved.id) resolved else it }
                        }
                        val cacheKey = if (isSavedMessages) "core:saved-messages" else username
                        cloud.artemify.mobile.data.ChatCache.put(context, cacheKey, acked)
                        scrollBottomAnimated()
                    }
                }
            } catch (err: Exception) {
                withContext(Dispatchers.Main) {
                    if (err !is AuthException) {
                        if (!failedClientIds.contains(tempId)) failedClientIds.add(tempId)
                        if (isSavedMessages) {
                            cloud.artemify.mobile.data.ChatCache.addOutbox(context, "core:saved-messages", temporary)
                        }
                        if (isRoom) canPostRoom = false
                        val toastMsg = when {
                            isSavedMessages && err is UnsupportedOperationException ->
                                "Saved locally — sync endpoint unavailable"
                            isSavedMessages -> "Not synced — server sync failed"
                            else -> "Will retry when online"
                        }
                        android.widget.Toast.makeText(context, toastMsg, android.widget.Toast.LENGTH_SHORT).show()
                    } else if (isSavedMessages) {
                        if (!failedClientIds.contains(tempId)) failedClientIds.add(tempId)
                        cloud.artemify.mobile.data.ChatCache.addOutbox(context, "core:saved-messages", temporary)
                        android.widget.Toast.makeText(context, "Sign in required to sync Saved Messages", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }
            } finally {
                withContext(Dispatchers.Main) {
                    if (delivered != null) {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                    }
                }
            }
        }
    }

    // Document / music picker delivery: uploads along the audio endpoint,
    // caption carries the widget body (kind file → :file:, song → :audio:).
    fun deliverAttachment(uri: android.net.Uri, song: Boolean) {
        attachOpen = false
        emojiOpen = false
        scope.launch(Dispatchers.IO) {
            try {
                val resolver = context.contentResolver
                var displayName = "file"
                resolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cur ->
                    if (cur.moveToFirst()) {
                        val idx = cur.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                        if (idx >= 0 && !cur.isNull(idx)) displayName = cur.getString(idx)
                    }
                }
                if (displayName.isBlank()) displayName = if (song) "audio.m4a" else "file.txt"
                val ext = displayName.substringAfterLast('.', "").lowercase()
                val fileName = "att_${System.currentTimeMillis()}${if (ext.isNotEmpty()) ".$ext" else if (song) ".m4a" else ""}"
                val staged = File(context.cacheDir, fileName)

                context.contentResolver.openInputStream(uri)!!.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                }
                if (staged.length() == 0L) {
                    withContext(Dispatchers.Main) {
                        android.widget.Toast.makeText(context, "File could not be read", android.widget.Toast.LENGTH_SHORT).show()
                    }
                    return@launch
                }
                if (song && staged.length() > 30 * 1024 * 1024L) {
                    withContext(Dispatchers.Main) {
                        android.widget.Toast.makeText(context, "Songs must be under 30MB", android.widget.Toast.LENGTH_SHORT).show()
                    }
                    return@launch
                }
                if (!song && staged.length() > 8 * 1024 * 1024L) {
                    withContext(Dispatchers.Main) {
                        android.widget.Toast.makeText(context, "Files must be under 8MB", android.widget.Toast.LENGTH_SHORT).show()
                    }
                    return@launch
                }

                var durationMs = 0L
                var songTitle = displayName.substringBeforeLast(".")
                var songArtist = ""
                if (song) {
                    try {
                        val mmr = android.media.MediaMetadataRetriever()
                        mmr.setDataSource(context, uri)
                        val durStr = mmr.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)
                        durationMs = durStr?.toLongOrNull() ?: 0L
                        val t = mmr.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_TITLE)
                        if (!t.isNullOrBlank()) songTitle = t
                        val a = mmr.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_ARTIST)
                        if (!a.isNullOrBlank()) songArtist = a
                        mmr.release()
                    } catch (_: Exception) {}
                }

                val body = if (song) encodeAudioBody(songTitle, songArtist) else encodeFileBody(displayName)
                val tempId = "tmp-" + System.currentTimeMillis()
                val temporary = SocialMessage(
                    id = tempId,
                    clientId = tempId,
                    senderId = "me",
                    body = body,
                    durationMs = if (durationMs > 0) durationMs.toInt() else null,
                    createdAt = java.time.Instant.now().toString(),
                    url = staged.absolutePath,
                )
                withContext(Dispatchers.Main) {
                    pending.add(temporary)
                    scrollBottomAnimated()
                }
                val delivered = if (isRoom) {
                    AppGraph.api.sendRoomMedia(username, staged, kind = if (song) "audio" else "file", durationMs = durationMs, caption = body, clientId = tempId)
                } else {
                    AppGraph.api.sendDmAudio(shortName, staged, kind = if (song) "audio" else "file", durationMs = durationMs, caption = body, clientId = tempId)
                }
                withContext(Dispatchers.Main) {
                    val resolved = delivered?.let {
                        if (it.clientId.isNullOrEmpty()) it.copy(clientId = tempId) else it
                    }
                    if (resolved != null) {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                        val already = acked.any { it.id == resolved.id || (resolved.clientId != null && it.clientId == resolved.clientId) }
                        if (!already) {
                            acked = acked + resolved
                        } else {
                            acked = acked.map { if (it.id == resolved.id) resolved else it }
                        }
                    } else {
                        pending.removeAll { it.id == tempId || it.clientId == tempId }
                    }
                }
            } catch (err: Exception) {
                withContext(Dispatchers.Main) {
                    android.widget.Toast.makeText(context, err.message ?: "Send failed", android.widget.Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    val photoPicked = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        attachOpen = false
        val caption = draft.trim()
        draft = ""
        ChatDrafts.set(context, shortName, "")
        scope.launch { deliverPhoto(uri, caption) }
    }

    val docPicked = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        deliverAttachment(uri, song = false)
    }

    val musicPicked = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri == null) return@rememberLauncherForActivityResult
        deliverAttachment(uri, song = true)
    }

    val cameraLauncher = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.TakePicturePreview()
    ) { bitmap ->
        if (bitmap != null) {
            scope.launch(Dispatchers.IO) {
                try {
                    val file = java.io.File(context.cacheDir, "cam_" + System.currentTimeMillis() + ".jpg")
                    java.io.FileOutputStream(file).use { out ->
                        bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG, 92, out)
                    }
                    val uri = android.net.Uri.fromFile(file)
                    deliverPhoto(uri, "")
                } catch (e: Exception) {
                    withContext(Dispatchers.Main) {
                        android.widget.Toast.makeText(context, "Camera upload failed", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }
            }
        }
    }

    fun sendCurrentLocation() {
        showPopup(PopupState.Hidden)
        val locationManager = context.getSystemService(Context.LOCATION_SERVICE) as? android.location.LocationManager
        if (locationManager == null) {
            android.widget.Toast.makeText(context, "Location service unavailable", android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        var bestLocation: android.location.Location? = null
        val providers = locationManager.getProviders(true)
        for (provider in providers) {
            val l = try { locationManager.getLastKnownLocation(provider) } catch (_: SecurityException) { null }
            if (l != null && (bestLocation == null || l.accuracy < bestLocation.accuracy)) {
                bestLocation = l
            }
        }
        if (bestLocation != null) {
            val lat = String.format(java.util.Locale.US, "%.6f", bestLocation.latitude)
            val lon = String.format(java.util.Locale.US, "%.6f", bestLocation.longitude)
            val mapsUrl = "https://maps.google.com/?q=$lat,$lon"
            sendTextMessage("📍 Location: $mapsUrl")
        } else {
            try {
                val provider = if (locationManager.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)) {
                    android.location.LocationManager.GPS_PROVIDER
                } else {
                    android.location.LocationManager.NETWORK_PROVIDER
                }
                android.widget.Toast.makeText(context, "Acquiring GPS location…", android.widget.Toast.LENGTH_SHORT).show()
                locationManager.requestSingleUpdate(
                    provider,
                    object : android.location.LocationListener {
                        override fun onLocationChanged(loc: android.location.Location) {
                            val lat = String.format(java.util.Locale.US, "%.6f", loc.latitude)
                            val lon = String.format(java.util.Locale.US, "%.6f", loc.longitude)
                            val mapsUrl = "https://maps.google.com/?q=$lat,$lon"
                            sendTextMessage("📍 Location: $mapsUrl")
                        }
                        override fun onStatusChanged(p: String?, s: Int, e: android.os.Bundle?) {}
                        override fun onProviderEnabled(p: String) {}
                        override fun onProviderDisabled(p: String) {}
                    },
                    android.os.Looper.getMainLooper()
                )
            } catch (e: Exception) {
                android.widget.Toast.makeText(context, "Could not determine location. Please enable GPS.", android.widget.Toast.LENGTH_SHORT).show()
            }
        }
    }

    val requestLocationPermission = androidx.activity.compose.rememberLauncherForActivityResult(
        contract = androidx.activity.result.contract.ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        val granted = perms[android.Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            perms[android.Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            sendCurrentLocation()
        } else {
            android.widget.Toast.makeText(context, "Location permission required", android.widget.Toast.LENGTH_SHORT).show()
        }
    }

    fun pickLocation() {
        val hasFine = androidx.core.content.ContextCompat.checkSelfPermission(
            context,
            android.Manifest.permission.ACCESS_FINE_LOCATION
        ) == android.content.pm.PackageManager.PERMISSION_GRANTED
        val hasCoarse = androidx.core.content.ContextCompat.checkSelfPermission(
            context,
            android.Manifest.permission.ACCESS_COARSE_LOCATION
        ) == android.content.pm.PackageManager.PERMISSION_GRANTED

        if (hasFine || hasCoarse) {
            sendCurrentLocation()
        } else {
            requestLocationPermission.launch(
                arrayOf(
                    android.Manifest.permission.ACCESS_FINE_LOCATION,
                    android.Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        }
    }

    // Realtime: keep the rt.v1 socket wanted while the chat is open.
    LaunchedEffect(username) {
        // Channels default to read-only until the server confirms owner/admin role.
        // This avoids a composer flash before the first page loads.
        canPostRoom = !username.startsWith("c:")
        roomSenderNames = emptyMap()
        RtClient.init(context)
        RtClient.want("chat-open", true)
        // Discord-style rail context: the parent group's rooms (text+voice).
        if (isRoom) {
            runCatching { AppGraph.api.groupRooms(spaceSlug) }.onSuccess { list ->
                groupRooms = list.orEmpty()
            }
        }
    }

    // Thread fetch shared by the poll loop and realtime wake-ups.
    suspend fun refreshOnce() {
        if (isSavedMessages) {
            val cached: List<SocialMessage> = cloud.artemify.mobile.data.ChatCache.get(context, "core:saved-messages")
            val serverSaved: List<SocialMessage> = runCatching { AppGraph.api.savedMessages() }.getOrNull().orEmpty().map { item ->
                SocialMessage(
                    id = item.id,
                    clientId = item.id,
                    senderId = "me",
                    body = item.body,
                    url = item.url.takeIf { it.isNotBlank() },
                    thumbUrl = item.thumbUrl.takeIf { it.isNotBlank() },
                    durationMs = item.durationMs.toInt(),
                    senderUsername = item.senderUsername.takeIf { it.isNotBlank() },
                    createdAt = item.createdAt.ifBlank { item.savedAt.ifBlank { java.time.Instant.now().toString() } },
                )
            }
            val serverIds = serverSaved.map { it.id }.toSet()
            if (serverIds.isNotEmpty()) {
                pending.removeAll { p -> serverIds.contains(p.id) || serverIds.contains(p.clientId) }
                failedClientIds.removeAll { id -> serverIds.contains(id) }
                cloud.artemify.mobile.data.ChatCache.removeOutbox(context, "core:saved-messages", serverIds)
            }
            val merged: List<SocialMessage> = (cached + serverSaved).distinctBy { it.id }.sortedBy { it.createdAt }
            acked = merged
            cloud.artemify.mobile.data.ChatCache.put(context, "core:saved-messages", merged)
            if (loading) loading = false
            return
        }
        // Bottom magnet: follow new messages while the pane hugs the bottom;
        // stay put when the user scrolled up to read history.
        val wasAtBottom = listState.firstVisibleItemIndex == 0 && listState.firstVisibleItemScrollOffset <= 4
        runCatching { if (isRoom) AppGraph.api.roomThread(username) else AppGraph.api.thread(shortName) }
            .onSuccess { page ->
                    if (page == null) {
                        // Graceful swamp: 401/403 (not a member / not subscribed)
                        // or 404 surface as the join banner, not a dead spinner.
                        if (isRoom) notJoined = true
                        if (loading) loading = false
                        return
                    }
                    if (isRoom) {
                        (page as? RoomThreadPage)?.let { room ->
                            // Merge (not replace): the 4s poll must never wipe the
                            // older pages the user already scrolled into.
                            val currentMe = loadSelfUsername(context)
                            val fresh = room.messages.map { msg ->
                                if (currentMe != null && !msg.senderUsername.isNullOrBlank()) {
                                    val isMine = msg.senderUsername.equals(currentMe, ignoreCase = true)
                                    msg.copy(senderId = if (isMine) "me" else "them")
                                } else msg
                            }
                            notJoined = false
                            val cut = fresh.minByOrNull { it.createdAt }?.createdAt
                            val freshKeys = fresh.map { it.id to (it.url ?: "") }
                            val freshClientIds = fresh.mapNotNull { it.clientId?.takeIf { c -> c.isNotEmpty() } }.toSet()
                            val freshIds = fresh.map { it.id }.toSet()
                            if (freshClientIds.isNotEmpty() || freshIds.isNotEmpty()) {
                                pending.removeAll { p -> freshClientIds.contains(p.id) || freshClientIds.contains(p.clientId) || freshIds.contains(p.id) }
                            }
                            acked = (if (cut == null) emptyList() else acked.filter { m ->
                                m.createdAt < cut &&
                                    freshKeys.none { fk -> fk.first == m.id && fk.second == (m.url ?: "") }
                            }) + fresh
                            cloud.artemify.mobile.data.ChatCache.put(context, username, acked)
                            hasMore = room.hasMore
                            roomName = room.name
                            roomRole = room.role
                            // Server posture: admins post in channels, everyone posts in groups.
                            // We always apply the rule for channels (role empty = subscriber = read-only).
                            if (username.startsWith("c:")) {
                                canPostRoom = room.role in setOf("owner", "admin")
                            }
                            // Show which profile sent each room bubble (cached display names).
                            val missing = room.messages.mapNotNull { it.senderUsername }
                                .filter { it.isNotEmpty() && it != shortName && roomSenderNames[it] == null }
                                .distinct()
                            if (missing.isNotEmpty()) {
                                val results = missing.map { uname ->
                                    scope.async {
                                        runCatching { AppGraph.api.profile(uname) }.getOrNull()
                                            ?.let { pr -> Triple(uname, pr.displayName.ifBlank { uname }, pr.avatarUrl.orEmpty()) }
                                    }
                                }
                                val res = results.awaitAll().filterNotNull()
                                val freshNames = res.associate { it.first to it.second }
                                val freshAvatars = res.associate { it.first to it.third }
                                roomSenderNames = roomSenderNames + freshNames
                                roomSenderAvatars = roomSenderAvatars + freshAvatars
                            }
                        }
                    } else {
                        (page as? ThreadPage)?.let { dm ->
                            // Same merge rule for DM threads — keep loaded history.
                            val fresh = dm.messages
                            val cut = fresh.minByOrNull { it.createdAt }?.createdAt
                            val freshKeys = fresh.map { it.id to (it.url ?: "") }
                            val freshClientIds = fresh.mapNotNull { it.clientId?.takeIf { c -> c.isNotEmpty() } }.toSet()
                            val freshIds = fresh.map { it.id }.toSet()
                            if (freshClientIds.isNotEmpty() || freshIds.isNotEmpty()) {
                                pending.removeAll { p -> freshClientIds.contains(p.id) || freshClientIds.contains(p.clientId) || freshIds.contains(p.id) }
                            }
                            acked = (if (cut == null) emptyList() else acked.filter { m ->
                                m.createdAt < cut &&
                                    freshKeys.none { fk -> fk.first == m.id && fk.second == (m.url ?: "") }
                            }) + fresh
                            cloud.artemify.mobile.data.ChatCache.put(context, username, acked)
                            hasMore = dm.hasMore
                            typing = dm.typing
                            pinned = dm.pinned.orEmpty()
                            unreadIds = dm.unreadIds
                        }
                    }
                    if (loading) loading = false
                }
        if (!isRoom) {
            runCatching { AppGraph.api.mutedUsernames() }.onSuccess { list ->
                muted = list?.contains(shortName) == true
            }
            runCatching { AppGraph.api.blockedUsernames() }.onSuccess { list ->
                blocked = list?.contains(shortName) == true
            }
            // Last-seen header: policy-resolved on the server side.
            runCatching { AppGraph.api.profile(shortName) }.onSuccess { p ->
                peerProfile = p
            }
        }
        if (wasAtBottom) {
            runCatching { listState.scrollToItem(0) }
            unseenCount = 0
        }
    }

    // Initial load + visibility poll loop (refreshes mute/block flags too).
    LaunchedEffect(username) {
        pinned = ""
        pinDismissed = false
        while (true) {
            runCatching { refreshOnce() }
            delay(POLL_MS)
        }
    }

    // Realtime push: rt frames for this thread refresh the pane instantly.
    LaunchedEffect(username) {
        RtClient.frames.collect { frame ->
            val matches = when (frame) {
                is RtFrame.Msg -> if (isRoom) frame.msg.room == username || frame.msg.room.endsWith(":" + username)
                else frame.msg.room.isEmpty() && frame.msg.from == shortName
                is RtFrame.Reactions -> if (isRoom) frame.room == username || frame.room.endsWith(":" + username)
                    else frame.room.isEmpty() && frame.from == shortName
                is RtFrame.Typing -> if (isRoom) frame.room == username
                    else frame.room.isEmpty() && frame.from == shortName
                is RtFrame.Voice -> frame.room.isNotBlank()
                else -> false
            }
            when {
                matches && frame is RtFrame.Typing -> {
                    lastTypingAt = System.currentTimeMillis()
                    typing = true
                    scope.launch {
                        delay(4000)
                        if (System.currentTimeMillis() - lastTypingAt >= 3900) typing = false
                    }
                }
                matches && frame is RtFrame.Voice -> {
                    voiceRooms = voiceRooms + (frame.room to frame.members)
                }
                matches -> {
                    if (frame is RtFrame.Msg) {
                        if (frame.msg.body.startsWith("[CinemaSync:")) {
                            val parts = frame.msg.body.removePrefix("[CinemaSync:").removeSuffix("]").split(":")
                            if (parts.isNotEmpty()) {
                                if (parts[0] == "stop") {
                                    cinemaState = null
                                } else {
                                    scope.launch {
                                        val cs = runCatching { AppGraph.api.getCinema(spaceKind, spaceSlug) }.getOrNull()
                                        if (cs != null) cinemaState = cs
                                    }
                                }
                            }
                            return@collect
                        }
                        if (frame.msg.clientId.isNotBlank()) {
                            pending.removeAll { it.id == frame.msg.clientId || it.clientId == frame.msg.clientId }
                        }
                        val isMine = frame.msg.from == InboxCache.meName ||
                            frame.msg.from == "me" ||
                            (frame.msg.from.isNotBlank() && frame.msg.from.equals(InboxCache.meName, ignoreCase = true)) ||
                            pending.any { it.id == frame.msg.clientId || it.id == frame.msg.id }
                        if (!isMine) {
                            val incoming = SocialMessage(
                                id = frame.msg.id,
                                clientId = frame.msg.clientId.ifEmpty { null },
                                senderId = "them",
                                senderUsername = frame.msg.from,
                                body = frame.msg.body,
                                url = frame.msg.url.ifEmpty { null },
                                thumbUrl = frame.msg.thumbUrl.ifEmpty { null },
                                spoiler = frame.msg.spoiler,
                                edited = frame.msg.edited,
                                durationMs = frame.msg.durationMs.toInt(),
                                createdAt = if (frame.msg.createdAtMs > 0) java.time.Instant.ofEpochMilli(frame.msg.createdAtMs).toString() else java.time.Instant.now().toString(),
                            )
                            if (acked.none { it.id == incoming.id }) {
                                acked = acked + incoming
                                cloud.artemify.mobile.data.ChatCache.put(context, username, acked)
                                scope.launch { scrollBottomAnimated() }
                            }
                        }
                        val isVisible = isBottomVisible ||
                            listState.firstVisibleItemIndex <= 1 ||
                            listState.layoutInfo.visibleItemsInfo.any { it.index <= 1 }
                        if (!isMine && !isVisible) {
                            unseenCount += 1
                        } else {
                            unseenCount = 0
                            unreadIds = emptyList()
                        }
                    }
                    rtTick += 1
                }
            }
        }
    }
    LaunchedEffect(rtTick) {
        if (rtTick > 0) runCatching { refreshOnce() }
    }

    // window.__rt debug: long-press the status line (web inspection parity).
    if (rtDebug) {
        AlertDialog(
            onDismissRequest = { rtDebug = false },
            confirmButton = { TextButton(onClick = { rtDebug = false }) { Text("Close") } },
            dismissButton = {},
            title = { Text("__rt") },
            text = {
                Text(
                    "live: " + rtc.live + "\nnote: " + rtc.note + "\nat: " + rtc.at +
                        "\nreconnects: " + rtc.reconnects + "\nlastClose: " + rtc.lastClose +
                        "\nanim manifest: " + (when (animCount) {
                            -1 -> "loading"
                            -2 -> "FAILED"
                            else -> animCount.toString() + " entries"
                        }),
                )
            },
        )
    }

    // Typing beacon: throttled to ~2s while the composer holds text. DMs use
    // the REST heartbeat; room chats beacon through the rt.v1 socket itself.
    var lastTypingMs by remember(username) { mutableStateOf(0L) }
    LaunchedEffect(draft, username) {
        if (draft.isBlank()) return@LaunchedEffect
        val mark = System.currentTimeMillis()
        if (mark - lastTypingMs < TYPING_MS - 100) return@LaunchedEffect
        lastTypingMs = mark
        if (isRoom) {
            RtClient.sendTypingRoom(username)
        } else {
            runCatching { AppGraph.api.sendTyping(shortName) }
        }
    }

    LaunchedEffect(username, draft) {
        ChatDrafts.set(context, shortName, draft)
    }

    fun loadOlder() {
        if (!hasMore || loadingMore) return
        val oldest = acked.firstOrNull() ?: return
        loadingMore = true
        scope.launch {
            runCatching {
                if (isRoom) AppGraph.api.roomThread(username, before = oldest.createdAt)
                else AppGraph.api.thread(shortName, before = oldest.createdAt)
            }.onSuccess { older ->
                var more = false
                if (isRoom) {
                    (older as? RoomThreadPage)?.let { room ->
                        acked = room.messages + acked
                        more = room.hasMore
                    }
                } else {
                    (older as? ThreadPage)?.let { dm ->
                        acked = dm.messages + acked
                        more = dm.hasMore
                    }
                }
                hasMore = more
                cloud.artemify.mobile.data.ChatCache.put(context, username, acked)
                loadingMore = false
            }.onFailure { loadingMore = false }
        }
    }

    // Auto-load history when the viewport reaches the top band. Position-based,
    // so the prepends themselves never trigger a runaway chained loop.
    LaunchedEffect(hasMore, loadingMore) {
        snapshotFlow {
            listState.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
        }.collect { lastIndex ->
            val total = listState.layoutInfo.totalItemsCount
            if (hasMore && !loadingMore && total > 0 && lastIndex >= total - 6) loadOlder()
        }
    }

    // Wallpaper keys off the TARGET palette: the crossfade re-composes every
    // frame, and re-rasterising the tiled sheet each frame caused the
    // light/dark switch hitch.
    val doodleDark = LocalArtaTargetDark.current
    val doodleTheme = remember(doodleDark) { chatTheme(doodleDark) }
    val doodleTile = rememberDoodleTile(doodleDark)
    val chatPrefs = remember { context.getSharedPreferences("arta_prefs", Context.MODE_PRIVATE) }
    val doodleEnabled = remember(chatPrefs) { chatPrefs.getBoolean("pref_doodle_enabled", true) }
    val doodleMode = remember(chatPrefs) { chatPrefs.getString("pref_doodle_color_mode", "accent") ?: "accent" }
    val doodleTint = if (doodleMode == "monochrome") null else arta.accent

    Box(
        Modifier
            .fillMaxSize()
            .onSizeChanged { rootHpx = it.height.toFloat() }
            .clickable(
                indication = null,
                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
            ) { },
    ) {
        // Doodle wallpaper renders ONCE into a cached layer; scrolling and
        // typing never re-execute it, keeping the GPU layer frozen.
        Spacer(
            Modifier
                .matchParentSize()
                .drawWithCache {
                    onDrawBehind {
                        drawDoodleTile(
                            base = doodleTheme.wall,
                            tile = doodleTile,
                            tint = doodleTint,
                            enabled = doodleEnabled,
                        )
                    }
                },
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .imePadding(),
        ) {
            // ── Floating header: frosted wallpaper pill behind it ────────
            val voiceKey = if (username.startsWith("r:")) username else "$username-voice"
            val hasVoiceActive = voiceRooms[voiceKey]?.isNotEmpty() == true || voiceRooms[username]?.isNotEmpty() == true
            ChatFloatingHeader(
                theme = theme,
                arta = arta,
                doodleTheme = doodleTheme,
                doodleTile = doodleTile,
                doodleTint = doodleTint,
                doodleEnabled = doodleEnabled,
                isRoom = isRoom,
                avatarUrl = avatarUrl,
                effectiveHeader = effectiveHeader,
                username = username,
                typing = typing,
                peerProfile = peerProfile,
                hasVoiceActive = hasVoiceActive,
                inChatSearchOpen = inChatSearchOpen,
                onBack = onBack,
                onOpenProfile = onOpenProfile,
                onOpenSpaceSettings = { spaceSettingsOpen = true },
                onVoiceStageClick = { activeVoiceStage = true },
                onToggleSearch = { inChatSearchOpen = !inChatSearchOpen },
                onHeaderMenuClick = { headerMenu = true },
            )

            if (inChatSearchOpen) {
                ChatInChatSearchBar(
                    query = inChatSearchQuery,
                    onQueryChange = { inChatSearchQuery = it },
                    onClose = {
                        inChatSearchOpen = false
                        inChatSearchQuery = ""
                    },
                    theme = theme,
                    arta = arta,
                )
            }

            // ── Selection top bar ──────────────────────────────────────
            if (selecting) {
                ChatSelectionTopBar(
                    selectedCount = selectedIds.size,
                    onCancel = {
                        selecting = false
                        selectedIds.clear()
                    },
                    theme = theme,
                    arta = arta,
                )
            }

            // ── Pinned card ──────────────────────────────────────────────
            if (pinned.isNotEmpty() && !pinDismissed && !selecting) {
                ChatPinnedBar(
                    pinned = pinned,
                    theme = theme,
                    arta = arta,
                    onClick = { jumpToPinned() },
                    onUnpin = { unpin() },
                )
            }

            if (loading) {
                Box(Modifier.weight(1f).fillMaxWidth()) {
                    ChatSkeleton()
                }
            } else if (notJoined) {
                // Blocked from reading: show nothing here — the join CTA below takes weight(1f).
            } else {
                val isCinemaActive = CinemaSessionManager.state?.active == true || cinemaState?.active == true
                if (isCinemaActive && (CinemaSessionManager.isDismissed || CinemaSessionManager.state == null)) {
                    CinemaRejoinPill(
                        title = CinemaSessionManager.state?.title ?: cinemaState?.title ?: "",
                        accent = arta.accent,
                        onRejoin = {
                            joinCinemaSession()
                        },
                    )
                }

                // Memoized: thousands of messages must not be re-sorted per frame.
                val display = remember(acked, pending, unreadIds, selfUser) {
                    buildDisplay(acked, pending, unreadIds, selfUser)
                }
                val filteredDisplay = remember(display, inChatSearchQuery) {
                    if (inChatSearchQuery.isBlank()) display
                    else {
                        display.filter { row ->
                            when (row) {
                                is ThreadRow.Msg -> row.message.body.contains(inChatSearchQuery, ignoreCase = true)
                                else -> false
                            }
                        }
                    }
                }
                ChatMessageFeed(
                    listState = listState,
                    filteredDisplay = filteredDisplay,
                    inChatSearchQuery = inChatSearchQuery,
                    initialLoadDone = initialLoadDone,
                    seenMessageIds = seenMessageIds,
                    highlightId = highlightId,
                    isRoom = isRoom,
                    roomSenderNames = roomSenderNames,
                    roomSenderAvatars = roomSenderAvatars,
                    failedClientIds = failedClientIds,
                    revealedSpoilers = revealedSpoilers,
                    selecting = selecting,
                    selectedIds = selectedIds,
                    hasMore = hasMore,
                    loadingMore = loadingMore,
                    unseenCount = unseenCount,
                    theme = theme,
                    arta = arta,
                    stickerFiles = stickerFiles,
                    animFiles = animFiles,
                    onAuthorClick = { author ->
                        if (author.isNotBlank()) onOpenUserProfile(author) else onOpenProfile()
                    },
                    onRevealSpoiler = { revealedSpoilers.add(it) },
                    onLongPress = { msg, y ->
                        menuFor = msg
                        menuAnchorY = y
                    },
                    onSelectMessage = { id ->
                        if (selectedIds.contains(id)) selectedIds.remove(id) else selectedIds.add(id)
                    },
                    onReplyGesture = { target ->
                        replyTo = target
                        popupState = PopupState.Keyboard
                        emojiOpen = false
                        stickerOpen = false
                        scope.launch {
                            delay(40)
                            runCatching {
                                inputFocusRequester.requestFocus()
                                keyboard?.show()
                            }
                        }
                    },
                    onQuoteJump = { excerpt -> jumpToQuote(excerpt) },
                    onOpenMedia = { clickedUrl ->
                        val allMediaUrls = (acked + pending)
                            .mapNotNull { it.url?.ifBlank { null } ?: it.thumbUrl?.ifBlank { null } }
                            .distinct()
                        val idx = allMediaUrls.indexOf(clickedUrl).coerceAtLeast(0)
                        if (allMediaUrls.isNotEmpty()) {
                            openMediaViewer(allMediaUrls, idx)
                        } else {
                            openMediaViewer(listOf(clickedUrl), 0)
                        }
                    },
                    onJoinCinema = { body -> joinCinemaSession(body) },
                    onLoadOlder = { loadOlder() },
                    onScrollToLatest = {
                        scope.launch {
                            runCatching { listState.animateScrollToItem(0) }
                            unseenCount = 0
                        }
                    },
                    modifier = Modifier.weight(1f).fillMaxSize(),
                )
            }

            val pillRadius = when {
                emojiOpen || stickerOpen -> 18.dp  // Compact padding when panel is open
                replyTo != null || editing != null -> 18.dp  // Compact padding when replying or editing
                else -> 26.dp  // Default padding when only input is visible
            }
            if (notJoined) {
                ChatNotJoinedCard(
                    avatarUrl = avatarUrl,
                    title = roomName.ifEmpty { effectiveHeader },
                    isChannel = username.startsWith("c:"),
                    theme = theme,
                    arta = arta,
                    onJoin = {
                        scope.launch {
                            val joined = if (username.startsWith("c:")) {
                                runCatching { AppGraph.api.joinChannel(shortName) }.getOrDefault(false)
                            } else {
                                runCatching { AppGraph.api.joinGroup(spaceSlug) }.getOrDefault(false)
                            }
                            if (joined) {
                                notJoined = false
                                runCatching { refreshOnce() }
                            }
                        }
                    },
                    modifier = Modifier.weight(1f),
                )
            } else if (!canPostRoom) {
                ChatReadOnlyChannelBar(
                    theme = theme,
                    arta = arta,
                    doodleTheme = doodleTheme,
                    doodleTile = doodleTile,
                    doodleTint = doodleTint,
                    doodleEnabled = doodleEnabled,
                )
            } else Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .onGloballyPositioned { 
                        composerTopY = it.positionInRoot().y
                        composerHeight = it.size.height.toFloat()
                    }
                    .navigationBarsPadding()
                    .padding(horizontal = 10.dp, vertical = 8.dp),
            ) {
                ChatComposerBar(
                    replyTo = replyTo,
                    onCancelReply = { replyTo = null },
                    editing = editing,
                    onCancelEdit = {
                        editing = null
                        draft = ""
                    },
                    draft = draft,
                    onDraftChange = { draft = it },
                    onSend = { send() },
                    onAttachToggle = {
                        if (popupState == PopupState.AttachPanel) {
                            showPopup(PopupState.Keyboard)
                        } else {
                            showPopup(PopupState.AttachPanel)
                        }
                    },
                    isAttachOpen = popupState == PopupState.AttachPanel,
                    onEmojiToggle = {
                        if (popupState == PopupState.EmojiPanel) {
                            showPopup(PopupState.Keyboard)
                        } else {
                            showPopup(PopupState.EmojiPanel)
                        }
                    },
                    isEmojiOrStickerOpen = (emojiOpen || stickerOpen) && popupState == PopupState.EmojiPanel,
                    inputFocusRequester = inputFocusRequester,
                    onFocusGained = {
                        if (popupState != PopupState.Keyboard) {
                            popupState = PopupState.Keyboard
                            emojiOpen = false
                            stickerOpen = false
                        }
                    },
                    onInputClicked = {
                        if (popupState != PopupState.Keyboard) {
                            showPopup(PopupState.Keyboard)
                        }
                    },
                    displayName = displayName,
                    shortName = shortName,
                    pillRadius = pillRadius,
                    theme = theme,
                    arta = arta,
                    onImagePasted = { uri ->
                        scope.launch { deliverPhoto(uri, "") }
                    },
                    isRecordingVoice = isRecordingVoice,
                    voiceDurationSec = voiceDurationSec,
                    onStartVoiceRecord = { startVoiceRecording() },
                    onStopVoiceRecord = { send -> stopVoiceRecording(send) },
                    emojiPanelContent = {
                        if (popupState == PopupState.AttachPanel) {
                            ChatAttachPanel(
                                keyboardHeight = keyboardHeight,
                                theme = theme,
                                arta = arta,
                                onPickPhoto = {
                                    showPopup(PopupState.Hidden)
                                    photoPicked.launch("image/*")
                                },
                                onPickCamera = {
                                    showPopup(PopupState.Hidden)
                                    cameraLauncher.launch(null)
                                },
                                onPickDoc = {
                                    showPopup(PopupState.Hidden)
                                    docPicked.launch("*/*")
                                },
                                onPickMusic = {
                                    showPopup(PopupState.Hidden)
                                    musicPicked.launch("audio/*")
                                },
                                onSelectFormKind = { kind ->
                                    showPopup(PopupState.Hidden)
                                    formKind = kind
                                },
                                onPickLocation = {
                                    pickLocation()
                                },
                            )
                        } else {
                            ChatEmojiPanel(
                                emojiOpen = emojiOpen,
                                onEmojiOpenChange = { emojiOpen = it },
                                stickerOpen = stickerOpen,
                                onStickerOpenChange = { stickerOpen = it },
                                keyboardHeight = keyboardHeight,
                                theme = theme,
                                arta = arta,
                                onSelectEmoji = { draft += it },
                                onBackspaceEmoji = { if (draft.isNotEmpty()) draft = draft.dropLast(1) },
                                stickerFiles = stickerFiles,
                                onSelectSticker = { key: String -> sendEncodedBody(":gift:" + key + ":") },
                                onSelectGif = { gifUrl: String -> sendEncodedBody(":gift:" + gifUrl + ":") },
                            )
                        }
                    },
                )
            }
        }

        ChatMessageAndMenuModals(
            attachOpen = false,
            composerTopY = composerTopY,
            onDismissAttach = { attachOpen = false },
            onPickPhoto = { photoPicked.launch("image/*") },
            onPickDoc = { docPicked.launch("*/*") },
            onPickMusic = { musicPicked.launch("audio/*") },
            onSelectFormKind = { kind ->
                attachOpen = false
                formKind = kind
            },
            formKind = formKind,
            onDismissForm = { formKind = null },
            onSubmitForm = { body ->
                if (isSavedMessages && loadSelfUsername(context).isNullOrBlank()) {
                    android.widget.Toast.makeText(context, "Sign in required to sync Saved Messages", android.widget.Toast.LENGTH_SHORT).show()
                } else {
                    formKind = null
                    sendEncodedBody(body)
                }
            },
            menuFor = menuFor,
            menuAnchorY = menuAnchorY,
            rootHeight = rootHpx,
            onDismissMenu = { menuFor = null },
            onReact = { target, emoji -> react(target, emoji) },
            onReply = { target -> replyTo = target },
            onEdit = { target ->
                editing = target
                draft = target.body
            },
            onDeleteRequest = { target -> confirmDelete = target },
            onForward = { target -> forwardTargetMessage = target },
            onSelecting = { selecting = true },
            onTogglePin = { target ->
                if (pinnedPreview(pinned) == pinnedPreview(target.body) && pinned.isNotEmpty()) unpin() else pin(target)
            },
            onToggleSave = { target ->
                scope.launch {
                    runCatching { AppGraph.api.toggleSaveMessage(target.id, if (isRoom) username else null) }.onSuccess { saved ->
                        android.widget.Toast.makeText(
                            context,
                            if (saved) "Saved" else "Unsaved",
                            android.widget.Toast.LENGTH_SHORT,
                        ).show()
                    }
                }
            },
            headerMenu = headerMenu,
            onDismissHeaderMenu = { headerMenu = false },
            onOpenRtDebug = { rtDebug = true },
            onOpenCinema = { showStartCinemaDialog = true },
            onOpenSpaceSettings = { spaceSettingsOpen = true },
            onOpenProfile = onOpenProfile,
            onToggleMute = {
                scope.launch {
                    runCatching { AppGraph.api.setThreadMuted(shortName, !muted) }
                    muted = !muted
                }
            },
            onToggleBlock = {
                scope.launch {
                    runCatching { AppGraph.api.setThreadBlocked(shortName, !blocked) }
                    blocked = !blocked
                }
            },
            onClearHistoryRequest = { confirmClear = true },
            confirmClear = confirmClear,
            onDismissClear = { confirmClear = false },
            onConfirmClear = {
                confirmClear = false
                scope.launch {
                    runCatching { AppGraph.api.clearThreadHistory(shortName) }
                    acked = emptyList()
                    pending.clear()
                    failedClientIds.clear()
                    if (isSavedMessages) {
                        cloud.artemify.mobile.data.ChatCache.clearOutbox(context, "core:saved-messages")
                    }
                    pinned = ""
                }
            },
            confirmDelete = confirmDelete,
            onDismissDelete = { confirmDelete = null },
            onConfirmDelete = { target ->
                confirmDelete = null
                scope.launch {
                    try {
                        if (isRoom) AppGraph.api.deleteRoomMessage(username, target.id)
                        else AppGraph.api.deleteDm(shortName, target.id)
                        acked = acked.filter { it.id != target.id }
                    } catch (err: Exception) {
                        android.widget.Toast.makeText(context, err.message ?: "Delete failed", android.widget.Toast.LENGTH_SHORT).show()
                    }
                }
            },
            isRoom = isRoom,
            roomRole = roomRole,
            pinned = pinned,
            rtcLive = rtc.live,
            typing = typing,
            muted = muted,
            blocked = blocked,
            theme = theme,
            accent = arta.accent,
            context = context,
        )
    }

    ChatOverlaysSheets(
        forwardTargetMessage = forwardTargetMessage,
        onDismissForward = { forwardTargetMessage = null },
        roomSenderNames = roomSenderNames,
        effectiveHeader = effectiveHeader,
        isRoom = isRoom,
        username = username,
        spaceSettingsOpen = spaceSettingsOpen,
        onCloseSpaceSettings = { spaceSettingsOpen = false },
        spaceKind = spaceKind,
        spaceSlug = spaceSlug,
        roomRole = roomRole,
        activeVoiceStage = activeVoiceStage,
        onDismissVoiceStage = { activeVoiceStage = false },
        roomName = roomName,
        parentRoomSlug = parentRoomSlug,
        voiceRooms = voiceRooms,
        showStartCinemaDialog = showStartCinemaDialog,
        onDismissCinemaDialog = { showStartCinemaDialog = false },
        cinemaState = cinemaState,
        cinemaUrlInput = cinemaUrlInput,
        onCinemaUrlChange = { cinemaUrlInput = it },
        cinemaTitleInput = cinemaTitleInput,
        onCinemaTitleChange = { cinemaTitleInput = it },
        onStopCinema = {
            showStartCinemaDialog = false
            scope.launch {
                runCatching { AppGraph.api.stopCinema(spaceKind, spaceSlug) }
                cinemaState = null
                CinemaSessionManager.stop()
            }
        },
        onStartCinema = { url, title ->
            showStartCinemaDialog = false
            scope.launch {
                val fallback = cloud.artemify.mobile.data.CinemaState(
                    active = true,
                    url = url,
                    title = title.ifBlank { "Watch Together" },
                    isPlaying = true,
                    positionSec = 0.0,
                    updatedAt = System.currentTimeMillis(),
                    startedBy = "me",
                )
                val cs = runCatching { AppGraph.api.startCinema(spaceKind, spaceSlug, url, title) }.getOrNull()
                val activeState = cs ?: fallback
                cinemaState = activeState
                CinemaSessionManager.start(spaceKind, spaceSlug, activeState, leader = true, ref = username)
                val announceTitle = title.ifBlank { "Watch Together" }
                sendTextMessage("Cinema Mode Started: \"$announceTitle\" • $url")
            }
        },
        theme = theme,
        arta = arta,
    )
}
