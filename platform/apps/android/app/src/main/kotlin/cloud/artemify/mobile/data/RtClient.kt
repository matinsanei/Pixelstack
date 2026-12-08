package cloud.artemify.mobile.data

import android.content.Context
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString.Companion.toByteString
import java.io.ByteArrayOutputStream
import java.time.Instant
import java.util.concurrent.ConcurrentHashMap
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlin.math.min

/**
 * rt.v1 realtime client — true push delivery (port of the web client).
 *
 * Flow: POST /realtime/ticket → WS wss://rt.<domain>/ws → first frame is a
 * BINARY ClientFrame{connect{ticket, device_id, after_id, link=1}} → the
 * server streams BINARY ServerFrames; we send a 45s binary Heartbeat to keep
 * the 90s server idle timeout away. REST polling stays as the fallback so
 * the chat still converges when this socket is down.
 *
 * Weak-network hardening mirrors the web client:
 * - OPEN_TIMEOUT 12s kills black-holed handshakes (captive portals).
 * - IDLE watchdog: no inbound frame for 70s → force reconnect (half-open TCP).
 * - knock(): immediate dial on screen open / resume, backoff skipped.
 * - Tuned backoff: 0.3/0.6/1.2/2.4s fast lane, then exponential capped 30s
 *   with jitter. A fresh 60s ticket is used on every attempt.
 *
 * Status mirrors the web's window.__rt debug object: {live, note, at,
 * reconnects, lastClose}.
 */

sealed interface RtFrame {
    data class RtMsg(
        val id: String = "",
        val from: String = "",
        val to: String = "",
        val body: String = "",
        val url: String = "",
        val thumbUrl: String = "",
        val spoiler: Boolean = false,
        val edited: Boolean = false,
        val createdAtMs: Long = 0,
        val clientId: String = "",
        val durationMs: Long = 0,
        /** "" = DM pair. "g:{slug}" / "c:{slug}" = room thread. */
        val room: String = "",
    )

    data class RtReactionItem(val emoji: String = "", val count: Int = 0, val chosen: Boolean = false)

    data class Connected(
        val serverTimeMs: Long = 0,
        val missed: List<RtMsg> = emptyList(),
        val resumed: Boolean = false,
        val unreadTotal: Int = 0,
    ) : RtFrame

    data class Msg(val msg: RtMsg) : RtFrame
    data class Typing(val from: String = "", val room: String = "", val action: Int = 0) : RtFrame
    data class Presence(val user: String = "", val online: Boolean = false) : RtFrame
    data class Read(val by: String = "", val upToId: String = "") : RtFrame
    data class Reactions(
        val messageId: String = "",
        val from: String = "",
        val room: String = "",
        val reactions: List<RtReactionItem> = emptyList(),
    ) : RtFrame
    data class SendAck(val reqId: String = "", val clientId: String = "", val msg: RtMsg? = null, val deduped: Boolean = false) : RtFrame
    data class RtError(val code: Int = 0, val message: String = "", val retryable: Boolean = false, val reqId: String = "") : RtFrame
    data class Pong(val serverTimeMs: Long = 0) : RtFrame

    /** Discord voice presence: full-room state sync on every change. */
    data class VoiceMemberView(
        val user: String = "",
        val muted: Boolean = true,
        val role: Int = 0, // 0 SPEAKER, 1 LISTENER, 2 OWNER
        val speaking: Boolean = false,
    )

    data class Voice(
        val room: String = "",
        val members: List<VoiceMemberView> = emptyList(),
    ) : RtFrame

    data class Unknown(val field: Int = 0) : RtFrame
}

/** window.__rt parity: connection churn diagnostics for inspection. */
data class RtStatus(
    val live: Boolean = false,
    val note: String = "idle",
    val at: String = "",
    val reconnects: Int = 0,
    val lastClose: String = "-",
)

object RtClient {
    private const val TAG = "rt"
    private const val HEARTBEAT_MS = 45_000L
    private const val IDLE_KILL_MS = 70_000L
    private const val OPEN_TIMEOUT_MS = 12_000L
    private const val MAX_BACKOFF_MS = 30_000L
    // First four attempts are short (brownout recovery), then exponential.
    private val FAST_BACKOFF_MS = longArrayOf(300, 600, 1200, 2400)

