package cloud.artemify.mobile.ui

import android.util.LruCache
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.TextUnit
import kotlin.random.Random

// ── Pre-compiled regex singletons (avoids per-char compilation overhead) ──
private val TABLE_SEP_REGEX = Regex("""^:?-{3,}:?$""")
private val HR_REGEX = Regex("""^(?:-{3,}|\*{3,}|_{3,})$""")
private val HEADING_REGEX = Regex("""^(#{1,6})\s+(.+?)\s*#*$""")
private val TASK_REGEX = Regex("""^[-*]\s+\[([ xX])]\s+(.*)$""")
private val UL_STARTS_TASK_REGEX = Regex("""^[-*]\s+\[""")
private val UL_REGEX = Regex("""^[-*]\s+(.*)$""")
private val OL_REGEX = Regex("""^(\d{1,3})[.)]\s+(.*)$""")
private val FENCE_LANG_REGEX = Regex("""^[A-Za-z0-9+#._-]+$""")
private val LEADING_TRAILING_NL_REGEX = Regex("""^\n|\n$""")
private val LABELLED_LINK_REGEX = Regex("""^\[([^\]\n]{1,200})]\((https?://[^\s)\n]{1,2000}|www\.[^\s)\n]{1,2000})\)""")
private val BARE_URL_REGEX = Regex("""^(https?://[^\s<>"')\]]+|www\.[^\s<>"')\]]+)""")
private val MENTION_REGEX = Regex("""^@([a-z0-9_]{3,32})""", RegexOption.IGNORE_CASE)
private val HASHTAG_REGEX = Regex("""^#([\p{L}\p{N}_]{1,64})""")

private val PLAIN_CODE_FENCE_REGEX = Regex("""```[\s\S]*?```""")
private val PLAIN_CODE_INLINE_REGEX = Regex("""`([^`\n]+)`""")
private val PLAIN_HEADING_REGEX = Regex("""^#{1,3}\s+""", RegexOption.MULTILINE)
private val PLAIN_BOLD_REGEX = Regex("""\*\*?([^*]+)\*\*?""")
private val PLAIN_STRIKE_REGEX = Regex("""~~([^~]+)~~""")
private val PLAIN_ITALIC_REGEX = Regex("""_([^_\n]+)_""")
private val PLAIN_SPOILER_REGEX = Regex("""\|\|([^|]+)\|\|""")
private val PLAIN_QUOTE_REGEX = Regex("""^>\s?""", RegexOption.MULTILINE)
private val PLAIN_TABLE_REGEX = Regex("""^\s*\|.*\|\s*$""", RegexOption.MULTILINE)
private val PLAIN_LINK_REGEX = Regex("""!?\[([^\]]+)\]\([^)]*\)""")
private val PLAIN_UL_REGEX = Regex("""^\s*[-*+]\s+""", RegexOption.MULTILINE)
private val PLAIN_OL_REGEX = Regex("""^\s*\d+[-.)]\s+""", RegexOption.MULTILINE)
private val PLAIN_WHITESPACE_REGEX = Regex("""\s+""")

private val mdInlineCache = LruCache<String, AnnotatedString>(400)

/**
 * Web message-body parity (features/social/message-body.tsx + entities.ts).
 * Inline: **bold**, __italic__, ~~strike~~, `code`, ||spoiler||,
 * [label](href), bare URLs, @mentions, #hashtags. Blocks: ```fences```,
 * "> " quotes, #/##/### headings, task lists, ul/ol, rules, paragraphs.
 * *italic* and _italic_ with word-boundary guards. Tables render as
 * gridded blocks (bold header row, hairline separators, horizontal
 * scroll when wide).
 */

sealed class MdBlock {
    data class Para(val text: String) : MdBlock()
    data class Fence(val value: String, val lang: String) : MdBlock()
    data class Quote(val lines: List<String>) : MdBlock()
    data class Heading(val level: Int, val text: String) : MdBlock()
    data class Items(val ordinalStart: Int, val rows: List<MdItem>) : MdBlock()
    data object Rule : MdBlock()
    data class Table(val header: List<String>, val rows: List<List<String>>) : MdBlock()
}

