package cloud.artemify.mobile.data

import java.io.File
import java.io.IOException
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody

private fun isTransient(err: Throwable): Boolean = when (val root = err) {
    is java.net.SocketTimeoutException, is java.net.ConnectException -> true
    is HttpException -> (root.status >= 500 || root.status == 429)
    is AuthException -> false
    else -> root.message == null
}

private suspend fun <T> withSendRetries(block: suspend () -> T): T {
    val ladder = longArrayOf(600L, 1600L, 3200L)
    for (attempt in 0..ladder.size) {
        try {
            return block()
        } catch (error: Throwable) {
            if (attempt == ladder.size || !isTransient(error)) throw error
            delay(ladder[attempt] + (0..400L).random())
        }
    }
    throw IllegalStateException("unreachable")
}

internal suspend fun SocialApi.chatConversations(): List<SocialConversation>? = graceful {
    getJson<ConversationsWire>(API_ROOT + "/messages/conversations").conversations.orEmpty()
}

/** Thread history for a DM partner (username-keyed room). */
internal suspend fun SocialApi.chatThread(username: String, before: String? = null, limit: Int = 50): ThreadPage? =
    graceful {
        val url = buildString {
            append(API_ROOT + "/messages/" + android.net.Uri.encode(username))
            append("?limit=").append(limit)
            if (!before.isNullOrBlank()) {
                append("&before=").append(android.net.Uri.encode(before))
            }
        }
        getJson<ThreadWire>(url).let { wire ->
            ThreadPage(
                messages = wire.messages.orEmpty(),
                hasMore = wire.hasMore == true,
                typing = wire.typing == true,
                pinned = wire.pinned?.body?.takeIf { it.isNotEmpty() },
                unreadCount = wire.unreadIds.orEmpty().size,
                unreadIds = wire.unreadIds.orEmpty(),
            )
        }
    }

/** Text-only DM send (photo/voice uploads ride their own endpoints). */
internal suspend fun SocialApi.chatSendDm(username: String, body: String, clientId: String? = null): SocialMessage {
    val payload = buildJsonObject {
        put("body", body)
        clientId?.let { put("clientId", it) }
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username))
        .post(payload)
        .build()
    return withContext(io) {
        withSendRetries {
            http.newCall(request).execute().use { response ->
                val parsed: MessageOutWire = response.read()
                parsed.message ?: throw IOException("message rejected")
            }
        }
    }
}

/** Typing beacon (web parity: throttle ~2s on the caller side). */
internal suspend fun SocialApi.chatSendTyping(username: String): Unit = withContext(io) {
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username) + "/typing")
        .post("{}".toRequestBody("application/json".toMediaType()))
        .build()
    http.newCall(request).execute().use { }
}

/** Edit own message body (PATCH). */
internal suspend fun SocialApi.chatEditDm(username: String, id: String, body: String): SocialMessage {
    val payload = buildJsonObject { put("body", body) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + encodePost(username) + "/" + encodePost(id))
        .patch(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: MessageOutWire = response.read()
            parsed.message ?: throw IOException("edit rejected")
        }
    }
}

/** Delete own message (DELETE). */
internal suspend fun SocialApi.chatDeleteDm(username: String, id: String): Unit = withContext(io) {
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + encodePost(username) + "/" + encodePost(id))
        .delete()
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw HttpException(response.code, "HTTP ${response.code}")
        }
    }
}

/**
 * Room message delete: own messages always; space owner/admin may
 * moderate any message (server-gated, DELETE /messages/room/:room/:id).
 */
internal suspend fun SocialApi.chatDeleteRoomMessage(room: String, id: String): Unit = withContext(io) {
    val request = Request.Builder()
        .url(API_ROOT + "/messages/room/" + encodePost(room) + "/" + encodePost(id))
        .delete()
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw HttpException(response.code, "HTTP ${response.code}")
        }
    }
}

/**
 * Telegram-parity forward: copies text/media to a peer DM or another
 * room. Server adds the "Forwarded from" attribution — pass the source
 * room ref so room messages resolve (POST /messages/forward).
 */
internal suspend fun SocialApi.chatForwardMessage(
    id: String,
    srcRoom: String?,
    peer: String? = null,
    room: String? = null,
): Boolean = withContext(io) {
    val json = buildJsonObject {
        put("id", id)
        if (!srcRoom.isNullOrBlank()) put("srcRoom", srcRoom)
        if (!peer.isNullOrBlank()) put("target", buildJsonObject { put("peer", peer.trim()) })
        else if (!room.isNullOrBlank()) put("target", buildJsonObject { put("room", room) })
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/forward")
        .post(json)
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw HttpException(response.code, "HTTP ${response.code}")
        }
        true
    }
}