    /** Inbound push events for the UI (msg / typing / read / reactions). */
    val frames = MutableSharedFlow<RtFrame>(extraBufferCapacity = 64)

    /** window.__rt mirror: {live, note, at, reconnects, lastClose}. */
    val status = MutableStateFlow(RtStatus(false, "idle", "", 0, "-"))

    @Volatile private var live = false

    private var appContext: Context? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val dialGate = Mutex()

    @Volatile private var wanted = false
    // Ref-counted holders: UI screens and the notification service share one
    // socket. The socket stays dialed while ANY holder wants it.
    private val wantedBy = LinkedHashSet<String>()
    @Volatile private var attempt = 0
    @Volatile private var generation = 0
    @Volatile private var ws: WebSocket? = null
    private var heartbeatJob: Job? = null
    private var watchdogJob: Job? = null
    private var openKillerJob: Job? = null
    private var reconnectJob: Job? = null
    @Volatile private var lastInbound = 0L
    private var reconnects = 0

    /** In-flight socket sends: req_id → resolution (null = failed, REST fallback). */
    private val pendingAcks = ConcurrentHashMap<String, CompletableDeferred<RtFrame.RtMsg?>>()

    /**
     * Bounded idempotency window. The server replays a message when a resume
     * cursor races the live frame, and duplicate frames used to double-count
     * unread badges and fire two notifications. Every message id is delivered
     * to consumers at most once per session.
     */
    private val seenMsgIds = java.util.Collections.synchronizedSet(LinkedHashSet<String>())

    private fun markSeen(id: String): Boolean {
        if (id.isBlank()) return true
        synchronized(seenMsgIds) {
            if (!seenMsgIds.add(id)) return false
            if (seenMsgIds.size > 600) {
                val oldest = seenMsgIds.iterator()
                if (oldest.hasNext()) {
                    oldest.next()
                    oldest.remove()
                }
            }
            return true
        }
    }

    private fun flushPending() {
        pendingAcks.values.forEach { it.complete(null) }
        pendingAcks.clear()
    }
    private var lastClose = "-"

    /** Long-lived socket runtime: no read/write idle timeouts — our own
     * heartbeat keeps it alive (the server closes at 90s silence). Sound
     * HTTP header user-agent like the REST client (edge filters). */
    private val http: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .writeTimeout(0, TimeUnit.MILLISECONDS)
        .addInterceptor { chain ->
            chain.proceed(
                chain.request().newBuilder()
                    .header(
                        "User-Agent",
                        "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
                    )
                    .build(),
            )
        }
        .build()

    // ── persisted device identity + resume cursor ────────────────────

    private fun prefs(): android.content.SharedPreferences? =
        appContext?.getSharedPreferences("rt-client", Context.MODE_PRIVATE)

    private fun deviceId(): String {
        val stored = prefs()?.getString("device-id", null)
        if (stored != null && stored.length in 8..64) return stored
        val fresh = UUID.randomUUID().toString().replace("-", "").take(32)
        prefs()?.edit()?.putString("device-id", fresh)?.apply()
        return fresh
    }

    private fun lastMsgId(): String = prefs()?.getString("last-msg-id", "").orEmpty()

    private fun rememberMsgId(id: String) {
        if (id.isBlank()) return
        prefs()?.edit()?.putString("last-msg-id", id)?.apply()
    }

    // ── lifecycle ───────────────────────────────────────────────────

    fun init(context: Context) {
        if (appContext == null) appContext = context.applicationContext
        stamp("init")
    }

    /** Chat / list screens keep the socket wanted while visible. */
    fun want(value: Boolean) = want("legacy", value)

    /**
     * Ref-counted intent: "messages", "chat:g:slug", "service". One socket is
     * shared by every holder, so the notification service and an open chat
     * never dial twice. Drops the connection only when the last holder leaves.
     */
    fun want(source: String, value: Boolean) {
        val changed: Boolean
        synchronized(wantedBy) {
            changed = if (value) wantedBy.add(source) else wantedBy.remove(source)
            wanted = wantedBy.isNotEmpty()
        }
        if (!changed) return
        stamp(if (value) "connect-wanted:$source" else "released:$source")
        if (value) knock() else if (!wanted) disconnect()
    }

