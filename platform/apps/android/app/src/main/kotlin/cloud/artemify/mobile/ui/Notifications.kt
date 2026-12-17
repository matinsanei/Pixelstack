package cloud.artemify.mobile.ui

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import cloud.artemify.mobile.MainActivity
import cloud.artemify.mobile.R
import cloud.artemify.mobile.data.RoomEntry
import cloud.artemify.mobile.data.RtFrame
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow

/**
 * App-visible state the notification relay needs in order to stay quiet while
 * the user is already looking at the conversation.
 */
object AppPresence {
    @Volatile var foreground: Boolean = false

    /** Thread currently on screen: DM username, or "g:slug"/"c:slug". */
    @Volatile var activeChat: String? = null
}

/** Notification tap routing — consumed by AppShell once it is composed. */
object NavBus {
    sealed interface Target {
        data class Chat(val room: String) : Target
        data object Inbox : Target
    }

    val open = MutableSharedFlow<Target>(extraBufferCapacity = 4)

    /** Parked target for a cold start, where the flow has no collector yet. */
    @Volatile private var pending: Target? = null

    fun offer(target: Target) {
        pending = target
        open.tryEmit(target)
    }

    fun consume(): Target? = pending.also { pending = null }

    /** Read Intent extras from a notification tap. */
    fun offerIntent(chat: String?, inbox: Boolean) {
        when {
            !chat.isNullOrBlank() -> offer(Target.Chat(chat))
            inbox -> offer(Target.Inbox)
        }
    }
}

/**
 * Single source of truth for the master notification switch. The feed bell and
 * the settings row read/write the same flow, so turning either off stops the
 * background socket and clears every delivered notification.
 */
object NotifSettings {
    val enabled = MutableStateFlow(true)

    fun init(context: Context) {
        enabled.value = backgroundNotificationsEnabled(context)
    }

    fun set(context: Context, value: Boolean) {
        if (enabled.value == value) return
        enabled.value = value
        setBackgroundNotifications(context, value)
        if (value) {
            cloud.artemify.mobile.RtService.start(context)
        } else {
            cloud.artemify.mobile.RtService.stop(context)
            NotificationCenter.reset(context)
        }
    }
}

/**
 * NotificationCenter — Native-style per-conversation notifications.
 *
 * One socket feeds both the chat screens and the background service, so a
 * message arrives exactly once. Each DM / room gets its own MessagingStyle
 * notification under a single summary; taps deep-link into the thread.
 */
object NotificationCenter {
    const val EXTRA_OPEN_CHAT = "arta_open_chat"
    const val EXTRA_OPEN_INBOX = "arta_open_inbox"

    const val SERVICE_NOTIFICATION_ID = 0x415254

    private const val CH_MESSAGES = "arta_messages"
    private const val CH_GROUPS = "arta_groups"
    private const val CH_SERVICE = "arta_service"
    private const val GROUP_CHAT = "arta_chat"
    private const val SUMMARY_ID = 0x415253
    private const val MAX_HISTORY = 6

    /** Signed-in username, refreshed by the service from the API. */
    @Volatile var selfUsername: String = ""

    private var largeIconCache: Bitmap? = null

    private fun largeIcon(context: Context): Bitmap? {
        largeIconCache?.let { return it }
        return runCatching {
            BitmapFactory.decodeResource(context.resources, R.drawable.app_logo)
        }.getOrNull()?.also { largeIconCache = it }
    }

    private data class Thread(
        var title: String = "",
        var preview: String = "",
        var count: Int = 0,
        var at: Long = 0L,
        var history: MutableList<NotificationCompat.MessagingStyle.Message> = mutableListOf(),
    )

