package cloud.artemify.mobile.ui

import android.content.Intent
import android.content.Context
import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.data.AppGraph
import coil.compose.AsyncImage
import coil.size.Size
import com.airbnb.lottie.compose.LottieAnimation
import com.airbnb.lottie.LottieComposition
import com.airbnb.lottie.LottieDrawable
import com.airbnb.lottie.RenderMode
import com.airbnb.lottie.compose.LottieCompositionSpec
import com.airbnb.lottie.compose.rememberLottieComposition
import java.io.File
import java.security.MessageDigest
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * Disk-cached Lottie fetch with bounded retries + process-wide composition
 * memory cache (shelf reopening must not re-parse 25 shelf cells). Opens are
 * staggered by url hash so the first-open fetch+parse storm cannot stampede
 * the main thread all at once.
 */
private val giftComps = java.util.concurrent.ConcurrentHashMap<String, LottieComposition>()

internal fun isAllowedArtemifyUrl(url: String): Boolean {
    if (url.any { it == '\\' || it.isISOControl() || it.isWhitespace() }) return false
    val parsed = url.toHttpUrlOrNull() ?: return false
    if (!parsed.isHttps) return false
    if (parsed.username.isNotEmpty() || parsed.password.isNotEmpty()) return false
    val host = parsed.host.lowercase(Locale.ROOT)
    return host == "artemify.cloud" || host.endsWith(".artemify.cloud")
}

internal fun safeCacheKey(url: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(url.toByteArray(Charsets.UTF_8))
    return digest.joinToString("") { "%02x".format(it) }
}

private val giftHttpClient: OkHttpClient by lazy {
    AppGraph.api.http.newBuilder()
        .followRedirects(false)
        .followSslRedirects(false)
        .build()
}

internal suspend fun fetchGiftText(url: String): String {
    check(isAllowedArtemifyUrl(url)) { "Disallowed gift URL" }
    return withContext(Dispatchers.IO) {
        val req = Request.Builder().url(url).build()
        giftHttpClient.newCall(req).execute().use { resp ->
            check(resp.isSuccessful) { "HTTP " + resp.code }
            resp.body?.string() ?: ""
        }
    }
}

internal fun giftPreviewFile(ctx: Context, url: String): File =
    File(
        File(ctx.cacheDir, "gifts/previews"),
        // v4: 180px width with optimized quality settings
        "v4_${safeCacheKey(url)}.png",
    )

@Composable
internal fun cachedLottieComposition(url: String?): LottieComposition? {
    if (url == null || !isAllowedArtemifyUrl(url)) return null
    giftComps[url]?.let { return it }
    val ctx = androidx.compose.ui.platform.LocalContext.current
    var raw by androidx.compose.runtime.remember(url) { androidx.compose.runtime.mutableStateOf<String?>(null) }
    var attempt by androidx.compose.runtime.remember(url) { androidx.compose.runtime.mutableStateOf(0) }
    androidx.compose.runtime.LaunchedEffect(url, attempt) {
        if (raw != null) return@LaunchedEffect
        // Spread the first-open stampede: parse/fetch kicks in on a staggered
        // cadence instead of 25 cells at once.
        delay(((url.hashCode() % 5 + 5) % 5) * 70L)
        val fetched = withContext(Dispatchers.IO) {
            runCatching {
                val dir = File(ctx.cacheDir, "gifts")
                dir.mkdirs()
                val file = File(dir, "${safeCacheKey(url)}.json")
                if (file.exists() && file.length() > 0L) {
                    file.readText()
                } else {
                    fetchGiftText(url).also { file.writeText(it) }
                }
            }.getOrNull()
        }
        if (fetched != null) {
            raw = fetched
        } else if (attempt < 3) {
            delay(1500L)
            attempt++
        }
    }
    if (raw == null) return null
    val composition = rememberLottieComposition(LottieCompositionSpec.JsonString(raw!!)).value
    if (composition != null) {
        giftComps[url] = composition
        // More aggressive cache cleanup to save memory
        if (giftComps.size > 64) {
            // Keep only the most recently used 48 compositions
            giftComps.keys.take(giftComps.size - 48).forEach { giftComps.remove(it) }
        }
    }
    return composition
}

