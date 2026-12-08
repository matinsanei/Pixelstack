package cloud.artemify.mobile.ui

import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.items
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.io.File

internal fun encPipe(v: String): String = v.replace("|", "/")
internal fun encodePollBody(question: String, options: List<String>): String =
    ":poll:" + encPipe(question) + "|" + options.joinToString("|") { encPipe(it) }
internal fun encodeChecklistBody(title: String, items: List<String>): String =
    ":check:" + encPipe(title) + "|" + items.joinToString("|") { encPipe(it) }
internal fun encodeDateBody(iso: String, title: String): String =
    ":date:" + iso + "|" + encPipe(title)
internal fun encodeArticleBody(url: String, title: String, desc: String): String =
    ":article:" + encPipe(url) + "|" + encPipe(title) + "|" + encPipe(desc)
internal fun encodeAudioBody(title: String, performer: String): String =
    ":audio:" + encPipe(title) + "|" + encPipe(performer)
internal fun encodeFileBody(name: String): String =
    ":file:" + encPipe(name).take(120) + "|"

/* Body decoders for the six special-composition kinds. */
internal sealed class SpecialBody {
    data class Poll(val question: String, val options: List<String>) : SpecialBody()
    data class Check(val title: String, val items: List<String>, val done: List<Boolean>) : SpecialBody()
    data class Date(val iso: String, val title: String) : SpecialBody()
    data class Article(val url: String, val title: String, val desc: String) : SpecialBody()
    data class Audio(val title: String, val performer: String) : SpecialBody()
    data class File(val name: String) : SpecialBody()
}

internal fun decodeSpecialBody(b: String): SpecialBody? {
    val t = b.trim()
    return when {
        t.startsWith(":poll:") -> {
            val parts = t.removePrefix(":poll:").split("|")
            if (parts.size >= 2 && parts[0].isNotBlank()) SpecialBody.Poll(parts[0], parts.drop(1).filter { it.isNotBlank() }) else null
        }
        t.startsWith(":check:") -> {
            val parts = t.removePrefix(":check:").split("|")
            if (parts.size >= 2 && parts[0].isNotBlank()) {
                val items = parts.drop(1).filter { it.isNotBlank() }
                SpecialBody.Check(parts[0], items.map { it.removePrefix("*") }, items.map { it.startsWith("*") })
            } else null
        }
        t.startsWith(":date:") -> {
            val parts = t.removePrefix(":date:").split("|", limit = 2)
            if (parts.size == 2 && parts[0].isNotBlank()) SpecialBody.Date(parts[0], parts[1]) else null
        }
        t.startsWith(":article:") -> {
            val parts = t.removePrefix(":article:").split("|", limit = 3)
            if (parts.size >= 2 && parts[0].isNotBlank()) {
                SpecialBody.Article(parts[0], parts.getOrNull(1) ?: "", parts.getOrNull(2) ?: "")
            } else null
        }
        t.startsWith(":audio:") -> {
            val raw = t.removePrefix(":audio:").removeSuffix(":")
            val parts = raw.split("|", limit = 3)
            val title = parts.getOrNull(0)?.ifBlank { "Voice Note" } ?: "Voice Note"
            val perf = parts.getOrNull(1) ?: ""
            SpecialBody.Audio(title, perf)
        }
        t.startsWith(":file:") -> {
            val name = t.removePrefix(":file:").split("|", limit = 2).firstOrNull() ?: ""
            if (name.isNotBlank()) SpecialBody.File(name) else null
        }
        else -> null
    }
}

internal fun bigEmojiSegments(text: String): List<String> {
    val trimmed = text.trim()
    if (trimmed.isEmpty() || trimmed.length > 64) return emptyList()
    val cps: List<Int> = trimmed.codePoints().toArray().toList()
    val emoji = { cp: Int ->
        cp == 0x200D || cp == 0xFE0F || cp == 0x20E3 || cp in 0x1F3FB..0x1F3FF ||
        // Extended_Pictographic (web parity): smileys 1F600..1F64F were missing here,
        // which is why faces fell back to plain text while hearts/stars animated.
        cp in 0x1F000..0x1FAFF ||
        cp in 0x2190..0x21FF ||
        cp in 0x2300..0x23FF ||
        cp in 0x25A0..0x25FF ||
        cp in 0x2600..0x27BF ||
        cp in 0x2934..0x2935 ||
        cp in 0x2B00..0x2BFF ||
        cp == 0x00A9 || cp == 0x00AE || cp == 0x2122 ||
        cp == 0x3030 || cp == 0x303D || cp == 0x3297 || cp == 0x3299
    }
    val clusters = mutableListOf<String>()
    val current = StringBuilder()
    var open = false
    for (cp in cps) {
        val isModifier = cp == 0xFE0F || cp == 0x200D || cp in 0x1F3FB..0x1F3FF  || cp == 0x20E3
        if (isModifier && current.isNotEmpty()) {
            current.appendCodePoint(cp)
            if (cp == 0x200D) open = true
            continue
        }
        if (!emoji(cp)) return emptyList()
        if (current.isNotEmpty() && !open) {
            clusters.add(current.toString())
            current.setLength(0)
        }
        current.appendCodePoint(cp)
        open = false
    }
    if (current.isNotEmpty()) clusters.add(current.toString())
    return if (clusters.isEmpty() || clusters.size > 3) emptyList() else clusters
}

