/** Splits a pipe-delimited row into cells; null when not a table row. */
private fun cellsOf(line: String): List<String>? {
    if (!line.startsWith("|") || !line.endsWith("|") || line.length < 3) return null
    return line.substring(1, line.length - 1).split("|").map { it.trim() }
}

private fun isTableSep(cells: List<String>): Boolean =
    cells.isNotEmpty() && cells.all { TABLE_SEP_REGEX.matches(it) }

data class MdItem(val text: String, val done: Boolean?, val ordinal: Int?)

private fun isHr(line: String): Boolean = HR_REGEX.matches(line)

private fun headingOf(line: String): Pair<Int, String>? {
    val m = HEADING_REGEX.find(line) ?: return null
    val level = m.groupValues[1].length
    if (level > 3) return null
    return level to m.groupValues[2]
}

private fun taskOf(line: String): Pair<Boolean, String>? {
    val m = TASK_REGEX.find(line) ?: return null
    return (m.groupValues[1] == "x" || m.groupValues[1] == "X") to m.groupValues[2]
}

private fun ulOf(line: String): String? {
    if (UL_STARTS_TASK_REGEX.containsMatchIn(line)) return null
    val m = UL_REGEX.find(line) ?: return null
    return m.groupValues[1]
}

private fun olOf(line: String): Pair<Int, String>? {
    val m = OL_REGEX.find(line) ?: return null
    return (m.groupValues[1].toIntOrNull() ?: 1) to m.groupValues[2]
}

fun parseMdBlocks(text: String): List<MdBlock> {
    val out = ArrayList<MdBlock>()
    // Pass 1: factor out fenced code first so its content can never parse
    // as lists/headings (web order parity).
    val segments = text.split("```")
    val open = ArrayList<String>()
    segments.forEachIndexed { idx, seg ->
        if (idx % 2 == 1) {
            var value = seg.replace(LEADING_TRAILING_NL_REGEX, "")
            var lang = ""
            val nl = value.indexOf('\n')
            if (nl > 0 && nl <= 16 && FENCE_LANG_REGEX.matches(value.substring(0, nl))) {
                lang = value.substring(0, nl)
                value = value.substring(nl + 1)
            }
            out.add(MdBlock.Fence(value, lang))
        } else {
            open.add(seg)
        }
    }
    // Pass 2: line-block parse each open segment.
    open.forEach { seg ->
        val lines = seg.split("\n").map { it.trim() }
        var i = 0
        while (i < lines.size) {
            val line = lines[i]
            if (line.isEmpty()) { i += 1; continue }
            if (line.startsWith("> ") || line == ">") {
                val quote = ArrayList<String>()
                while (i < lines.size && (lines[i].startsWith("> ") || lines[i] == ">")) {
                    quote.add(lines[i].removePrefix("> "))
                    i += 1
                }
                out.add(MdBlock.Quote(quote))
                continue
            }
            if (isHr(line)) { out.add(MdBlock.Rule); i += 1; continue }
            val head = headingOf(line)
            if (head != null) { out.add(MdBlock.Heading(head.first, head.second)); i += 1; continue }
            val task = taskOf(line)
            if (task != null) {
                val rows = ArrayList<MdItem>()
                rows.add(MdItem(task.second, task.first, null))
                i += 1
                while (i < lines.size) {
                    val t2 = taskOf(lines[i])
                    val u2 = if (t2 == null) ulOf(lines[i]) else null
                    if (t2 == null && u2 == null) break
                    rows.add(if (t2 != null) MdItem(t2.second, t2.first, null) else MdItem(u2 ?: "", null, null))
                    i += 1
                }
                out.add(MdBlock.Items(0, rows))
                continue
            }
            val cells = cellsOf(line)
            if (cells != null && i + 1 < lines.size && !isTableSep(cells)) {
                val sep = cellsOf(lines[i + 1])
                if (sep != null && isTableSep(sep)) {
                    val rows = ArrayList<List<String>>()
                    i += 2
                    while (i < lines.size) {
                        val c = cellsOf(lines[i]) ?: break
                        rows.add(c)
                        i += 1
                    }
                    out.add(MdBlock.Table(cells, rows))
                    continue
                }
            }
            val ul = ulOf(line)
            if (ul != null) {
                val rows = ArrayList<MdItem>()
                rows.add(MdItem(ul, null, null))
                i += 1
                while (i < lines.size) {
                    val t = taskOf(lines[i])?.second ?: ulOf(lines[i])
                    if (t == null) break
                    rows.add(MdItem(t, null, null))
                    i += 1
                }
                out.add(MdBlock.Items(0, rows))
                continue
            }
            val ol = olOf(line)
            if (ol != null) {
                val rows = ArrayList<MdItem>()
                rows.add(MdItem(ol.second, null, ol.first))
                i += 1
                while (i < lines.size) {
                    val t = olOf(lines[i])?.second ?: ulOf(lines[i])
                    if (t == null) break
                    rows.add(MdItem(t, null, null))
                    i += 1
                }
                out.add(MdBlock.Items(ol.first, rows))
                continue
            }
            // Paragraph: runs until a structural trigger or a blank line.
            val para = ArrayList<String>()
            while (i < lines.size) {
                val l2 = lines[i]
                if (l2.isEmpty() || l2.startsWith("> ") || l2 == ">" || isHr(l2) ||
                    headingOf(l2) != null || taskOf(l2) != null || ulOf(l2) != null || olOf(l2) != null ||
                    (cellsOf(l2) != null && i + 1 < lines.size && isTableSep(cellsOf(lines[i + 1]) ?: emptyList()))
                ) break
                para.add(l2)
                i += 1
            }
            if (para.isNotEmpty()) out.add(MdBlock.Para(para.joinToString("\n")))
        }
    }
    return out
}