@Composable
internal fun SpecialBodyCard(
    spec: SpecialBody,
    mine: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    url: String?,
    createdAt: String? = null,
    readAt: String? = null,
    isTmp: Boolean = false,
    highlight: Boolean = false,
) {
    val textInk = if (mine) theme.mineText else theme.peerText
    val soft = if (mine) theme.mineText.copy(alpha = 0.8f) else theme.inkSoft
    val viewer = androidx.compose.ui.platform.LocalContext.current
    val openUrl: (String) -> Unit = { link ->
        try {
            viewer.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(link)))
        } catch (_: Exception) {
        }
    }
    val cardHighlightAlpha by androidx.compose.animation.core.animateFloatAsState(
        targetValue = if (highlight) 0.38f else 0f,
        animationSpec = androidx.compose.animation.core.tween(350),
        label = "cardHighlightAlpha"
    )
    androidx.compose.foundation.layout.Column(
        modifier = Modifier
            .widthIn(max = 270.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(if (mine) theme.mineBubble else theme.peerBubble)
            .background(accent.copy(alpha = cardHighlightAlpha))
            .border(
                width = if (cardHighlightAlpha > 0.05f) 2.dp else 1.dp,
                color = if (cardHighlightAlpha > 0.05f) accent.copy(alpha = (cardHighlightAlpha * 2.2f).coerceAtMost(1f)) else (if (theme.dark) theme.hairline else Color.Transparent),
                shape = RoundedCornerShape(16.dp),
            )
            .padding(12.dp),
    ) {
        when (spec) {
            is SpecialBody.Poll -> {
                Text(spec.question, style = ArtaTypography.bodyMedium, color = textInk, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(8.dp))
                spec.options.forEach { opt ->
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 3.dp)) {
                        Box(
                            Modifier
                                .size(15.dp)
                                .clip(CircleShape)
                                .border(1.6.dp, soft, CircleShape),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(opt, style = ArtaTypography.bodyMedium, color = textInk)
                    }
                }
                Spacer(Modifier.height(6.dp))
                Text(spec.options.size.toString() + " options", style = ArtaTypography.labelSmall, color = soft)
            }
            is SpecialBody.Check -> {
                Text(spec.title, style = ArtaTypography.bodyMedium, color = textInk, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(8.dp))
                spec.items.forEachIndexed { i, item ->
                    val done = spec.done.getOrNull(i) == true
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 3.dp)) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(15.dp)
                                .clip(RoundedCornerShape(4.dp))
                                .then(if (done) Modifier.background(accent) else Modifier.border(1.6.dp, soft, RoundedCornerShape(4.dp))),
                        ) {
                            if (done) Text("✓", fontSize = 10.sp, color = Color.White, lineHeight = 10.sp)
                        }
                        Spacer(Modifier.width(8.dp))
                        Text(
                            item,
                            style = ArtaTypography.bodyMedium,
                            color = if (done) soft else textInk,
                        )
                    }
                }
                Spacer(Modifier.height(6.dp))
                val doneCount = spec.done.count { it }
                Text(doneCount.toString() + " of " + spec.items.size + " done", style = ArtaTypography.labelSmall, color = soft)
            }
            is SpecialBody.Date -> {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Canvas(Modifier.size(26.dp)) {
                        val stroke = 1.6.dp.toPx()
                        val pad = stroke / 2f
                        drawRoundRect(
                            color = accent,
                            topLeft = androidx.compose.ui.geometry.Offset(pad, pad + size.height * 0.08f),
                            size = androidx.compose.ui.geometry.Size(size.width - stroke, size.height * 0.84f - stroke),
                            cornerRadius = androidx.compose.ui.geometry.CornerRadius(3.dp.toPx(), 3.dp.toPx()),
                            style = Stroke(width = stroke),
                        )
                        val pegY = pad + size.height * 0.02f
                        drawLine(accent, androidx.compose.ui.geometry.Offset(size.width * 0.28f, pegY), androidx.compose.ui.geometry.Offset(size.width * 0.28f, pad + size.height * 0.24f), strokeWidth = stroke)
                        drawLine(accent, androidx.compose.ui.geometry.Offset(size.width * 0.72f, pegY), androidx.compose.ui.geometry.Offset(size.width * 0.72f, pad + size.height * 0.24f), strokeWidth = stroke)
                        drawLine(accent, androidx.compose.ui.geometry.Offset(pad, size.height * 0.42f), androidx.compose.ui.geometry.Offset(size.width - pad, size.height * 0.42f), strokeWidth = stroke)
                    }
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text(spec.title, style = ArtaTypography.bodyMedium, color = textInk, fontWeight = FontWeight.SemiBold)
                        Text(prettyDate(spec.iso), style = ArtaTypography.labelSmall, color = soft)
                    }
                }
            }
            is SpecialBody.Article -> {
                Column(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .clickable { openUrl(spec.url) }
                        .padding(2.dp),
                ) {
                    val host = runCatching { android.net.Uri.parse(spec.url).host ?: "" }.getOrDefault("")
                    Text(host, style = ArtaTypography.labelSmall, color = accent, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Spacer(Modifier.height(3.dp))
                    Text(spec.title, style = ArtaTypography.bodyMedium, color = textInk, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (spec.desc.isNotBlank()) {
                        Spacer(Modifier.height(3.dp))
                        Text(spec.desc, style = ArtaTypography.bodySmall, color = soft, maxLines = 3, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            is SpecialBody.Audio -> {
                val isThisPlaying = ChatAudioPlayer.currentUrl == url && ChatAudioPlayer.isPlaying
                val isVoiceNote = spec.title.equals("Voice Note", ignoreCase = true) || spec.title.isBlank()
                val durSec = ChatAudioPlayer.durationMs / 1000
                val curSec = ChatAudioPlayer.currentPositionMs / 1000
                val progress = if (isThisPlaying && ChatAudioPlayer.durationMs > 0) {
                    (ChatAudioPlayer.currentPositionMs.toFloat() / ChatAudioPlayer.durationMs).coerceIn(0f, 1f)
                } else 0f

                if (isVoiceNote) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(38.dp)
                                .clip(CircleShape)
                                .background(if (mine) Color.White.copy(alpha = 0.25f) else accent)
                                .clickable(enabled = !url.isNullOrEmpty()) {
                                    url?.let {
                                        ChatAudioPlayer.toggle(
                                            audioUrl = it,
                                            newTitle = "Voice Note",
                                            newPerformer = spec.performer,
                                            voice = true,
                                        )
                                    }
                                },
                        ) {
                            if (isThisPlaying) {
                                Canvas(Modifier.size(13.dp)) {
                                    val barWidth = size.width * 0.28f
                                    drawRect(Color.White, topLeft = Offset(0f, 0f), size = androidx.compose.ui.geometry.Size(barWidth, size.height))
                                    drawRect(Color.White, topLeft = Offset(size.width - barWidth, 0f), size = androidx.compose.ui.geometry.Size(barWidth, size.height))
                                }
                            } else {
                                Canvas(Modifier.size(13.dp)) {
                                    val path = Path().apply {
                                        moveTo(0.18f * size.width, 0.0f)
                                        lineTo(size.width, size.height / 2f)
                                        lineTo(0.18f * size.width, size.height)
                                        close()
                                    }
                                    drawPath(path, Color.White)
                                }
                            }
                        }
                        Spacer(Modifier.width(10.dp))
                        // Waveform bars
                        val waveHeights = remember {
                            listOf(6, 10, 16, 22, 14, 8, 18, 26, 20, 12, 16, 24, 18, 10, 14, 22, 16, 8, 12, 18, 10, 6)
                        }
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(28.dp)
                                .clickable(enabled = !url.isNullOrEmpty()) {
                                    url?.let {
                                        ChatAudioPlayer.toggle(
                                            audioUrl = it,
                                            newTitle = "Voice Note",
                                            newPerformer = spec.performer,
                                            voice = true,
                                        )
                                    }
                                },
                        ) {
                            waveHeights.forEachIndexed { i, h ->
                                val barFraction = (i + 1).toFloat() / waveHeights.size
                                val filled = progress >= barFraction
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(h.dp)
                                        .clip(RoundedCornerShape(2.dp))
                                        .background(
                                            if (filled) {
                                                if (mine) Color.White else accent
                                            } else {
                                                if (mine) Color.White.copy(alpha = 0.4f) else theme.inkSoft.copy(alpha = 0.3f)
                                            }
                                        ),
                                )
                            }
                        }
                        Spacer(Modifier.width(8.dp))
                        val timeLabel = if (isThisPlaying && durSec > 0) {
                            String.format(java.util.Locale.US, "%d:%02d", curSec / 60, curSec % 60)
                        } else if (spec.performer.isNotBlank()) {
                            spec.performer
                        } else {
                            "Voice"
                        }
                        Text(
                            timeLabel,
                            style = ArtaTypography.labelSmall,
                            color = if (mine) Color.White.copy(alpha = 0.9f) else theme.inkSoft,
                            fontSize = 11.sp,
                        )
                    }
                } else {
                    // Song / Music Card
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(accent.copy(alpha = 0.18f))
                                .clickable(enabled = !url.isNullOrEmpty()) {
                                    url?.let {
                                        ChatAudioPlayer.toggle(
                                            audioUrl = it,
                                            newTitle = spec.title.ifBlank { "Music Track" },
                                            newPerformer = spec.performer,
                                            voice = false,
                                        )
                                    }
                                },
                        ) {
                            if (isThisPlaying) {
                                Canvas(Modifier.size(14.dp)) {
                                    val barWidth = size.width * 0.28f
                                    drawRect(accent, topLeft = Offset(0f, 0f), size = androidx.compose.ui.geometry.Size(barWidth, size.height))
                                    drawRect(accent, topLeft = Offset(size.width - barWidth, 0f), size = androidx.compose.ui.geometry.Size(barWidth, size.height))
                                }
                            } else {
                                Canvas(Modifier.size(15.dp)) {
                                    val path = Path().apply {
                                        moveTo(0.18f * size.width, 0.0f)
                                        lineTo(size.width, size.height / 2f)
                                        lineTo(0.18f * size.width, size.height)
                                        close()
                                    }
                                    drawPath(path, accent)
                                }
                            }
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(
                                spec.title.ifEmpty { "Audio Track" },
                                style = ArtaTypography.bodyMedium,
                                color = textInk,
                                fontWeight = FontWeight.Bold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                if (spec.performer.isNotBlank()) spec.performer else if (isThisPlaying) "Playing…" else "Audio file",
                                style = ArtaTypography.labelSmall,
                                color = soft,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (isThisPlaying) {
                                Spacer(Modifier.height(4.dp))
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(3.dp)
                                        .clip(RoundedCornerShape(1.5.dp))
                                        .background(if (mine) Color.White.copy(alpha = 0.3f) else theme.inkSoft.copy(alpha = 0.25f)),
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth(progress)
                                            .fillMaxHeight()
                                            .clip(RoundedCornerShape(1.5.dp))
                                            .background(if (mine) Color.White else accent),
                                    )
                                }
                            }
                        }
                    }
                }
            }
            is SpecialBody.File -> {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.clickable(enabled = !url.isNullOrEmpty()) {
                        if (!url.isNullOrEmpty()) openUrl(url)
                    },
                ) {
                    Canvas(Modifier.size(26.dp)) {
                        val stroke = 1.6.dp.toPx()
                        val pad = stroke / 2f
                        val path = androidx.compose.ui.graphics.Path().apply {
                            moveTo(size.width * 0.24f, pad)
                            lineTo(size.width * 0.6f, pad)
                            lineTo(size.width - pad, size.height * 0.36f)
                            lineTo(size.width - pad, size.height - pad)
                            lineTo(size.width * 0.24f, size.height - pad)
                            close()
                        }
                        drawPath(path, theme.inkSoft, style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round))
                        drawPath(
                            androidx.compose.ui.graphics.Path().apply {
                                moveTo(size.width * 0.6f, pad)
                                lineTo(size.width * 0.6f, size.height * 0.36f)
                                lineTo(size.width - pad, size.height * 0.36f)
                            },
                            theme.inkSoft,
                            style = Stroke(width = stroke, cap = StrokeCap.Round, join = StrokeJoin.Round),
                        )
                    }
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text(spec.name, style = ArtaTypography.bodyMedium, color = textInk, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text(if (url.isNullOrEmpty()) "File" else "Tap to open", style = ArtaTypography.labelSmall, color = soft)
                    }
                }
            }
        }
        if (!createdAt.isNullOrEmpty()) {
            Spacer(Modifier.height(4.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.End,
                modifier = Modifier.fillMaxWidth(),
            ) {
                val clock = clockOf(createdAt)
                if (clock.isNotEmpty()) {
                    Text(
                        clock,
                        fontSize = 10.sp,
                        color = if (mine) theme.mineText.copy(alpha = 0.75f) else theme.inkSoft,
                    )
                }
                if (mine && !isTmp) {
                    val read = !readAt.isNullOrEmpty()
                    TickMark(
                        read = read,
                        color = theme.mineText.copy(alpha = if (read) 1f else 0.6f),
                        modifier = Modifier.padding(start = 2.dp),
                    )
                }
            }
        }
    }
}

