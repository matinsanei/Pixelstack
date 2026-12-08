package cloud.artemify.mobile.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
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
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.ChatCache
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import cloud.artemify.mobile.data.SocialMessage
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.Instant

/** Merge + dedupe: new messages win, ordering by createdAt/id stays stable. */
private fun mergeCinemaMessages(
    current: List<SocialMessage>,
    incoming: List<SocialMessage>,
): List<SocialMessage> {
    if (incoming.isEmpty()) return current
    val knownIds = buildSet {
        current.forEach { add(it.id); it.clientId?.let(::add) }
    }
    val fresh = incoming.filter { it.id !in knownIds }
    if (fresh.isEmpty()) return current
    return current + fresh
}

/**
 * Live chat panel for Cinema (Watch Together) fullscreen mode.
 * - Portrait fullscreen: stacked under the video (isSidebar = false)
 * - Landscape fullscreen: 300dp sidebar on the end side (isSidebar = true)
 * Streams messages over RtClient with a 4s REST polling fallback.
 */
@Composable
fun CinemaLiveChat(
    isSidebar: Boolean,
    onClose: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val roomRef = CinemaSessionManager.roomRef
    if (roomRef.isBlank()) return

    var messages by remember(roomRef) { mutableStateOf<List<SocialMessage>>(emptyList()) }
    var draft by remember(roomRef) { mutableStateOf("") }
    var selfName by remember { mutableStateOf<String?>(null) }
    val listState = rememberLazyListState()

    fun scrollToEnd() {
        scope.launch {
            delay(80)
            runCatching { listState.scrollToItem(0) }
        }
    }

    // Initial load: cache first for instant paint, then a fresh room thread.
    LaunchedEffect(roomRef) {
        selfName = loadSelfUsername(context)
        val cached = runCatching { ChatCache.get(context, roomRef) }.getOrDefault(emptyList())
        if (cached.isNotEmpty()) {
            messages = cached.takeLast(60)
            scrollToEnd()
        }
        val page = runCatching { AppGraph.api.roomThread(roomRef) }.getOrNull()
        if (page != null && page.messages.isNotEmpty()) {
            messages = mergeCinemaMessages(messages, page.messages).takeLast(60)
            runCatching { ChatCache.put(context, roomRef, messages) }
            scrollToEnd()
        }
    }

    // Realtime push
    LaunchedEffect(roomRef) {
        RtClient.init(context)
        RtClient.want("cinema-chat", true)
        RtClient.frames.collect { frame ->
            if (frame !is RtFrame.Msg) return@collect
            val m = frame.msg
            if (m.room != roomRef && !m.room.endsWith(":" + roomRef.removePrefix("g:").removePrefix("c:"))) return@collect
            val dupe = messages.any { it.id == m.id || (m.clientId.isNotBlank() && it.clientId == m.clientId) }
            if (dupe) return@collect
            val isMine = selfName != null && m.from.equals(selfName, ignoreCase = true)
            val incoming = SocialMessage(
                id = m.id,
                clientId = m.clientId.ifEmpty { null },
                senderId = if (isMine) "me" else "them",
                senderUsername = m.from,
                body = m.body,
                url = m.url.ifEmpty { null },
                thumbUrl = m.thumbUrl.ifEmpty { null },
                createdAt = if (m.createdAtMs > 0) Instant.ofEpochMilli(m.createdAtMs).toString()
                    else Instant.now().toString(),
            )
            messages = mergeCinemaMessages(messages, listOf(incoming)).takeLast(60)
            scrollToEnd()
        }
    }

    // Polling fallback (realtime down / missed frames)
    LaunchedEffect(roomRef) {
        while (true) {
            delay(4000)
            val page = runCatching { AppGraph.api.roomThread(roomRef) }.getOrNull() ?: continue
            messages = mergeCinemaMessages(messages, page.messages).takeLast(60)
        }
    }

    fun sendMessage() {
        val body = draft.trim()
        if (body.isEmpty()) return
        draft = ""
        val tempId = "cinema-" + System.currentTimeMillis()
        val optimistic = SocialMessage(
            id = tempId,
            clientId = tempId,
            senderId = "me",
            senderUsername = selfName ?: "me",
            body = body,
            createdAt = Instant.now().toString(),
        )
        messages = (messages + optimistic).takeLast(60)
        scrollToEnd()
        scope.launch {
            val ack = runCatching { RtClient.sendText(roomRef, body, tempId) }.getOrNull()
            if (ack == null) {
                runCatching { AppGraph.api.sendRoomMessage(roomRef, body, tempId) }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0F0F11))
            .imePadding(),
    ) {
        // Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF1C1C20))
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .size(24.dp)
                    .clip(CircleShape)
                    .background(Color(0xFFE11D48).copy(alpha = 0.2f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.comment,
                    contentDescription = null,
                    tint = Color(0xFFE11D48),
                    modifier = Modifier.size(13.dp),
                )
            }
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    text = "Live Chat",
                    style = ArtaTypography.titleSmall,
                    color = Color.White,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = CinemaSessionManager.spaceSlug,
                    style = ArtaTypography.labelSmall,
                    color = Color(0xFFA1A1AA),
                    fontSize = 9.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            if (isSidebar && onClose != null) {
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .clickable { onClose() },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.close,
                        contentDescription = "Hide chat",
                        tint = Color(0xFFA1A1AA),
                        modifier = Modifier.size(14.dp),
                    )
                }
            }
        }

        // Messages (reversed list: index 0 = newest = bottom)
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            reverseLayout = true,
            contentPadding = PaddingValues(vertical = 8.dp),
        ) {
            if (messages.isEmpty()) {
                item {
                    Text(
                        text = "No messages yet. Say something!",
                        color = Color(0xFF71717A),
                        fontSize = 11.sp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 16.dp),
                        textAlign = TextAlign.Center,
                    )
                }
            }
            items(messages.asReversed(), key = { it.id }) { msg ->
                CinemaChatRow(
                    message = msg,
                    isMe = msg.senderId == "me" ||
                        (selfName != null && msg.senderUsername?.equals(selfName, ignoreCase = true) == true),
                    compact = isSidebar,
                )
            }
        }

        // Composer
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF1C1C20))
                .padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Color(0xFF141416))
                    .border(1.dp, Color(0xFF2E2E34), RoundedCornerShape(18.dp))
                    .padding(horizontal = 12.dp, vertical = 7.dp),
            ) {
                BasicTextField(
                    value = draft,
                    onValueChange = { draft = it },
                    textStyle = TextStyle(color = Color.White, fontSize = 12.sp),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
                    keyboardActions = KeyboardActions(onSend = { sendMessage() }),
                    maxLines = 3,
                    decorationBox = { inner ->
                        if (draft.isEmpty()) {
                            Text("Message...", color = Color(0xFF71717A), fontSize = 12.sp)
                        }
                        inner()
                    },
                )
            }
            Spacer(Modifier.width(8.dp))
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(if (draft.isNotBlank()) Color(0xFFE11D48) else Color(0xFF2E2E34))
                    .clickable(enabled = draft.isNotBlank()) { sendMessage() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.send,
                    contentDescription = "Send",
                    tint = Color.White,
                    modifier = Modifier.size(15.dp),
                )
            }
        }
    }
}

