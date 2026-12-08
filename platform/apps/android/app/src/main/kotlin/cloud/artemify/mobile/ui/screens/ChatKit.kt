package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialMessage
import cloud.artemify.mobile.data.parseIso
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.math.abs

internal const val POLL_MS = 4000L
internal const val TYPING_MS = 2000L

internal val Danger = Color(0xFFFF595A)

// ── Theme system: two curated sets, picked by the system dark mode ───────
internal data class ChatUiTheme(
    val dark: Boolean,
    val wall: Color,
    val doodle: Color,
    val ink: Color,
    val inkSoft: Color,
    val panel: Color,
    val peerBubble: Color,
    val peerText: Color,
    val mineBubble: Color,
    val mineText: Color,
    val hairline: Color,
    val sendDisc: Color,
    val sendIcon: Color,
)

internal val ChatLight = ChatUiTheme(
    dark = false,
    wall = Color(0xFFFFFFFF),   // user fix: messages page fully white in light mode
    doodle = Color(0xFFFF6600), // tile doodle_light.png carries the 0.28 opacity
    ink = Color(0xFF17181B),
    inkSoft = Color(0xFF8A9095),
    panel = Color(0xFFFFFFFF),
    peerBubble = Color(0xFFFFFFFF),
    peerText = Color(0xFF17181B),
    mineBubble = Color(0xFF1E1F22),
    mineText = Color(0xFFFFFFFF),
    hairline = Color(0xFFE4E4E7),
    sendDisc = Color(0xFF18181B),   // web light --color-composer-button
    sendIcon = Color(0xFFFAFAFA),
)

internal val ChatDark = ChatUiTheme(
    dark = true,
    wall = Color(0xFF000000),   // web DEFAULT_WALLPAPER_DARK
    doodle = Color(0xFFFFFFFF), // tile doodle_dark.png carries the 0.20 opacity
    ink = Color(0xFFFAFAFA),
    inkSoft = Color(0xFF9A9AA0),
    panel = Color(0xFF17171A),  // web dark chrome + incoming bubble
    peerBubble = Color(0xFF17171A),
    peerText = Color(0xFFFAFAFA),
    mineBubble = Color(0xFF0F0F11),
    mineText = Color(0xFFFFFFFF),
    hairline = Color(0xFF232327),
    sendDisc = Color(0xFFFAFAFA),   // web dark --color-composer-button
    sendIcon = Color(0xFF18181B),
)

internal fun chatTheme(dark: Boolean): ChatUiTheme = if (dark) ChatDark else ChatLight

/** Quick reaction row (web QUICK_REACTIONS order). */
internal val QUICK_REACTIONS = listOf("❤️", "👍", "🔥", "🎉", "😁", "😮", "😢")

/** Expanded reaction grid ("More reactions" chevron). */
internal val MORE_REACTIONS = listOf(
    "😂", "🥰", "😎", "🤔", "😱", "🤩", "😭", "🤯",
    "🫶", "🙌", "👻", "🤖", "💯", "⚡", "🍌", "☕",
    "🍿", "🎮", "🛡️", "🚀", "🙌", "🔥", "🤝", "🎉",
)

/** Draft persistence between list rows and the open chat (web parity). */
object ChatDrafts {
    private const val PREFIX = "dm_draft_"

    fun get(context: android.content.Context, username: String): String =
        context.getSharedPreferences("arta_ui", android.content.Context.MODE_PRIVATE)
            .getString(PREFIX + username, null).orEmpty()

    fun set(context: android.content.Context, username: String, value: String) {
        context.getSharedPreferences("arta_ui", android.content.Context.MODE_PRIVATE)
            .edit().putString(PREFIX + username, value).apply()
    }
}

internal fun clockOf(iso: String): String {
    val time = parseIso(iso) ?: return ""
    return DateTimeFormatter
        .ofPattern("h:mm a")
        .format(Instant.ofEpochMilli(time).atZone(ZoneId.systemDefault()))
        .lowercase()
}

/** Date chip: Today / Yesterday / localized date (+ year when not current). */
internal fun dayOf(iso: String): String {
    val time = parseIso(iso) ?: return ""
    val zone = ZoneId.systemDefault()
    val date = Instant.ofEpochMilli(time).atZone(zone).toLocalDate()
    val today = java.time.LocalDate.now(zone)
    return when {
        date == today -> "Today"
        date == today.minusDays(1) -> "Yesterday"
        date.year == today.year -> date.format(DateTimeFormatter.ofPattern("MMM d"))
        else -> date.format(DateTimeFormatter.ofPattern("MMM d, yyyy"))
    }
}

internal fun dayKey(iso: String): String {
    val time = parseIso(iso) ?: return "unknown"
    return Instant.ofEpochMilli(time).atZone(ZoneId.systemDefault()).toLocalDate().toString()
}

internal fun groupedWith(previousIso: String, currentIso: String, toleranceMs: Long = 900_000L): Boolean {
    val previous = parseIso(previousIso)
    val current = parseIso(currentIso)
    if (previous == null || current == null) return false
    return kotlin.math.abs(previous - current) <= toleranceMs
}

/** Pinned bar preview collapses markdown to one line (web pinnedPreview). */
internal fun pinnedPreview(body: String): String {
    var text = body.split("\n").firstOrNull { it.isNotBlank() }?.trim().orEmpty()
    text = Regex("```[\\s\\S]*?```").replace(text) { match ->
        match.value.lines().drop(1).firstOrNull()?.trim().takeIf { it?.isNotEmpty() == true } ?: "Code"
    }
    text = text
        .replace(Regex("`([^`\\n]+)`"), "$1")
        .replace(Regex("^#{1,3}\\s+"), "")
        .replace(Regex("\\*\\*?([^*]+)\\*\\*?"), "$1")
        .replace(Regex("~~([^~]+)~~"), "$1")
        .replace(Regex("_([^_\\n]+)_"), "$1")
        .replace(Regex("!\\[([^\\]]+)\\]\\([^)]*\\)"), "$1")
    return text.take(140) + if (text.length > 140) "…" else ""
}

/** One-line reply excerpt: strips inherited quote chains (web replyExcerpt). */
internal fun replyExcerpt(message: SocialMessage): String {
    if (!message.url.isNullOrEmpty()) return "Photo"
    val own = message.body.replace(Regex("^(?:>[^\\n]*\\n?)+"), "").trim()
    val one = (own.ifEmpty { message.body }).replace(Regex("\\s+"), " ").trim()
    if (own.isEmpty() || one.isEmpty()) return "Message"
    return if (one.length > 120) one.take(120) + "…" else one
}

/** Split a rendered body into quote lines ("by" + excerpt) and the rest. */
internal data class QuoteBlock(val by: String, val excerpt: String)

internal fun splitQuote(body: String): Pair<QuoteBlock?, String> {
    val lines = body.split("\n")
    var index = 0
    while (index < lines.size && lines[index].trimStart().startsWith(">")) index++
    if (index == 0) return null to body
    val quoted = lines.take(index)
        .map { it.trim().removePrefix(">").trim() }
        .filter { it.isNotEmpty() }
    if (quoted.isEmpty()) return null to body
    val by = quoted.first()
    val excerpt = quoted.drop(1).joinToString(" ").ifEmpty { "Message" }
    val rest = lines.drop(index).joinToString("\n").trim()
    return QuoteBlock(by = by, excerpt = excerpt) to rest
}

/** Chrono-order rows: messages (with grouping flag) + date chips + unread divider. */
