internal fun prettyDate(iso: String): String {
    val local = runCatching {
        java.time.LocalDate.parse(iso.take(10))
    }.getOrNull() ?: return iso
    return runCatching {
        local.format(java.time.format.DateTimeFormatter.ofPattern("EEE, d MMM").withLocale(java.util.Locale.US))
    }.getOrDefault(iso)
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun ChatAvatar(
    url: String,
    name: String,
    size: Dp,
    theme: ChatUiTheme,
    username: String? = null,
    onClick: (() -> Unit)? = null,
    onOpenStory: ((String) -> Unit)? = null,
) {
    val cleanUser = username?.removePrefix("@")?.lowercase()
    val hasStory = cleanUser != null && !cleanUser.startsWith("r:") && !cleanUser.startsWith("c:") && StoriesStore.hasActiveStories(cleanUser)
    val hasUnseen = cleanUser != null && StoriesStore.hasUnseenStories(cleanUser)
    val ringBrush = if (hasUnseen) StoryRingGradient else SolidColor(if (theme.dark) Color(0xFF4A4A52) else Color(0xFFC7C7CC))

    val innerSize = if (hasStory) (size - 6.dp).coerceAtLeast(16.dp) else size

    val avatarBox: @Composable () -> Unit = {
        if (url.isNotEmpty()) {
            AsyncImage(
                model = url,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(innerSize)
                    .clip(CircleShape),
            )
        } else {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(innerSize)
                    .clip(CircleShape)
                    .background(Color(0xFF18181B)),
            ) {
                Text(
                    (name.firstOrNull { it.isLetterOrDigit() } ?: '?').uppercase(),
                    style = ArtaTypography.labelLarge,
                    color = Color(0xFFFAFAFA),
                    fontWeight = FontWeight.Bold,
                )
            }
        }
    }

    if (hasStory) {
        Box(
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
                .border(2.dp, ringBrush, CircleShape)
                .padding(2.5.dp)
                .clip(CircleShape)
                .combinedClickable(
                    onClick = { onClick?.invoke() },
                    onLongClick = { onOpenStory?.invoke(cleanUser) ?: onClick?.invoke() },
                ),
            contentAlignment = Alignment.Center,
        ) {
            avatarBox()
        }
    } else {
        Box(
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
                .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
            contentAlignment = Alignment.Center,
        ) {
            avatarBox()
        }
    }
}