    fun isLive(): Boolean = live

    /** Immediate dial: screen came back / reconnect after failure. */
    fun knock() {
        if (!wanted) return
        attempt = 0
        synchronized(this) {
            val socket = ws
            if (socket != null) return
        }
        reconnectJob?.cancel()
        reconnectJob = null
        stamp("knock")
        dial()
    }

    fun disconnect() {
        wanted = false
        synchronized(wantedBy) { wantedBy.clear() }
        stamp("disconnected")
        flushPending()
        clearJobs()
        runCatching { ws?.close(1000, "bye") }
        synchronized(this) { ws = null }
        setLive(false)
    }

    /** Socket send for text: null → not live (caller falls back to REST).
     * Returns the acked server Msg with millisecond round-trip; dedupe by
     * client_id mirrors the REST contract. */
    suspend fun sendText(target: String, body: String, clientId: String): RtFrame.RtMsg? {
        val socket = ws ?: return null
        if (!live) return null
        val reqId = "r" + UUID.randomUUID().toString().replace("-", "").take(12)
        val deferred = CompletableDeferred<RtFrame.RtMsg?>()
        pendingAcks[reqId] = deferred
        return try {
            val queued = socket.send(rtEncodeSendMsg(target, body, clientId, reqId).toByteString())
            if (queued) withTimeoutOrNull(8_000L) { deferred.await() } else null
        } catch (err: Throwable) {
            null
        } finally {
            pendingAcks.remove(reqId)
        }
    }

    // ── status stamping (window.__rt parity) ─────────────────────────

    private fun stamp(note: String) {
        Log.i(TAG, note)
        status.value = RtStatus(live, note, Instant.now().toString(), reconnects, lastClose)
    }

    private fun setLive(value: Boolean) {
        live = value
        stamp(if (value) "live" else "down")
    }

    /** Room typing beacon (fire-and-forget; frames flow only when live). */
    fun sendTypingRoom(room: String) {
        val socket = ws ?: return
        if (!live) return
        socket.send(rtEncodeTypingRoom(room).toByteString())
    }

    // ── voice presence (Discord-style signaling; audio = WebRTC follow-up) ──

    private fun voiceSend(bytes: ByteArray) {
        val socket = ws ?: return
        if (!live) return
        socket.send(bytes.toByteString())
    }

    fun joinVoice(room: String) = voiceSend(rtEncodeVoiceJoin(room))
    fun leaveVoice(room: String) = voiceSend(rtEncodeVoiceLeave(room))
    fun pushVoiceState(room: String, muted: Boolean, deaf: Boolean = false) =
        voiceSend(rtEncodeVoiceState(room, muted, deaf, false, false))

    private fun clearJobs() {
        heartbeatJob?.cancel(); heartbeatJob = null
        watchdogJob?.cancel(); watchdogJob = null
        openKillerJob?.cancel(); openKillerJob = null
    }

    // ── dial + reconnect ladder ──────────────────────────────────────

    private fun scheduleReconnect() {
        if (!wanted || reconnectJob != null) return
        val fast = FAST_BACKOFF_MS.getOrNull(min(attempt, FAST_BACKOFF_MS.size - 1).toInt()) ?: 2400L
        val backoff = if (attempt < FAST_BACKOFF_MS.size) fast else min(1000L * pow2(min(attempt, 40)), MAX_BACKOFF_MS)
        val delayMs = backoff + (0..800L).random()
        attempt += 1
        stamp("reconnect-in-" + delayMs + "ms")
        reconnectJob = scope.launch {
            delay(delayMs)
            reconnectJob = null
            if (wanted) dial()
        }
    }

    private fun pow2(exp: Int): Long {
        var value: Long = 1
        repeat(exp) { value *= 2 }
        return value
    }