    private val threads = LinkedHashMap<String, Thread>()

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java) ?: return
        manager.createNotificationChannel(
            NotificationChannel(CH_MESSAGES, "Direct messages", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Private conversations"
                enableVibration(true)
            },
        )
        manager.createNotificationChannel(
            NotificationChannel(CH_GROUPS, "Groups and channels", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Group and channel activity"
            },
        )
        manager.createNotificationChannel(
            NotificationChannel(CH_SERVICE, "Background sync", NotificationManager.IMPORTANCE_MIN).apply {
                description = "Keeps message delivery active while Artemify is in the background"
                setShowBadge(false)
                enableVibration(false)
                setSound(null, null)
                lockscreenVisibility = Notification.VISIBILITY_SECRET
            },
        )
    }

    /** The low, silent, background row that keeps the delivery channel alive. */
    fun serviceNotification(context: Context, connected: Boolean): Notification =
        NotificationCompat.Builder(context, CH_SERVICE)
            .setSmallIcon(R.drawable.ic_stat_arta)
            .setContentTitle("Artemify")
            .setContentText("Background message sync")
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setSilent(true)
            .setOngoing(true)
            .setShowWhen(false)
            .setVisibility(NotificationCompat.VISIBILITY_SECRET)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_DEFERRED)
            .setContentIntent(activityIntent(context, null))
            .build()

    fun onMessage(
        context: Context,
        msg: RtFrame.RtMsg,
        muted: Set<String>,
        rooms: List<RoomEntry>,
    ) {
        val self = selfUsername
        if (msg.from.isNotEmpty() && msg.from == self) return
        val isRoom = msg.room.isNotEmpty()
        val target = if (isRoom) msg.room else msg.from
        if (target.isEmpty()) return
        if (AppPresence.foreground && AppPresence.activeChat == target) return

        val shortSlug = target.removePrefix("g:").removePrefix("c:")
        if (muted.isNotEmpty()) {
            if (isRoom && (muted.contains(target) || muted.contains(shortSlug))) return
            if (!isRoom && (muted.contains(msg.from) || muted.contains(target))) return
        }

        val title = if (isRoom) {
            val entry = rooms.firstOrNull {
                it.room == target || it.room == shortSlug || target.endsWith(":" + it.room)
            }
            entry?.name?.ifBlank { null }
                ?: if (target.startsWith("c:")) "Channel" else "Group"
        } else {
            "@" + msg.from
        }
        val text = preview(msg)
        val now = if (msg.createdAtMs > 0) msg.createdAtMs else System.currentTimeMillis()
        val id = target.hashCode() and 0x7fffffff
        val person = Person.Builder().setName(title).build()

        val (historySnapshot, countSnapshot) = synchronized(threads) {
            val thread = threads.getOrPut(target) { Thread() }
            thread.title = title
            thread.preview = text
            thread.count += 1
            thread.at = now
            thread.history.add(NotificationCompat.MessagingStyle.Message(text, now, person))
            while (thread.history.size > MAX_HISTORY) thread.history.removeAt(0)
            thread.history.toList() to thread.count
        }

        val style = NotificationCompat.MessagingStyle(Person.Builder().setName("You").build())
        if (isRoom) style.setConversationTitle(title)
        historySnapshot.forEach { style.addMessage(it) }
        val builder = NotificationCompat.Builder(context, if (isRoom) CH_GROUPS else CH_MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_arta)
            .also { b -> largeIcon(context)?.let { b.setLargeIcon(it) } }
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setWhen(now)
            .setShowWhen(true)
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .setNumber(countSnapshot)
            .setGroup(GROUP_CHAT)
            .setContentIntent(activityIntent(context, target))

        post(context, id, builder.build())
        postSummary(context)
    }

    /** Called when a thread is opened — the row has been read. */
    fun dismiss(context: Context, target: String) {
        val id = target.hashCode() and 0x7fffffff
        runCatching { NotificationManagerCompat.from(context).cancel(id) }
        val remaining = synchronized(threads) {
            threads.remove(target)
            threads.size
        }
        if (remaining > 0) postSummary(context) else cancelSummary(context)
    }

    fun reset(context: Context) {
        synchronized(threads) {
            threads.keys.toList().forEach { target ->
                runCatching {
                    NotificationManagerCompat.from(context).cancel(target.hashCode() and 0x7fffffff)
                }
            }
            threads.clear()
        }
        cancelSummary(context)
    }

    private fun post(context: Context, id: Int, notification: Notification) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return
        runCatching { NotificationManagerCompat.from(context).notify(id, notification) }
    }

    private fun postSummary(context: Context) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return
        val snapshot = synchronized(threads) {
            threads.values.map { Triple(it.title, it.preview, it.count) }
        }
        if (snapshot.isEmpty()) return
        val lines = snapshot.takeLast(5).map { (title, preview, _) -> "$title: $preview" }
        val total = snapshot.sumOf { it.third }
        val style = NotificationCompat.InboxStyle()
            .setBigContentTitle("Artemify")
            .setSummaryText("$total new message${if (total == 1) "" else "s"}")
        lines.forEach { style.addLine(it) }
        val summary = NotificationCompat.Builder(context, CH_MESSAGES)
            .setSmallIcon(R.drawable.ic_stat_arta)
            .setContentTitle("Artemify")
            .setContentText("$total new message${if (total == 1) "" else "s"}")
            .setStyle(style)
            .setGroup(GROUP_CHAT)
            .setGroupSummary(true)
            .setAutoCancel(true)
            .setNumber(total)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(activityIntent(context, null, openInbox = true))
            .build()
        post(context, SUMMARY_ID, summary)
    }

    private fun cancelSummary(context: Context) {
        runCatching { NotificationManagerCompat.from(context).cancel(SUMMARY_ID) }
    }

    private fun activityIntent(
        context: Context,
        target: String?,
        openInbox: Boolean = false,
    ): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (target != null) putExtra(EXTRA_OPEN_CHAT, target)
            if (openInbox) putExtra(EXTRA_OPEN_INBOX, true)
        }
        val code = (target?.hashCode() ?: SUMMARY_ID) and 0x7fffffff
        return PendingIntent.getActivity(
            context,
            code,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    fun sendTest(context: Context) {
        ensureChannels(context)
        val testMsg = RtFrame.RtMsg(
            from = "Artemify",
            to = "me",
            body = "This is a test notification! Audio, vibration, and channels are active.",
        )
        onMessage(context, testMsg, emptySet(), emptyList())
    }

    private fun preview(msg: RtFrame.RtMsg): String {
        val body = msg.body.trim()
        if (body.isNotEmpty()) return if (body.length > 160) body.take(157) + "…" else body
        if (msg.durationMs > 0) return "Voice message"
        if (msg.url.isNotEmpty()) return if (msg.thumbUrl.isNotEmpty()) "Photo" else "Attachment"
        return "New message"
    }
}