@Composable
internal fun TickMark(read: Boolean, color: Color, modifier: Modifier = Modifier) {
    androidx.compose.foundation.Canvas(modifier.size(width = 19.dp, height = 19.dp)) {
        val s = size.width / 24f
        val stroke = Stroke(width = 1.7f * s, cap = StrokeCap.Round, join = StrokeJoin.Round)
        fun seg(x1: Float, y1: Float, x2: Float, y2: Float, x3: Float, y3: Float) {
            val path = Path()
            path.moveTo(x1 * s, y1 * s)
            path.lineTo(x2 * s, y2 * s)
            path.lineTo(x3 * s, y3 * s)
            drawPath(path, color, style = stroke)
        }
        seg(3f, 12.5f, 6f, 15.5f, 11.5f, 9f)
        if (read) seg(9.5f, 12.5f, 12.5f, 15.5f, 18f, 9f)
    }
}

/** Web AnimEmoji parity: telemoji / dice Lottie — the dice face is hashed
 * from the message id so both ends and re-opens show the same roll. */
@Composable
internal fun AnimEmojiView(ch: String, seed: String, big: Boolean, animFiles: Map<String, Any>) {
    val plain = ch.replace("\uFE0F", "")
    val entry: Any? = animFiles[ch + ":dice"]
        ?: animFiles[plain + ":dice"]
        ?: animFiles[ch]
        ?: animFiles[plain]
    val file: String? = when (entry) {
        is String -> entry
        is List<*> -> {
            if (entry.isEmpty()) {
                null
            } else {
                // Deterministic 32-bit FNV-1a (same as the web's hashString).
                var h = 0x811c9dc5.toInt()
                for (c in seed.ifEmpty { ch }) {
                    h = h xor c.code
                    h *= 0x01000193
                }
                val picked = entry[((h.toLong() and 0xFFFFFFFFL) % entry.size).toInt()]
                if (picked is String) picked else null
            }
        }
        else -> null
    }
    if (file == null) {
        Text(ch, fontSize = if (big) 60.sp else 36.sp, textAlign = TextAlign.Center)
    } else {
        val composition by rememberLottieComposition(LottieCompositionSpec.Url(file))
        LottieAnimation(
            composition,
            iterations = 1,
            speed = 0.65f,
            renderMode = com.airbnb.lottie.RenderMode.HARDWARE,
            maintainOriginalImageBounds = false,
            modifier = Modifier.size(if (big) 72.dp else 48.dp),
        )
    }
}