    /** Fresh 60s ticket every attempt, then open the socket. */
    private fun dial() {
        val gen = ++generation
        clearJobs()
        scope.launch {
            dialGate.withLock {
                if (!wanted || gen != generation) return@withLock
                stamp("ticket-fetch")
                val ticket = runCatching { AppGraph.api.realtimeTicket() }.getOrNull()
                if (!wanted || gen != generation) return@withLock
                if (ticket == null) {
                    scheduleReconnect()
                    return@withLock
                }
                val config = runCatching { AppGraph.api.realtimeConfig() }.getOrNull()
                if (!wanted || gen != generation) return@withLock
                val url = ticket.wsUrl.ifBlank { config?.wsUrl.orEmpty() }
                if (url.isBlank()) {
                    // Realtime not advertised — REST polling carries the chat.
                    stamp("no-ws-url")
                    return@withLock
                }
                openKillerJob = scope.launch {
                    delay(OPEN_TIMEOUT_MS)
                    if (gen == generation && !live) {
                        Log.w(TAG, "open timeout — killing black-holed socket")
                        ws?.cancel()
                    }
                }
                val device = deviceId()
                val afterId = lastMsgId()
                val request = Request.Builder().url(url).build()
                val ticketValue = ticket.ticket
                synchronized(this@RtClient) { ws = http.newWebSocket(request, listener(gen, ticketValue, device, afterId)) }
            }
        }
    }

    private fun listener(gen: Int, ticket: String, device: String, afterId: String) = object : WebSocketListener() {
        override fun onOpen(socket: WebSocket, response: Response) {
            if (gen != generation) return
            openKillerJob?.cancel(); openKillerJob = null
            lastInbound = System.currentTimeMillis()
            stamp("socket-open")
            // BINARY Connect first frame (JSON text caused silent closes).
            socket.send(rtEncodeConnect(ticket, device, afterId).toByteString())
            heartbeatJob?.cancel()
            heartbeatJob = scope.launch {
                while (true) {
                    delay(HEARTBEAT_MS)
                    if (gen != generation) return@launch
                    if (ws == socket && socket != null) {
                        runCatching { socket.send(rtEncodeHeartbeat().toByteString()) }
                            .onFailure { runCatching { socket.cancel() } }
                    }
                }
            }
            watchdogJob?.cancel()
            watchdogJob = scope.launch {
                while (true) {
                    delay(15_000)
                    if (gen != generation) return@launch
                    if (System.currentTimeMillis() - lastInbound > IDLE_KILL_MS) {
                        Log.w(TAG, "idle watchdog — no inbound frames, forcing reconnect")
                        runCatching { socket.close(4000, "idle") }
                        return@launch
                    }
                }
            }
        }

        override fun onMessage(socket: WebSocket, bytes: okio.ByteString) {
            if (gen != generation) return
            lastInbound = System.currentTimeMillis()
            handle(bytes.toByteArray())
        }

        override fun onClosed(socket: WebSocket, code: Int, reason: String) {
            down(gen, code.toString() + (if (reason.isNotBlank()) ":" + reason else ""))
        }

        override fun onFailure(socket: WebSocket, t: Throwable, response: Response?) {
            down(gen, (response?.code ?: -1).toString() + ":" + (t.message ?: "failure"))
        }
    }

    private fun down(gen: Int, close: String) {
        if (gen != generation) return
        lastClose = close
        reconnects += 1
        Log.i(TAG, "socket down (close=" + close + ")")
        flushPending()
        clearJobs()
        setLive(false)
        scheduleReconnect()
    }

    /** ServerFrame handling: connected/live transitions + UI fan-out. */
    private fun handle(raw: ByteArray) {
        val frame = runCatching { decodeServerFrame(raw) }.getOrNull() ?: return
        when (frame) {
            is RtFrame.Connected -> {
                attempt = 0
                setLive(true)
                frame.missed.lastOrNull()?.let { rememberMsgId(it.id) }
                Log.i(
                    TAG,
                    "connected resumed=" + frame.resumed + " missed=" + frame.missed.size,
                )
                val fresh = frame.missed.filter { markSeen(it.id) }
                if (fresh.size != frame.missed.size) {
                    frames.tryEmit(frame.copy(missed = fresh))
                    return
                }
            }
            is RtFrame.Msg -> {
                rememberMsgId(frame.msg.id)
                if (!markSeen(frame.msg.id)) {
                    Log.i(TAG, "duplicate msg @" + frame.msg.from + " id=" + frame.msg.id)
                    return
                }
                val lag = System.currentTimeMillis() - frame.msg.createdAtMs
                Log.i(TAG, "msg from @" + frame.msg.from + " lag=" + lag + "ms")
            }
            is RtFrame.SendAck -> {
                if (frame.reqId.isNotBlank()) pendingAcks.remove(frame.reqId)?.complete(frame.msg)
            }
            is RtFrame.RtError -> {
                if (frame.reqId.isNotBlank()) pendingAcks.remove(frame.reqId)?.complete(null)
                Log.w(TAG, "server error " + frame.code + ": " + frame.message)
            }
            else -> Unit
        }
        frames.tryEmit(frame)
    }

}