/** Photo message (multipart photo + optional caption/spoiler). */
internal suspend fun SocialApi.chatSendDmPhoto(
    username: String,
    file: File,
    caption: String = "",
    spoiler: Boolean = false,
    clientId: String? = null,
): SocialMessage {
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("photo", file.name, file.asRequestBody("image/jpeg".toMediaType()))
        .apply {
            if (caption.isNotBlank()) addFormDataPart("caption", caption)
            if (spoiler) addFormDataPart("spoiler", "true")
            clientId?.let { addFormDataPart("clientId", it) }
        }
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username) + "/photo")
        .post(form)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: MessageOutWire = response.read()
            parsed.message ?: throw IOException("photo send rejected")
        }
    }
}

internal fun resolveAudioMime(name: String): String {
    val lower = name.lowercase()
    return when {
        lower.endsWith(".mp3") -> "audio/mpeg"
        lower.endsWith(".m4a") -> "audio/mp4"
        lower.endsWith(".aac") -> "audio/aac"
        lower.endsWith(".ogg") -> "audio/ogg"
        lower.endsWith(".wav") -> "audio/wav"
        lower.endsWith(".webm") -> "audio/webm"
        lower.endsWith(".flac") -> "audio/flac"
        lower.endsWith(".txt") || lower.endsWith(".md") -> "text/plain"
        lower.endsWith(".pdf") -> "application/pdf"
        lower.endsWith(".json") -> "application/json"
        lower.endsWith(".csv") -> "text/csv"
        else -> "audio/mp4"
    }
}

/** Voice / music / file upload (DM): multipart audio + kind/duration/caption/clientId. */
internal suspend fun SocialApi.chatSendDmAudio(
    username: String,
    file: File,
    kind: String? = null,
    durationMs: Long = 0,
    caption: String = "",
    clientId: String? = null,
): SocialMessage {
    val mime = resolveAudioMime(file.name)
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("audio", file.name, file.asRequestBody(mime.toMediaType()))
        .apply {
            kind?.let { addFormDataPart("kind", it) }
            addFormDataPart("durationMs", durationMs.toString())
            if (caption.isNotBlank()) addFormDataPart("caption", caption)
            clientId?.let { addFormDataPart("clientId", it) }
        }
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username) + "/audio")
        .post(form)
        .build()
    return withContext(io) {
        withSendRetries {
            http.newCall(request).execute().use { response ->
                val parsed: MessageOutWire = response.read()
                parsed.message ?: throw IOException("file send rejected")
            }
        }
    }
}

/** Room media (photo/voice/music/file) — one endpoint, kind-differentiated. */
internal suspend fun SocialApi.chatSendRoomMedia(
    room: String,
    file: File,
    kind: String,
    durationMs: Long = 0,
    caption: String = "",
    clientId: String? = null,
): SocialMessage? {
    val mime = when (kind) {
        "photo" -> "image/jpeg"
        "voice", "audio" -> resolveAudioMime(file.name)
        else -> resolveAudioMime(file.name)
    }
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("file", file.name, file.asRequestBody(mime.toMediaType()))
        .apply {
            addFormDataPart("kind", kind)
            addFormDataPart("durationMs", durationMs.toString())
            if (caption.isNotBlank()) addFormDataPart("caption", caption)
            clientId?.let { addFormDataPart("clientId", it) }
        }
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/messages/room/" + android.net.Uri.encode(room) + "/media")
        .post(form)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: MessageOutWire = response.read()
            parsed.message
        }
    }
}

/** Reaction toggle: single emoji pill under the bubble. */
internal suspend fun SocialApi.chatToggleReaction(username: String, id: String, emoji: String): Unit = withContext(io) {
    val payload = buildJsonObject { put("emoji", emoji) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + encodePost(username) + "/" + encodePost(id) + "/reactions")
        .post(payload)
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw HttpException(response.code, "HTTP ${response.code}")
        }
    }
}

/** Pin / unpin the thread's beacon message (Native parity bar). */
internal suspend fun SocialApi.chatPinMessage(username: String, id: String): Unit = withContext(io) {
    val payload = buildJsonObject { put("id", id) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username) + "/pin")
        .post(payload)
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) throw HttpException(response.code, "HTTP ${response.code}")
    }
}

internal suspend fun SocialApi.chatUnpinMessage(username: String): Unit = withContext(io) {
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username) + "/pin")
        .delete()
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) throw HttpException(response.code, "HTTP ${response.code}")
    }
}

internal suspend fun SocialApi.chatRealtimeConfig(): RtConfigWire = runCatching {
    getJson<RtConfigWire>(API_ROOT + "/realtime/config")
}.getOrDefault(RtConfigWire())

internal suspend fun SocialApi.chatRealtimeTicket(): RtTicketWire? = graceful {
    postJson<RtTicketWire>(API_ROOT + "/realtime/ticket")
}

/** Saved-for-later toggle + shelf. Room chats pass the room ref. */
internal suspend fun SocialApi.chatToggleSaveMessage(id: String, room: String? = null): Boolean {
    val payloadJson = if (room != null) {
        buildJsonObject {
            put("id", id)
            put("room", room)
        }
    } else {
        buildJsonObject { put("id", id) }
    }
    val payload = payloadJson.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/saved/toggle")
        .post(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            runCatching {
                org.json.JSONObject(text).optBoolean("saved", false)
            }.getOrDefault(false)
        }
    }
}