/** Web GiftSticker parity: :gift:slug: becomes the pack's Lottie/image.
 *  Legacy web packs carry relative paths (base-prefixed), the MinIO gift
 *  catalog carries absolute URLs — branch on the scheme here so every
 *  call site stays scheme-agnostic. */
internal fun giftSrc(path: String?): String? =
    when {
        path == null -> null
        path.startsWith("http") -> path
        else -> "https://artemify.cloud" + path
    }

/** Web GiftSticker parity: :gift:slug: becomes the pack's Lottie/image. */
@Composable
internal fun GiftSticker(
    url: String?,
    raw: String,
    theme: ChatUiTheme,
    size: Dp = 230.dp,
    // false for shelf cells whose parent Box owns the tap (sends the gift)
    replayOnTap: Boolean = true,
    // false = stamp a single early frame; the shelf can then show ~9 large
    // previews without 9 simultaneous animation steppers on the main thread.
    animate: Boolean = true,
) {
    if (url == null) {
        Text(raw, style = ArtaTypography.bodyMedium, color = theme.peerText)
        return
    }
    if (url.endsWith(".json")) {
        val composition = cachedLottieComposition(url)
        
        if (animate) {
            // Full animated Lottie for chat messages
            var playing by androidx.compose.runtime.remember(url) {
                androidx.compose.runtime.mutableStateOf(true)
            }
            val scope = androidx.compose.runtime.rememberCoroutineScope()
            
            LottieAnimation(
                composition = composition,
                isPlaying = playing,
                restartOnPlay = true,
                renderMode = com.airbnb.lottie.RenderMode.HARDWARE,
                maintainOriginalImageBounds = false,
                speed = 1f,
                modifier = Modifier
                    .size(size)
                    .clip(RoundedCornerShape(6.dp))
                    .then(
                        if (replayOnTap) {
                            Modifier.clickable {
                                scope.launch {
                                    playing = false
                                    delay(50)
                                    playing = true
                                }
                            }
                        } else {
                            Modifier
                        }
                    ),
            )
        } else {
            // Static frame with reduced scale for shelf items  
            LottieAnimation(
                composition = composition,
                progress = 0.95f,
                renderMode = com.airbnb.lottie.RenderMode.HARDWARE,
                maintainOriginalImageBounds = false,
                modifier = Modifier
                    .size(size)
                    .clip(RoundedCornerShape(6.dp))
                    .graphicsLayer {
                        // Reduce rendering resolution for shelf items
                        scaleX = 0.85f
                        scaleY = 0.85f
                    },
            )
        }
    } else {
        AsyncImage(
            model = url,
            contentDescription = null,            contentScale = ContentScale.Fit,
            modifier = Modifier.size(size),
        )
    }
}