// ── minimal protobuf codec (ClientFrame wire, ServerFrame wire) ───────────
// ClientFrame.connect = 1, send_msg = 2, typing = 3, heartbeat = 4.
// Connect.ticket = 1, device_id = 2, after_id = 3, link = 4 (varint).
// ServerFrame: connected = 1, msg = 2, typing = 3, presence = 4, read = 5,
// send_ack = 6, pong = 8, error = 9, reaction = 14.

private fun encVarint(value: Long, out: ByteArrayOutputStream) {
    var v = value
    while (true) {
        val b = (v and 0x7f).toInt()
        v = v ushr 7
        if (v == 0L) {
            out.write(b)
            return
        }
        out.write(b or 0x80)
    }
}

private fun encLenBytes(field: Int, data: ByteArray, out: ByteArrayOutputStream) {
    out.write((field shl 3) or 2)
    encVarint(data.size.toLong(), out)
    out.write(data)
}

private fun encLenStr(field: Int, value: String, out: ByteArrayOutputStream) {
    encLenBytes(field, value.toByteArray(Charsets.UTF_8), out)
}

internal fun rtEncodeConnect(ticket: String, device: String, afterId: String, link: Long = 1): ByteArray {
    val inner = ByteArrayOutputStream()
    encLenStr(1, ticket, inner)
    encLenStr(2, device, inner)
    encLenStr(3, afterId, inner)
    inner.write((4 shl 3) or 0)
    encVarint(link, inner)
    val out = ByteArrayOutputStream()
    encLenBytes(1, inner.toByteArray(), out)
    return out.toByteArray()
}

internal fun rtEncodeSendMsg(target: String, body: String, clientId: String, reqId: String): ByteArray {
    val inner = ByteArrayOutputStream()
    encLenStr(1, clientId, inner)
    val isRoom = Regex("^(g|c):[a-z0-9-]{1,60}$").matches(target)
    if (isRoom) encLenStr(6, target, inner) else encLenStr(2, target, inner)
    encLenStr(3, body, inner)
    encLenStr(4, reqId, inner)
    val out = ByteArrayOutputStream()
    encLenBytes(2, inner.toByteArray(), out)
    return out.toByteArray()
}

internal fun rtEncodeHeartbeat(): ByteArray {
    val out = ByteArrayOutputStream()
    out.write((4 shl 3) or 2)
    out.write(0)
    return out.toByteArray()
}

/** ClientFrame.typing{room=2} — beacon for room chats (DM uses REST). */
internal fun rtEncodeTypingRoom(room: String): ByteArray {
    val inner = ByteArrayOutputStream()
    encLenStr(2, room, inner)
    val out = ByteArrayOutputStream()
    encLenBytes(3, inner.toByteArray(), out)
    return out.toByteArray()
}

/** ClientFrame.voice_join(7){room=1} — Discord-style voice presence. */
internal fun rtEncodeVoiceJoin(room: String): ByteArray {
    val inner = ByteArrayOutputStream()
    encLenStr(1, room, inner)
    val out = ByteArrayOutputStream()
    encLenBytes(7, inner.toByteArray(), out)
    return out.toByteArray()
}

/** ClientFrame.voice_leave(8){room=1}. */
internal fun rtEncodeVoiceLeave(room: String): ByteArray {
    val inner = ByteArrayOutputStream()
    encLenStr(1, room, inner)
    val out = ByteArrayOutputStream()
    encLenBytes(8, inner.toByteArray(), out)
    return out.toByteArray()
}