internal suspend fun SocialApi.chatSavedMessages(): List<SavedChatMessage>? = graceful {
    getJson<SavedListWire>(API_ROOT + "/messages/saved").saved.orEmpty()
}

/** Persist a personal note in Saved Messages (POST /messages/saved). */
internal suspend fun SocialApi.chatSavePersonalNote(body: String, clientId: String? = null): SocialMessage {
    val payload = buildJsonObject {
        put("body", body)
        clientId?.let { put("clientId", it) }
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/saved")
        .post(payload)
        .build()
    return withContext(io) {
        withSendRetries {
            http.newCall(request).execute().use { response ->
                val parsed: MessageOutWire = response.read()
                parsed.message ?: throw IOException("saved message rejected")
            }
        }
    }
}

/** Mute / block per thread (Native parity, server-enforced lists). */
internal suspend fun SocialApi.chatSetThreadMuted(username: String, muted: Boolean): Unit = withContext(io) {
    val builder = Request.Builder()
        .url(API_ROOT + "/threads/" + android.net.Uri.encode(username) + "/mute")
    if (muted) {
        builder.post("{}".toRequestBody("application/json".toMediaType()))
    } else {
        builder.delete()
    }
    http.newCall(builder.build()).execute().use { }
}

internal suspend fun SocialApi.chatMutedUsernames(): List<String>? = graceful {
    getJson<StringListWire>(API_ROOT + "/threads/muted/usernames").mutedUsernames.orEmpty()
}

internal suspend fun SocialApi.chatSetThreadBlocked(username: String, blocked: Boolean): Unit = withContext(io) {
    val builder = Request.Builder()
        .url(API_ROOT + "/threads/" + android.net.Uri.encode(username) + "/block")
    if (blocked) {
        builder.post("{}".toRequestBody("application/json".toMediaType()))
    } else {
        builder.delete()
    }
    http.newCall(builder.build()).execute().use { }
}

internal suspend fun SocialApi.chatBlockedUsernames(): List<String>? = graceful {
    getJson<StringListWire>(API_ROOT + "/threads/blocked/usernames").blockedUsernames.orEmpty()
}

/** Nuke the thread history (DELETE returns the deleted count). */
internal suspend fun SocialApi.chatClearThreadHistory(username: String): Int = withContext(io) {
    val request = Request.Builder()
        .url(API_ROOT + "/messages/" + android.net.Uri.encode(username) + "/history")
        .delete()
        .build()
    http.newCall(request).execute().use { response ->
        val text = response.body?.string().orEmpty()
        runCatching {
            org.json.JSONObject(text).optInt("deleted", 0)
        }.getOrDefault(0)
    }
}

// ── Room chats (groups / channels) ───────────────────────────────────

/** Room list (rows reuse the DM row shape, ids "g:{slug}" / "c:{slug}"). */
internal suspend fun SocialApi.chatRooms(): List<RoomEntry>? = graceful {
    getJson<RoomsWire>(API_ROOT + "/messages/rooms").rooms.orEmpty()
}

internal suspend fun SocialApi.chatRoomThread(room: String, before: String? = null, limit: Int = 50): RoomThreadPage? =
    graceful {
        val url = buildString {
            append(API_ROOT + "/messages/room/" + android.net.Uri.encode(room))
            append("?limit=").append(limit)
            if (!before.isNullOrBlank()) {
                append("&before=").append(android.net.Uri.encode(before))
            }
        }
        getJson<RoomThreadWire>(url).let { wire ->
            RoomThreadPage(
                messages = wire.messages.orEmpty(),
                hasMore = wire.hasMore == true,
                name = wire.name.orEmpty(),
                role = wire.role.orEmpty(),
            )
        }
    }

/** Room text send (broadcast gates are server-side; 403 surfaces raw). */
internal suspend fun SocialApi.chatSendRoomMessage(room: String, body: String, clientId: String? = null): SocialMessage? {
    val payload = buildJsonObject {
        put("body", body)
        clientId?.let { put("clientId", it) }
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/room/" + android.net.Uri.encode(room))
        .post(payload)
        .build()
    return withContext(io) {
        withSendRetries {
            http.newCall(request).execute().use { response ->
                val parsed: MessageOutWire = response.read()
                parsed.message
            }
        }
    }
}

/** Room reaction toggle — server returns the fresh pill set. */
internal suspend fun SocialApi.chatToggleRoomReaction(
    room: String,
    messageId: String,
    emoji: String,
): List<MessageReaction> {
    val payload = buildJsonObject { put("emoji", emoji) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/messages/room/" + android.net.Uri.encode(room) + "/" +
            android.net.Uri.encode(messageId) + "/reactions")
        .post(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: RoomReactionsWire = response.read()
            parsed.reactions.orEmpty()
        }
    }
}