@Composable
private fun CinemaChatRow(
    message: SocialMessage,
    isMe: Boolean,
    compact: Boolean,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp, vertical = 3.dp),
        horizontalArrangement = if (isMe) Arrangement.End else Arrangement.Start,
    ) {
        if (!isMe) {
            Box(
                modifier = Modifier
                    .size(22.dp)
                    .clip(CircleShape)
                    .background(Color(0xFF3F3F46)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = (message.senderUsername ?: "?").take(1).uppercase(),
                    color = Color.White,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
            Spacer(Modifier.width(6.dp))
        }
        Column(
            horizontalAlignment = if (isMe) Alignment.End else Alignment.Start,
        ) {
            if (!isMe) {
                Text(
                    text = message.senderUsername ?: "",
                    color = Color(0xFFA1A1AA),
                    fontSize = 9.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Surface(
                shape = RoundedCornerShape(
                    topStart = if (isMe) 10.dp else 3.dp,
                    topEnd = 10.dp,
                    bottomStart = 10.dp,
                    bottomEnd = if (isMe) 3.dp else 10.dp,
                ),
                color = if (isMe) Color(0xFF9F1239) else Color(0xFF1E1E22),
                border = if (isMe) null else BorderStroke(1.dp, Color(0xFF2E2E34)),
            ) {
                Text(
                    text = message.body,
                    color = Color.White,
                    fontSize = if (compact) 11.sp else 12.sp,
                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
                )
            }
        }
    }
}