/** ClientFrame.voice_state(9){room=1,muted=2,deaf=3,video=4,screenshare=5}. */
internal fun rtEncodeVoiceState(room: String, muted: Boolean, deaf: Boolean, video: Boolean, screenshare: Boolean): ByteArray {
    val inner = ByteArrayOutputStream()
    encLenStr(1, room, inner)
    if (muted) { inner.write((2 shl 3) or 0); inner.write(1) }
    if (deaf) { inner.write((3 shl 3) or 0); inner.write(1) }
    if (video) { inner.write((4 shl 3) or 0); inner.write(1) }
    if (screenshare) { inner.write((5 shl 3) or 0); inner.write(1) }
    val out = ByteArrayOutputStream()
    encLenBytes(9, inner.toByteArray(), out)
    return out.toByteArray()
}

private class Reader(val buf: ByteArray) {
    var pos = 0

    fun eof(): Boolean = pos >= buf.size

    fun varint(): Long {
        var result = 0L
        var shift = 0
        while (true) {
            if (pos >= buf.size) throw IllegalArgumentException("truncated varint")
            val b = buf[pos++].toInt() and 0xff
            result += (b and 0x7f).toLong() shl shift
            if (b and 0x80 == 0) return result
            shift += 7
            if (shift > 63) throw IllegalArgumentException("varint overflow")
        }
    }

    fun bytes(): ByteArray {
        val n = varint().toInt()
        if (pos + n > buf.size) throw IllegalArgumentException("truncated bytes")
        val out = buf.copyOfRange(pos, pos + n)
        pos += n
        return out
    }

    fun str(): String = bytes().toString(Charsets.UTF_8)

    fun bool(): Boolean = varint() != 0L

    fun skip(wire: Int) {
        when (wire) {
            0 -> varint()
            1 -> pos += 8
            2 -> bytes()
            5 -> pos += 4
            else -> throw IllegalArgumentException("unsupported wire type $wire")
        }
    }
}

private fun readMsg(r: Reader): RtFrame.RtMsg {
    var m = RtFrame.RtMsg()
    while (!r.eof()) {
        val tag = r.varint()
        val field = (tag ushr 3).toInt()
        val wire = (tag and 7).toInt()
        when (field) {
            1 -> m = m.copy(id = r.str())
            2 -> m = m.copy(from = r.str())
            3 -> m = m.copy(to = r.str())
            4 -> m = m.copy(body = r.str())
            5 -> m = m.copy(url = r.str())
            6 -> m = m.copy(thumbUrl = r.str())
            7 -> m = m.copy(spoiler = r.bool())
            8 -> m = m.copy(edited = r.bool())
            9 -> m = m.copy(createdAtMs = r.varint())
            10 -> m = m.copy(clientId = r.str())
            11 -> m = m.copy(durationMs = r.varint())
            13 -> m = m.copy(room = r.str())
            else -> if (wire != 0) { /* unknown field 12 reactions[] — skip */ r.skip(wire) }
        }
    }
    return m
}