enum class AudioPlayerDockMode {
    FLOATING,
    DOCKED_TOP,
}

object ChatAudioPlayer {
    private var player: android.media.MediaPlayer? = null
    var currentUrl by mutableStateOf<String?>(null)
    var isPlaying by mutableStateOf(false)
    var currentPositionMs by mutableIntStateOf(0)
    var durationMs by mutableIntStateOf(0)

    var title by mutableStateOf("")
    var performer by mutableStateOf("")
    var isVoice by mutableStateOf(false)
    var roomOrDmName by mutableStateOf("")

    var isDismissed by mutableStateOf(false)
    var isMinimized by mutableStateOf(false)
    var dockMode by mutableStateOf(AudioPlayerDockMode.FLOATING)
    var offsetX by mutableFloatStateOf(16f)
    var offsetY by mutableFloatStateOf(140f)

    private var trackerJob: Job? = null
    private val scope = CoroutineScope(Dispatchers.Main)

    fun toggle(
        audioUrl: String,
        newTitle: String = "",
        newPerformer: String = "",
        voice: Boolean = false,
        roomOrDm: String = "",
    ) {
        if (currentUrl == audioUrl && isPlaying) {
            pause()
        } else if (currentUrl == audioUrl && !isPlaying && player != null) {
            isDismissed = false
            resume()
        } else {
            play(audioUrl, newTitle, newPerformer, voice, roomOrDm)
        }
    }