/** Inline markdown to styled spans; cached in LRU and skips regex for non-matching chars. */
fun mdInline(text: String, ink: Color, accent: Color): AnnotatedString {
    val cacheKey = "${ink.value}:${accent.value}:$text"
    val cached = mdInlineCache.get(cacheKey)
    if (cached != null) return cached

    val result = buildAnnotatedString {
        var i = 0
        val n = text.length
        val monoBg = ink.copy(alpha = 0.14f)

        fun pushStr(style: SpanStyle, value: String) {
            pushStyle(style)
            append(value)
            pop()
        }

        while (i < n) {
            val ch = text[i]
            val rest = text.substring(i)
            val prev = if (i > 0) text[i - 1] else null

            if (ch == '`' && rest.startsWith("`")) {
                val end = rest.indexOf('`', 1)
                if (end > 1 && !rest.substring(1, end).contains('\n')) {
                    pushStr(SpanStyle(fontFamily = FontFamily.Monospace, background = monoBg), rest.substring(1, end))
                    i += end + 1
                    continue
                }
            }
            if (ch == '*' && rest.startsWith("**")) {
                val end = rest.indexOf("**", 2)
                if (end > 2) {
                    pushStr(SpanStyle(fontWeight = FontWeight.Bold), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            if (ch == '_' && rest.startsWith("__")) {
                val end = rest.indexOf("__", 2)
                if (end > 2) {
                    pushStr(SpanStyle(fontStyle = FontStyle.Italic), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            if (ch == '~' && rest.startsWith("~~")) {
                val end = rest.indexOf("~~", 2)
                if (end > 2) {
                    pushStr(SpanStyle(textDecoration = TextDecoration.LineThrough), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            if (ch == '|' && rest.startsWith("||")) {
                val end = rest.indexOf("||", 2)
                if (end > 2 && !rest.substring(2, end).contains('\n')) {
                    pushStr(SpanStyle(color = ink.copy(alpha = 0.28f), background = ink.copy(alpha = 0.12f)), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            val wbOpen = prev == null || prev.isWhitespace() || prev in "()<>[].,;:!?"
            if (ch == '*' && wbOpen) {
                val end = rest.indexOf('*', 1)
                if (end > 1 && !rest.substring(1, end).contains('\n')) {
                    pushStr(SpanStyle(fontStyle = FontStyle.Italic), rest.substring(1, end))
                    i += end + 1
                    continue
                }
            }
            if (ch == '_' && wbOpen) {
                val end = rest.indexOf('_', 1)
                val closeOk = end == n - 1 || (end < n && (text[end + 1].isWhitespace() || text[end + 1] in "()<>[].,;:!?"))
                if (end > 1 && !rest.substring(1, end).contains('\n') && closeOk) {
                    pushStr(SpanStyle(fontStyle = FontStyle.Italic), rest.substring(1, end))
                    i += end + 1
                    continue
                }
            }
            if (ch == '[') {
                val labelled = LABELLED_LINK_REGEX.find(rest)
                if (labelled != null) {
                    val href = labelled.groupValues[2].let { if (it.startsWith("http")) it else "https://" + it }
                    withLink(LinkAnnotation.Url(href, TextLinkStyles(SpanStyle(color = accent, fontWeight = FontWeight.SemiBold)))) {
                        append(labelled.groupValues[1])
                    }
                    i += labelled.value.length
                    continue
                }
            }
            if ((ch == 'h' || ch == 'w') && (prev == null || prev.isWhitespace() || prev in "<>()[]")) {
                val url = BARE_URL_REGEX.find(rest)
                if (url != null) {
                    val clean = url.value.trimEnd(',', '.', ';', ':', '!', '?')
                    val href = if (clean.startsWith("http") || clean.startsWith("www.")) {
                        if (clean.startsWith("http")) clean else "https://" + clean
                    } else clean
                    withLink(LinkAnnotation.Url(href, TextLinkStyles(SpanStyle(color = accent, textDecoration = TextDecoration.Underline)))) {
                        append(clean)
                    }
                    i += clean.length
                    continue
                }
            }
            if (ch == '@' && (prev == null || prev.isWhitespace())) {
                val mention = MENTION_REGEX.find(rest)
                if (mention != null) {
                    pushStr(SpanStyle(color = accent, fontWeight = FontWeight.Bold), mention.value)
                    i += mention.value.length
                    continue
                }
            }
            if (ch == '#' && (prev == null || prev.isWhitespace())) {
                val hashtag = HASHTAG_REGEX.find(rest)
                if (hashtag != null) {
                    pushStr(SpanStyle(color = accent, fontWeight = FontWeight.Bold), hashtag.value)
                    i += hashtag.value.length
                    continue
                }
            }
            append(ch)
            i += 1
        }
    }
    mdInlineCache.put(cacheKey, result)
    return result
}

/** Flat plain-text strip for one-line list previews (pinned-bar parity). */
fun mdPlain(text: String): String {
    var body = text.trim()
    body = body.replace(PLAIN_CODE_FENCE_REGEX) { m ->
        m.value.trim().lines().firstOrNull { it.isNotBlank() }.orEmpty().ifEmpty { "Code" }
    }
    body = body.replace(PLAIN_CODE_INLINE_REGEX, "$1")
    body = body.replace(PLAIN_HEADING_REGEX, "")
    body = body.replace(PLAIN_BOLD_REGEX, "$1")
    body = body.replace(PLAIN_STRIKE_REGEX, "$1")
    body = body.replace(PLAIN_ITALIC_REGEX, "$1")
    body = body.replace(PLAIN_SPOILER_REGEX, "$1")
    body = body.replace(PLAIN_QUOTE_REGEX, "")
    body = body.replace(PLAIN_TABLE_REGEX) { m ->
        val cs = m.value.trim().removePrefix("|").removeSuffix("|").split("|").map { it.trim() }
        if (cs.all { TABLE_SEP_REGEX.matches(it) }) "" else cs.filter { it.isNotEmpty() }.joinToString(", ")
    }
    body = body.replace(PLAIN_LINK_REGEX, "$1")
    body = body.replace(PLAIN_UL_REGEX, "")
    body = body.replace(PLAIN_OL_REGEX, "")
    body = body.replace(PLAIN_WHITESPACE_REGEX, " ")
    return body.trim()
}

/** True when the first strong letter runs right-to-left (Arabic/Persian/Hebrew). */
fun isRtlText(text: String): Boolean {
    for (ch in text) {
        if (ch.isWhitespace() || ch in "#*_~`>|-+0123456789.,:;!?()[]{}\"'/\\@") continue
        val code = ch.code
        if (code in 0x0600..0x06FF ||
            code in 0x0750..0x077F ||
            code in 0x08A0..0x08FF ||
            code in 0xFB50..0xFDFF ||
            code in 0xFE70..0xFEFF ||
            code in 0x0590..0x05FF
        ) {
            return true
        }
        if (ch.isLetter()) {
            return false
        }
    }
    return false
}

@Composable
fun MdMessageBody(
    text: String,
    ink: Color,
    accent: Color,
    modifier: Modifier = Modifier,
    fillMaxWidth: Boolean = false,
) {
    // Persian-first paragraphs flow right-to-left (chat + feed parity).
    val rtl = remember(text) { isRtlText(text) }
    CompositionLocalProvider(
        LocalLayoutDirection provides if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr,
    ) {
        MdMessageBodyCore(text, ink, accent, modifier, rtl, fillMaxWidth)
    }
}

@Composable
private fun MdMessageBodyCore(
    text: String,
    ink: Color,
    accent: Color,
    modifier: Modifier = Modifier,
    isRtl: Boolean = false,
    fillMaxWidth: Boolean = false,
) {
    val blocks = remember(text) { parseMdBlocks(text) }
    Column(
        verticalArrangement = Arrangement.spacedBy(3.dp),
        horizontalAlignment = Alignment.Start,
        modifier = if (fillMaxWidth) modifier.fillMaxWidth() else modifier,
    ) {
        blocks.forEach { block ->
            when (block) {
                is MdBlock.Para -> MdText(
                    text = block.text,
                    ink = ink,
                    accent = accent,
                    fontSize = 15.sp,
                    modifier = if (fillMaxWidth) Modifier.fillMaxWidth() else Modifier,
                    isRtl = isRtl,
                )
                is MdBlock.Heading -> MdText(
                    text = block.text,
                    ink = ink,
                    accent = accent,
                    fontSize = when (block.level) { 1 -> 19.sp; 2 -> 16.sp; else -> 15.sp },
                    fontWeight = if (block.level == 1) FontWeight.ExtraBold else FontWeight.Bold,
                    modifier = if (fillMaxWidth) Modifier.fillMaxWidth() else Modifier,
                    isRtl = isRtl,
                )
                is MdBlock.Fence -> Box(
                    modifier = (if (fillMaxWidth) Modifier.fillMaxWidth() else Modifier)
                        .background(ink.copy(alpha = 0.12f), RoundedCornerShape(9.dp))
                        .padding(horizontal = 9.dp, vertical = 6.dp),
                ) {
                    if (block.lang.isNotEmpty()) {
                        Text(
                            block.lang.uppercase(),
                            fontSize = 9.sp,
                            color = ink.copy(alpha = 0.65f),
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.align(Alignment.TopEnd),
                        )
                    }
                    Text(
                        block.value,
                        color = ink,
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace,
                        modifier = Modifier.widthIn(max = 260.dp),
                    )
                }
                is MdBlock.Rule -> Box(
                    Modifier
                        .fillMaxWidth(0.8f)
                        .height(1.dp)
                        .background(ink.copy(alpha = 0.18f)),
                )
                is MdBlock.Quote -> Row {
                    Box(
                        Modifier
                            .width(2.dp)
                            .height(if (block.lines.size > 1) 44.dp else 22.dp)
                            .background(if (block.lines.size > 1) accent else ink.copy(alpha = 0.35f)),
                    )
                    Spacer(Modifier.width(6.dp))
                    Column {
                        if (block.lines.size > 1) {
                            Text(block.lines.first(), color = accent, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                            Text(
                                block.lines.drop(1).joinToString("\n"),
                                color = ink.copy(alpha = 0.75f),
                                fontSize = 13.sp,
                                maxLines = 3,
                                modifier = Modifier.widthIn(max = 240.dp),
                            )
                        } else {
                            Text(
                                block.lines.joinToString("\n"),
                                color = ink.copy(alpha = 0.78f),
                                fontSize = 14.sp,
                                modifier = Modifier.widthIn(max = 240.dp),
                            )
                        }
                    }
                }
                is MdBlock.Table -> MdTable(table = block, ink = ink, accent = accent)
                is MdBlock.Items -> Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    block.rows.forEach { item ->
                        Row {
                            if (item.done != null) {
                                Text(
                                    if (item.done) "☑" else "☐",
                                    color = if (item.done) accent else ink.copy(alpha = 0.45f),
                                    fontSize = 15.sp,
                                    modifier = Modifier.width(22.dp),
                                )
                            } else if (item.ordinal != null) {
                                Text(
                                    item.ordinal.toString() + ".",
                                    color = ink.copy(alpha = 0.5f),
                                    fontSize = 13.sp,
                                    modifier = Modifier.width(24.dp),
                                )
                            } else {
                                Text(
                                    "•",
                                    color = accent,
                                    fontSize = 15.sp,
                                    modifier = Modifier.width(16.dp),
                                )
                            }
                            MdText(
                                text = item.text,
                                ink = if (item.done == true) ink.copy(alpha = 0.55f) else ink,
                                accent = accent,
                                fontSize = 15.sp,
                                modifier = Modifier.widthIn(max = 240.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

data class SpoilerRange(
    val id: Int,
    val start: Int,
    val end: Int,
)

fun mdInlineWithSpoilers(
    text: String,
    ink: Color,
    accent: Color,
    revealedSpoilers: Set<Int>,
    rangesOut: MutableList<SpoilerRange>,
): AnnotatedString {
    var spoilerCounter = 0
    return buildAnnotatedString {
        var i = 0
        val n = text.length
        fun pushStr(style: SpanStyle, s: String) {
            val start = length
            append(s)
            addStyle(style, start, length)
        }
        while (i < n) {
            val prev = if (i > 0) text[i - 1] else null
            val rest = text.substring(i)

            if (rest.startsWith("```")) {
                val end = rest.indexOf("```", 3)
                if (end > 3) {
                    val code = rest.substring(3, end).trim('\n')
                    pushStr(SpanStyle(fontFamily = FontFamily.Monospace, background = ink.copy(alpha = 0.12f)), code)
                    i += end + 3
                    continue
                }
            }
            if (rest.startsWith("`")) {
                val end = rest.indexOf('`', 1)
                if (end > 1 && !rest.substring(1, end).contains('\n')) {
                    val code = rest.substring(1, end)
                    pushStr(SpanStyle(fontFamily = FontFamily.Monospace, background = ink.copy(alpha = 0.12f)), code)
                    i += end + 1
                    continue
                }
            }
            if (rest.startsWith("**")) {
                val end = rest.indexOf("**", 2)
                if (end > 2 && !rest.substring(2, end).contains('\n')) {
                    pushStr(SpanStyle(fontWeight = FontWeight.Bold), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            if (rest.startsWith("__")) {
                val end = rest.indexOf("__", 2)
                if (end > 2) {
                    pushStr(SpanStyle(fontStyle = FontStyle.Italic), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            if (rest.startsWith("~~")) {
                val end = rest.indexOf("~~", 2)
                if (end > 2) {
                    pushStr(SpanStyle(textDecoration = TextDecoration.LineThrough), rest.substring(2, end))
                    i += end + 2
                    continue
                }
            }
            if (rest.startsWith("||")) {
                val end = rest.indexOf("||", 2)
                if (end > 2 && !rest.substring(2, end).contains('\n')) {
                    val spoilerText = rest.substring(2, end)
                    val sId = spoilerCounter++
                    val rStart = length
                    val isRevealed = sId in revealedSpoilers
                    if (isRevealed) {
                        pushStr(SpanStyle(background = accent.copy(alpha = 0.15f)), spoilerText)
                    } else {
                        pushStr(SpanStyle(color = Color.Transparent), spoilerText)
                    }
                    rangesOut.add(SpoilerRange(sId, rStart, length))
                    i += end + 2
                    continue
                }
            }
            val wbOpen = prev == null || prev.isWhitespace() || prev in "()<>[].,;:!?"
            if (rest.startsWith("*") && wbOpen) {
                val end = rest.indexOf('*', 1)
                if (end > 1 && !rest.substring(1, end).contains('\n')) {
                    pushStr(SpanStyle(fontStyle = FontStyle.Italic), rest.substring(1, end))
                    i += end + 1
                    continue
                }
            }
            if (rest.startsWith("_") && wbOpen) {
                val end = rest.indexOf('_', 1)
                val closeOk = end == n - 1 || (end < n && (text[end + 1].isWhitespace() || text[end + 1] in "()<>[].,;:!?"))
                if (end > 1 && !rest.substring(1, end).contains('\n') && closeOk) {
                    pushStr(SpanStyle(fontStyle = FontStyle.Italic), rest.substring(1, end))
                    i += end + 1
                    continue
                }
            }
            if (text[i] == '[') {
                val labelled = LABELLED_LINK_REGEX.find(rest)
                if (labelled != null) {
                    val href = labelled.groupValues[2].let { if (it.startsWith("http")) it else "https://" + it }
                    withLink(LinkAnnotation.Url(href, TextLinkStyles(SpanStyle(color = accent, fontWeight = FontWeight.SemiBold)))) {
                        append(labelled.groupValues[1])
                    }
                    i += labelled.value.length
                    continue
                }
            }
            if ((text[i] == 'h' || text[i] == 'w') && (prev == null || prev.isWhitespace() || prev in "<>()[]")) {
                val url = BARE_URL_REGEX.find(rest)
                if (url != null) {
                    val clean = url.value.trimEnd(',', '.', ';', ':', '!', '?')
                    val href = if (clean.startsWith("http") || clean.startsWith("www.")) {
                        if (clean.startsWith("http")) clean else "https://" + clean
                    } else clean
                    withLink(LinkAnnotation.Url(href, TextLinkStyles(SpanStyle(color = accent, textDecoration = TextDecoration.Underline)))) {
                        append(clean)
                    }
                    i += clean.length
                    continue
                }
            }
            if (text[i] == '@' && (prev == null || prev.isWhitespace())) {
                val mention = MENTION_REGEX.find(rest)
                if (mention != null) {
                    pushStr(SpanStyle(color = accent, fontWeight = FontWeight.Bold), mention.value)
                    i += mention.value.length
                    continue
                }
            }
            if (text[i] == '#' && (prev == null || prev.isWhitespace())) {
                val hashtag = HASHTAG_REGEX.find(rest)
                if (hashtag != null) {
                    pushStr(SpanStyle(color = accent, fontWeight = FontWeight.Bold), hashtag.value)
                    i += hashtag.value.length
                    continue
                }
            }
            append(text[i])
            i += 1
        }
    }
}

@Composable
fun MdText(
    text: String,
    ink: Color,
    accent: Color,
    fontSize: TextUnit = 15.sp,
    fontWeight: FontWeight? = null,
    modifier: Modifier = Modifier,
    textAlign: TextAlign? = null,
    isRtl: Boolean = false,
) {
    val effectiveRtl = isRtl || isRtlText(text)
    val align = textAlign ?: if (effectiveRtl) TextAlign.Right else TextAlign.Left
    val textDir = if (effectiveRtl) TextDirection.Rtl else TextDirection.Ltr

    if (!text.contains("||")) {
        val annotated = remember(text, ink, accent) { mdInline(text, ink, accent) }
        Text(
            text = annotated,
            color = ink,
            fontSize = fontSize,
            fontWeight = fontWeight,
            textAlign = align,
            style = LocalTextStyle.current.copy(textDirection = textDir),
            modifier = modifier,
        )
        return
    }

    var revealedSpoilers by remember(text) { mutableStateOf(setOf<Int>()) }
    val ranges = remember { mutableListOf<SpoilerRange>() }
    val annotated = remember(text, ink, accent, revealedSpoilers) {
        ranges.clear()
        mdInlineWithSpoilers(text, ink, accent, revealedSpoilers, ranges)
    }
    val currentRanges = remember(annotated) { ranges.toList() }
    var textLayoutResult by remember { mutableStateOf<TextLayoutResult?>(null) }

    val rnd = remember(text) { Random(42) }
    val particlesMap = remember(text, currentRanges) {
        currentRanges.associate { sr ->
            sr.id to List(32) {
                SpoilerParticle().apply {
                    radiusPx = 0.8f + rnd.nextFloat() * 0.9f
                    maxLife = 1.0f
                    life = rnd.nextFloat()
                    baseAlpha = 0.45f + rnd.nextFloat() * 0.55f
                }
            }
        }
    }

    Text(
        text = annotated,
        color = ink,
        fontSize = fontSize,
        fontWeight = fontWeight,
        textAlign = align,
        style = LocalTextStyle.current.copy(textDirection = textDir),
        onTextLayout = { textLayoutResult = it },
        modifier = modifier
            .pointerInput(revealedSpoilers, textLayoutResult) {
                detectTapGestures { tapOffset ->
                    val layout = textLayoutResult ?: return@detectTapGestures
                    val offset = layout.getOffsetForPosition(tapOffset)
                    val clicked = currentRanges.firstOrNull { sr ->
                        sr.id !in revealedSpoilers && offset in sr.start..sr.end
                    }
                    if (clicked != null) {
                        revealedSpoilers = revealedSpoilers + clicked.id
                    }
                }
            }
            .drawWithContent {
                drawContent()
                val layout = textLayoutResult ?: return@drawWithContent
                currentRanges.forEach { sr ->
                    if (sr.id !in revealedSpoilers && sr.start < layout.layoutInput.text.length) {
                        val path = layout.getPathForRange(sr.start, sr.end.coerceAtMost(layout.layoutInput.text.length))
                        drawPath(path, color = Color(0xF0121216))
                        val bounds = path.getBounds()
                        if (bounds.width > 0 && bounds.height > 0) {
                            val particles = particlesMap[sr.id] ?: emptyList()
                            for (p in particles) {
                                if (p.x == 0f && p.y == 0f) p.reset(bounds.width, bounds.height, rnd)
                                val a = p.baseAlpha
                                if (a > 0.05f) {
                                    val px = bounds.left + p.x
                                    val py = bounds.top + p.y
                                    if (bounds.contains(Offset(px, py))) {
                                        drawCircle(
                                            color = Color.White.copy(alpha = a),
                                            radius = p.radiusPx,
                                            center = Offset(px, py),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            },
    )
}

/** Gridded markdown table: bold header row, hairline separators, horizontal scroll when wide. */
@Composable
private fun MdTable(table: MdBlock.Table, ink: Color, accent: Color) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .clip(RoundedCornerShape(9.dp))
            .border(1.dp, ink.copy(alpha = 0.16f), RoundedCornerShape(9.dp)),
    ) {
        Row(Modifier.background(ink.copy(alpha = 0.08f))) {
            table.header.forEach { cell ->
                Text(
                    mdInline(cell, ink, accent),
                    color = ink,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .widthIn(min = 72.dp, max = 220.dp)
                        .padding(horizontal = 9.dp, vertical = 7.dp),
                )
            }
        }
        table.rows.forEachIndexed { idx, row ->
            HorizontalDivider(color = if (idx == 0) ink.copy(alpha = 0.16f) else ink.copy(alpha = 0.10f))
            Row {
                table.header.indices.forEach { col ->
                    Text(
                        mdInline(row.getOrNull(col).orEmpty(), ink, accent),
                        color = ink,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .widthIn(min = 72.dp, max = 220.dp)
                            .padding(horizontal = 9.dp, vertical = 7.dp),
                    )
                }
            }
        }
    }
}