/** Decode one binary ServerFrame. Null on truncated/garbage input. */
internal fun decodeServerFrame(bytes: ByteArray): RtFrame {
    val r = Reader(bytes)
    while (!r.eof()) {
        val tag = r.varint()
        val field = (tag ushr 3).toInt()
        val wire = (tag and 7).toInt()
        if (wire != 2) {
            r.skip(wire)
            continue
        }
        val sub = Reader(r.bytes())
        return when (field) {
            1 -> {
                // Connected: server_time_ms=1, missed=2, resumed=3, unread_total=4.
                var serverTimeMs = 0L
                val missed = ArrayList<RtFrame.RtMsg>()
                var resumed = false
                var unreadTotal = 0
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 0) serverTimeMs = sub.varint()
                    else if (f == 2 && w == 2) missed.add(readMsg(Reader(sub.bytes())))
                    else if (f == 3 && w == 0) resumed = sub.bool()
                    else if (f == 4 && w == 0) unreadTotal = sub.varint().toInt()
                    else sub.skip(w)
                }
                RtFrame.Connected(serverTimeMs, missed, resumed, unreadTotal)
            }
            2 -> RtFrame.Msg(readMsg(sub))
            3 -> {
                var from = ""
                var room = ""
                var action = 0
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 2) from = sub.str()
                    else if (f == 2 && w == 2) room = sub.str()
                    else if (f == 3 && w == 0) action = sub.varint().toInt()
                    else sub.skip(w)
                }
                RtFrame.Typing(from, room, action)
            }
            4 -> {
                var user = ""
                var online = false
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 2) user = sub.str()
                    else if (f == 2 && w == 0) online = sub.bool()
                    else sub.skip(w)
                }
                RtFrame.Presence(user, online)
            }
            5 -> {
                var by = ""
                var upToId = ""
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 2) by = sub.str()
                    else if (f == 2 && w == 2) upToId = sub.str()
                    else sub.skip(w)
                }
                RtFrame.Read(by, upToId)
            }
            6 -> {
                var reqId = ""
                var clientId = ""
                var msg: RtFrame.RtMsg? = null
                var deduped = false
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 2) reqId = sub.str()
                    else if (f == 2 && w == 2) clientId = sub.str()
                    else if (f == 3 && w == 2) msg = readMsg(Reader(sub.bytes()))
                    else if (f == 4 && w == 0) deduped = sub.bool()
                    else sub.skip(w)
                }
                RtFrame.SendAck(reqId, clientId, msg, deduped)
            }
            8 -> {
                var serverTimeMs = 0L
                while (!sub.eof()) {
                    val t = sub.varint()
                    if ((t ushr 3).toInt() == 1 && (t and 7).toInt() == 0) serverTimeMs = sub.varint()
                    else sub.skip((t and 7).toInt())
                }
                RtFrame.Pong(serverTimeMs)
            }
            9 -> {
                var code = 0
                var message = ""
                var retryable = false
                var reqId = ""
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 0) code = sub.varint().toInt()
                    else if (f == 2 && w == 2) message = sub.str()
                    else if (f == 3 && w == 0) retryable = sub.bool()
                    else if (f == 4 && w == 2) reqId = sub.str()
                    else sub.skip(w)
                }
                RtFrame.RtError(code, message, retryable, reqId)
            }
            14 -> {
                var messageId = ""
                var from = ""
                var room = ""
                val reactions = ArrayList<RtFrame.RtReactionItem>()
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 2) messageId = sub.str()
                    else if (f == 2 && w == 2) from = sub.str()
                    else if (f == 3 && w == 2) {
                        val rr = Reader(sub.bytes())
                        var emoji = ""
                        var count = 0
                        var chosen = false
                        while (!rr.eof()) {
                            val t2 = rr.varint()
                            val f2 = (t2 ushr 3).toInt()
                            val w2 = (t2 and 7).toInt()
                            if (f2 == 1 && w2 == 2) emoji = rr.str()
                            else if (f2 == 2 && w2 == 0) count = rr.varint().toInt()
                            else if (f2 == 3 && w2 == 0) chosen = rr.bool()
                            else rr.skip(w2)
                        }
                        reactions.add(RtFrame.RtReactionItem(emoji, count, chosen))
                    } else if (f == 4 && w == 2) room = sub.str()
                    else sub.skip(w)
                }
                RtFrame.Reactions(messageId, from, room, reactions)
            }
            10 -> {
                var room = ""
                val members = ArrayList<RtFrame.VoiceMemberView>()
                while (!sub.eof()) {
                    val t = sub.varint()
                    val f = (t ushr 3).toInt()
                    val w = (t and 7).toInt()
                    if (f == 1 && w == 2) room = sub.str()
                    else if (f == 2 && w == 2) {
                        val mr = Reader(sub.bytes())
                        var user = ""
                        var muted = true
                        var role = 0
                        var speaking = false
                        while (!mr.eof()) {
                            val t2 = mr.varint()
                            val f2 = (t2 ushr 3).toInt()
                            val w2 = (t2 and 7).toInt()
                            if (f2 == 1 && w2 == 2) user = mr.str()
                            else if (f2 == 2 && w2 == 0) muted = mr.bool()
                            else if (f2 == 6 && w2 == 0) role = mr.varint().toInt()
                            else if (f2 == 8 && w2 == 0) speaking = mr.bool()
                            else mr.skip(w2)
                        }
                        members.add(RtFrame.VoiceMemberView(user, muted, role, speaking))
                    } else sub.skip(w)
                }
                RtFrame.Voice(room, members)
            }
            else -> RtFrame.Unknown(field)
        }
    }
    throw IllegalArgumentException("empty frame")
}