    fun play(
        audioUrl: String,
        newTitle: String = "",
        newPerformer: String = "",
        voice: Boolean = false,
        roomOrDm: String = "",
    ) {
        stop()
        currentUrl = audioUrl
        title = newTitle.ifBlank { if (voice) "Voice Note" else "Audio Track" }
        performer = newPerformer
        isVoice = voice
        roomOrDmName = roomOrDm
        isDismissed = false
        try {
            player = android.media.MediaPlayer().apply {
                setDataSource(audioUrl)
                setOnPreparedListener { mp ->
                    mp.start()
                    this@ChatAudioPlayer.isPlaying = true
                    this@ChatAudioPlayer.durationMs = mp.duration
                    startProgressTracker()
                }
                setOnCompletionListener {
                    stopProgressTracker()
                    this@ChatAudioPlayer.isPlaying = false
                    this@ChatAudioPlayer.currentPositionMs = 0
                }
                setOnErrorListener { _, _, _ ->
                    stop()
                    true
                }
                prepareAsync()
            }
        } catch (_: Exception) {
            stop()
        }
    }

    private fun startProgressTracker() {
        stopProgressTracker()
        trackerJob = scope.launch {
            while (isPlaying) {
                currentPositionMs = player?.currentPosition ?: 0
                val dur = player?.duration ?: 0
                if (dur > 0) durationMs = dur
                delay(100)
            }
        }
    }

    private fun stopProgressTracker() {
        trackerJob?.cancel()
        trackerJob = null
    }

    fun seekTo(posMs: Int) {
        player?.seekTo(posMs)
        currentPositionMs = posMs
    }

    fun seekRelative(deltaMs: Int) {
        val total = durationMs.coerceAtLeast(1)
        val target = (currentPositionMs + deltaMs).coerceIn(0, total)
        seekTo(target)
    }

    fun dismiss() {
        stop()
        isDismissed = true
        currentUrl = null
    }

    fun resume() {
        isDismissed = false
        player?.start()
        isPlaying = true
        startProgressTracker()
    }

    fun pause() {
        player?.pause()
        isPlaying = false
        stopProgressTracker()
    }

    fun stop() {
        stopProgressTracker()
        try {
            player?.stop()
            player?.release()
        } catch (_: Exception) {}
        player = null
        isPlaying = false
        currentUrl = null
        currentPositionMs = 0
        durationMs = 0
    }
}

/**
 * Big-emoji segmentation (web bigEmojiSegs): a trimmed body of 1-3 pure
 * emoji graphemes (with skin tones / variation selectors / ZWJ sequences)
 * renders bare — one emoji is jumbo, two-three large.
 */
/* Body encoders (web chat-media parity): composition forms → flat text. */















