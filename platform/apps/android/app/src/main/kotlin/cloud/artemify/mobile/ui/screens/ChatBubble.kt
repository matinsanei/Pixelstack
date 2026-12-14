package cloud.artemify.mobile.ui

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import kotlinx.coroutines.launch
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.R
import cloud.artemify.mobile.data.SocialMessage
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalMediaViewer
import cloud.artemify.mobile.ui.MdMessageBody
import coil.compose.AsyncImage

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun ThreadBubble(
    message: SocialMessage,
    modifier: Modifier = Modifier,
    theme: ChatUiTheme,
    accent: Color,
    headGroup: Boolean,
    tailGroup: Boolean,
    isRoom: Boolean,
    senderName: String = "",
    senderAvatar: String = "",
    onOpenProfile: (String) -> Unit = {},
    failed: Boolean,
    revealed: Boolean,
    onRevealSpoiler: () -> Unit,
    onLongPress: () -> Unit,
    onLongFrom: (Float) -> Unit = {},
    onSelect: () -> Unit = {},
    selected: Boolean = false,
    selecting: Boolean = false,
    highlight: Boolean = false,
    onReplyGesture: () -> Unit,
    onQuoteJump: (String) -> Unit,
    onOpenMedia: ((String) -> Unit)? = null,
    onJoinCinema: ((String) -> Unit)? = null,
    stickerFiles: Map<String, String> = emptyMap(),
    animFiles: Map<String, Any> = emptyMap(),
) {
    if (message.body.startsWith("[CinemaSync:")) return
    val context = androidx.compose.ui.platform.LocalContext.current
    val selfUser = cloud.artemify.mobile.ui.loadSelfUsername(context)
    val mine = if (selfUser != null && !message.senderUsername.isNullOrBlank()) {
        message.senderUsername.equals(selfUser, ignoreCase = true)
    } else {
        message.senderId == "me"
    }
    val fallbackViewer = LocalMediaViewer.current
    val handleOpenMedia: (String) -> Unit = { url ->
        if (onOpenMedia != null) onOpenMedia(url)
        else fallbackViewer(listOf(url), 0)
    }
    // Native-style corner ladder down each same-sender run.
    val shape = if (mine) {
        when {
            headGroup && tailGroup -> RoundedCornerShape(topStart = 16.dp, topEnd = 12.dp, bottomStart = 16.dp, bottomEnd = 4.dp)
            headGroup -> RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomStart = 12.dp, bottomEnd = 12.dp)
            tailGroup -> RoundedCornerShape(topStart = 16.dp, topEnd = 12.dp, bottomStart = 16.dp, bottomEnd = 4.dp)
            else -> RoundedCornerShape(topStart = 16.dp, topEnd = 12.dp, bottomStart = 16.dp, bottomEnd = 12.dp)
        }
    } else {
        when {
            headGroup && tailGroup -> RoundedCornerShape(topStart = 12.dp, topEnd = 16.dp, bottomStart = 4.dp, bottomEnd = 16.dp)
            headGroup -> RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomStart = 12.dp, bottomEnd = 12.dp)
            tailGroup -> RoundedCornerShape(topStart = 12.dp, topEnd = 16.dp, bottomStart = 4.dp, bottomEnd = 16.dp)
            else -> RoundedCornerShape(topStart = 12.dp, topEnd = 16.dp, bottomStart = 12.dp, bottomEnd = 16.dp)
        }
    }
    val (quote, rest) = splitQuote(message.body)
    val giftMatch = Regex("^:(?:gift|gif):(.+):$").find(message.body.trim())
    val rawSpec = if (giftMatch == null && quote == null) decodeSpecialBody(message.body.trim()) else null

    val isAudio = rawSpec is SpecialBody.Audio ||
        (message.durationMs != null && message.durationMs > 0) ||
        message.body.trim().startsWith(":audio:") ||
        message.url?.let { u ->
            val clean = u.substringBefore("?").lowercase()
            clean.endsWith(".m4a") || clean.endsWith(".mp3") || clean.endsWith(".aac") ||
            clean.endsWith(".ogg") || clean.endsWith(".wav") || clean.endsWith(".opus") ||
            clean.contains("/voice/") || clean.contains("/audio/")
        } == true

    val spec = rawSpec ?: if (isAudio) {
        val durText = message.durationMs?.let { "${it / 1000}s" } ?: ""
        val cleanBody = message.body.trim().removePrefix(":audio:").removeSuffix(":")
        val parts = cleanBody.split("|", limit = 2)
        val title = parts.getOrNull(0)?.ifBlank { "Voice Note" } ?: "Voice Note"
        val perf = parts.getOrNull(1)?.ifBlank { durText } ?: durText
        SpecialBody.Audio(title, perf)
    } else null

    val hasMedia = !message.url.isNullOrEmpty() && spec !is SpecialBody.Audio && spec !is SpecialBody.File
    val emojiOnly = if (giftMatch == null && message.body.isNotEmpty() && quote == null && !hasMedia && spec == null) bigEmojiSegments(message.body) else emptyList<String>()

    // Swipe-to-reply: left drag slides the row; 40% of 80dp commits on release.
    val density = LocalDensity.current
    val coroutineScope = rememberCoroutineScope()
    val maxOffset = with(density) { 80.dp.toPx() }
    val threshold = (maxOffset * 0.4f)
    val dragXAnim = remember { androidx.compose.animation.core.Animatable(0f) }
    var anchorY by remember { mutableStateOf(0f) }
    val dragVal = dragXAnim.value
    val passed = dragVal <= -threshold
    val currentPassed by rememberUpdatedState(passed)
    val badgeFraction = (-dragVal / threshold).coerceIn(0f, 1.2f)
    val badgeScale by androidx.compose.animation.core.animateFloatAsState(
        targetValue = if (passed) 1.15f else (0.4f + 0.6f * badgeFraction),
        animationSpec = spring(dampingRatio = 0.65f, stiffness = Spring.StiffnessMedium),
        label = "replyBadgeScale"
    )
    val badgeAlpha by androidx.compose.animation.core.animateFloatAsState(
        targetValue = if (dragVal < -2f) badgeFraction.coerceAtMost(1f) else 0f,
        animationSpec = androidx.compose.animation.core.tween(140),
        label = "replyBadgeAlpha"
    )
    val replyIconRot by androidx.compose.animation.core.animateFloatAsState(
        targetValue = if (passed) -20f else 0f,
        animationSpec = spring(dampingRatio = 0.65f, stiffness = Spring.StiffnessMedium),
        label = "replyIconRot"
    )
    val highlightAlpha by androidx.compose.animation.core.animateFloatAsState(
        targetValue = if (highlight) 0.38f else 0f,
        animationSpec = androidx.compose.animation.core.tween(350),
        label = "highlightAlpha"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .onGloballyPositioned { anchorY = it.positionInRoot().y }
            .combinedClickable(
                onClick = { if (selecting) onSelect() else if (message.spoiler && !revealed) onRevealSpoiler() },
                onLongClick = { onLongFrom(anchorY); onLongPress() },
            )
            .pointerInput(Unit) {
                detectHorizontalDragGestures(
                    onHorizontalDrag = { change, amount ->
                        change.consume()
                        coroutineScope.launch {
                            dragXAnim.snapTo((dragXAnim.value + amount).coerceIn(-maxOffset, 0f))
                        }
                    },
                    onDragEnd = {
                        val commit = dragXAnim.value <= -threshold
                        if (commit) onReplyGesture()
                        coroutineScope.launch {
                            dragXAnim.animateTo(0f, spring(dampingRatio = 0.78f, stiffness = Spring.StiffnessMediumLow))
                        }
                    },
                    onDragCancel = {
                        coroutineScope.launch {
                            dragXAnim.animateTo(0f, spring(dampingRatio = 0.78f, stiffness = Spring.StiffnessMediumLow))
                        }
                    },
                )
            },
    ) {
        if (badgeAlpha > 0.01f) {
            // Reply badge rides the side OPPOSITE the bubble (web parity).
            Box(Modifier.matchParentSize()) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .align(if (mine) Alignment.CenterStart else Alignment.CenterEnd)
                        .then(if (mine) Modifier.padding(start = 6.dp) else Modifier.padding(end = 6.dp))
                        .size(34.dp)
                        .graphicsLayer {
                            scaleX = badgeScale
                            scaleY = badgeScale
                            this.alpha = badgeAlpha
                        }
                        .clip(CircleShape)
                        .background(if (passed) accent else theme.panel)
                        .border(1.dp, if (passed) accent else theme.hairline, CircleShape),
                ) {
                    Icon(
                        painterResource(R.drawable.ic_reply),
                        null,
                        Modifier
                            .size(18.dp)
                            .graphicsLayer { rotationZ = replyIconRot },
                        tint = if (passed) Color.White else theme.inkSoft,
                    )
                }
            }
        }
        Row(
            verticalAlignment = Alignment.Bottom,
            modifier = Modifier
                .align(if (mine) Alignment.CenterEnd else Alignment.CenterStart)
                .offset(x = with(density) { dragXAnim.value.toDp() })
                .padding(horizontal = 4.dp),
        ) {
            if (!mine && isRoom) {
                val uname = message.senderUsername.orEmpty()
                if (tailGroup) {
                    val avatarGradients = remember {
                        listOf(
                            listOf(Color(0xFFE53935), Color(0xFFD81B60)),
                            listOf(Color(0xFF8E24AA), Color(0xFF5E35B1)),
                            listOf(Color(0xFF3949AB), Color(0xFF1E88E5)),
                            listOf(Color(0xFF00ACC1), Color(0xFF00897B)),
                            listOf(Color(0xFF43A047), Color(0xFF7CB342)),
                            listOf(Color(0xFFFB8C00), Color(0xFFF4511E)),
                            listOf(Color(0xFF26A69A), Color(0xFF00897B)),
                        )
                    }
                    val userGrad = remember(uname) {
                        val idx = kotlin.math.abs(uname.hashCode()) % avatarGradients.size
                        avatarGradients[idx]
                    }
                    Box(
                        modifier = Modifier
                            .padding(end = 6.dp, bottom = 4.dp)
                            .size(34.dp)
                            .clip(CircleShape)
                            .then(
                                if (senderAvatar.isNotBlank()) Modifier.background(theme.panel)
                                else Modifier.background(Brush.linearGradient(userGrad))
                            )
                            .clickable(enabled = uname.isNotBlank()) {
                                onOpenProfile(uname)
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (senderAvatar.isNotBlank()) {
                            AsyncImage(
                                model = senderAvatar,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize().clip(CircleShape),
                            )
                        } else {
                            Text(
                                (senderName.ifBlank { uname }).take(1).uppercase(),
                                style = ArtaTypography.labelMedium,
                                fontWeight = androidx.compose.ui.text.font.FontWeight.Bold,
                                color = Color.White,
                            )
                        }
                    }
                } else {
                    Spacer(Modifier.width(40.dp))
                }
            }

            Column(
                horizontalAlignment = if (mine) Alignment.End else Alignment.Start,
            ) {
            if (giftMatch != null) {
                val target = giftMatch.groupValues[1]
                val stickerUrl = if (
                    target.startsWith("http://", ignoreCase = true) ||
                    target.startsWith("https://", ignoreCase = true)
                ) {
                    target.takeIf { isAllowedArtemifyUrl(it) }
                } else {
                    stickerFiles[target]?.let { if (it.startsWith("http", ignoreCase = true)) it else giftSrc(it) }
                        ?.takeIf { isAllowedArtemifyUrl(it) }
                        ?: "https://media.artemify.cloud/gifts/v2/models/${android.net.Uri.encode(target)}.json"
                }
                GiftSticker(
                    url = stickerUrl,
                    raw = message.body,
                    theme = theme,
                )
            } else if (spec != null) {
                SpecialBodyCard(
                    spec = spec,
                    mine = mine,
                    theme = theme,
                    accent = accent,
                    url = message.url,
                    createdAt = message.createdAt,
                    readAt = message.readAt,
                    isTmp = message.id.startsWith("tmp-"),
                    highlight = highlight,
                )
            } else if (emojiOnly.isNotEmpty()) {
                Column(horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
                    Row {
                        emojiOnly.forEach { ch ->
                            AnimEmojiView(
                                ch = ch,
                                seed = message.id,
                                big = emojiOnly.size == 1,
                                animFiles = animFiles,
                            )
                        }
                    }
                    if (!message.id.startsWith("tmp-") && mine) {
                        TickMark(
                            read = !message.readAt.isNullOrEmpty(),
                            color = theme.inkSoft,
                            modifier = Modifier.padding(end = 2.dp, top = 1.dp),
                        )
                    } else if (!message.id.startsWith("tmp-")) {
                        Text(clockOf(message.createdAt), fontSize = 10.sp, color = theme.inkSoft, modifier = Modifier.padding(top = 1.dp))
                    } else if (failed) {
                        Text("failed — queued", style = ArtaTypography.labelSmall, color = Danger)
                    }
                }
            } else {
            Box(
                modifier = Modifier
                    .widthIn(max = 290.dp)
                    .combinedClickable(
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                        indication = null,
                        onClick = { if (selecting) onSelect() else if (message.spoiler && !revealed) onRevealSpoiler() },
                        onLongClick = { onLongFrom(anchorY); onLongPress() },
                    )
                    .clip(shape)
                    .background(if (mine) theme.mineBubble else theme.peerBubble)
                    .background(accent.copy(alpha = highlightAlpha))
                    .border(
                        width = if (highlightAlpha > 0.05f) 2.dp else 1.dp,
                        color = if (highlightAlpha > 0.05f) accent.copy(alpha = (highlightAlpha * 2.2f).coerceAtMost(1f)) else (if (theme.dark) theme.hairline else Color.Transparent),
                        shape = shape,
                    )
                    .padding(top = 10.dp, start = 10.dp, end = 10.dp, bottom = 5.dp),
            ) {
                if (selected) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .offset(x = 6.dp, y = (-6).dp)
                            .size(20.dp)
                            .clip(CircleShape)
                            .background(accent)
                            .clickable { onSelect() },
                    ) {
                        Text("✓", fontSize = 12.sp, color = Color.White, textAlign = TextAlign.Center)
                    }
                }
                Column {
                    if (isRoom && !mine && !message.senderUsername.isNullOrEmpty() && headGroup) {
                        val uname = message.senderUsername ?: ""
                        val cleanName = senderName.ifBlank { uname }.removePrefix("@")
                        Text(
                            cleanName,
                            style = ArtaTypography.labelMedium,
                            fontWeight = androidx.compose.ui.text.font.FontWeight.Bold,
                            color = accent,
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .clickable { onOpenProfile(uname) }
                                .padding(bottom = 3.dp),
                        )
                    }
                    if (quote != null) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(accent.copy(alpha = if (mine) 0.18f else 0.10f))
                                .clickable { onQuoteJump(quote.excerpt) }
                                .padding(horizontal = 6.dp, vertical = 4.dp),
                        ) {
                            Box(
                                Modifier
                                    .width(3.dp)
                                    .height(32.dp)
                                    .clip(RoundedCornerShape(2.dp))
                                    .background(accent),
                            )
                            Spacer(Modifier.width(6.dp))
                            Column {
                                Text(
                                    quote.by,
                                    style = ArtaTypography.labelSmall,
                                    fontWeight = androidx.compose.ui.text.font.FontWeight.Bold,
                                    color = accent,
                                    maxLines = 1,
                                )
                                Text(
                                    quote.excerpt,
                                    style = ArtaTypography.labelSmall,
                                    color = if (mine) theme.mineText.copy(alpha = 0.85f) else theme.inkSoft,
                                    maxLines = 1,
                                )
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                    }
                    if (hasMedia) {
                        val mediaUrl = message.url ?: message.thumbUrl ?: ""
                        SpoilerMediaBox(
                            hidden = message.spoiler && !revealed,
                            onReveal = onRevealSpoiler,
                            modifier = Modifier
                                .height(210.dp)
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .combinedClickable(
                                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                                    indication = null,
                                    onClick = {
                                        if (selecting) {
                                            onSelect()
                                        } else if (message.spoiler && !revealed) {
                                            onRevealSpoiler()
                                        } else if (mediaUrl.isNotBlank()) {
                                            handleOpenMedia(mediaUrl)
                                        }
                                    },
                                    onLongClick = {
                                        onLongFrom(anchorY)
                                        onLongPress()
                                    },
                                ),
                            shape = RoundedCornerShape(12.dp),
                        ) {
                            AsyncImage(
                                model = message.thumbUrl ?: message.url,
                                contentDescription = "Media attachment",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .combinedClickable(
                                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                                        indication = null,
                                        onClick = {
                                            if (selecting) {
                                                onSelect()
                                            } else if (message.spoiler && !revealed) {
                                                onRevealSpoiler()
                                            } else if (mediaUrl.isNotBlank()) {
                                                handleOpenMedia(mediaUrl)
                                            }
                                        },
                                        onLongClick = {
                                            onLongFrom(anchorY)
                                            onLongPress()
                                        },
                                    ),
                            )
                        }
                        if (message.body.isNotEmpty()) Spacer(Modifier.height(6.dp))
                    }
                    if (rest.startsWith("Cinema Mode Started") || rest.startsWith("Cinema Mode:") || rest.startsWith("[Cinema]")) {
                        Surface(
                            shape = RoundedCornerShape(10.dp),
                            color = Color(0xFF18181B),
                            border = BorderStroke(1.dp, Color(0xFFE11D48).copy(alpha = 0.5f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp)
                                .clickable { onJoinCinema?.invoke(rest) },
                        ) {
                            Row(
                                modifier = Modifier.padding(10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(36.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFFE11D48)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = ArtaIcons.clapperboard,
                                        contentDescription = null,
                                        tint = Color.White,
                                        modifier = Modifier.size(20.dp),
                                    )
                                }
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = "Cinema Mode Started",
                                        style = ArtaTypography.labelMedium,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                    )
                                    val cleaned = rest
                                        .removePrefix("Cinema Mode Started:")
                                        .removePrefix("Cinema Mode:")
                                        .removePrefix("[Cinema]")
                                        .substringBefore(" • ")
                                        .substringBefore("\n")
                                        .trim(' ', '"', '«', '»')
                                    Text(
                                        text = cleaned.ifBlank { "Tap to watch together" },
                                        style = ArtaTypography.labelSmall,
                                        color = Color(0xFFA1A1AA),
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = Color(0xFFE11D48),
                                    modifier = Modifier.clickable { onJoinCinema?.invoke(rest) },
                                ) {
                                    Text(
                                        text = "Watch",
                                        color = Color.White,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    )
                                }
                            }
                        }
                    } else if (rest.isNotEmpty()) {
                        MdMessageBody(
                            text = rest,
                            ink = if (mine) theme.mineText else theme.peerText,
                            accent = accent,
                        )
                    }
                    Spacer(Modifier.height(2.dp))
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.align(Alignment.End)) {
                        if (message.edited == true) {
                            Text(
                                "edited",
                                fontSize = 9.sp,
                                color = if (mine) theme.mineText.copy(alpha = 0.6f) else theme.inkSoft,
                            )
                            Text("  ", fontSize = 9.sp)
                        }
                        val clock = clockOf(message.createdAt)
                        if (clock.isNotEmpty()) {
                            Text(
                                clock,
                                fontSize = 10.sp,
                                color = if (mine) theme.mineText.copy(alpha = 0.75f) else theme.inkSoft,
                            )
                        }
                        if (mine && !message.id.startsWith("tmp-")) {
                            val read = !message.readAt.isNullOrEmpty()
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
            if (message.reactions.isNotEmpty()) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier.padding(top = 3.dp, start = 8.dp, end = 8.dp),
                ) {
                    message.reactions.forEach { pill ->
                        Text(
                            pill.emoji + if (pill.count > 1) " " + pill.count else "",
                            fontSize = 12.sp,
                            color = if (pill.chosen) accent else theme.ink,
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(theme.panel)
                                .border(1.dp, if (pill.chosen) accent else theme.hairline, RoundedCornerShape(50))
                                .padding(horizontal = 8.dp, vertical = 2.dp),
                        )
                    }
                }
            }
            if (failed && message.id.startsWith("tmp-")) {
                Text(
                    "failed — queued",
                    style = ArtaTypography.labelSmall,
                    color = Danger,
                    modifier = Modifier.padding(top = 2.dp, end = 4.dp),
                )
            }
        }
        }
    }
}


















