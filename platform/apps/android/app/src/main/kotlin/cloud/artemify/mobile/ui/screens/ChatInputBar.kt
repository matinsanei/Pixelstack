package cloud.artemify.mobile.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.content.MediaType
import androidx.compose.foundation.content.ReceiveContentListener
import androidx.compose.foundation.content.TransferableContent
import androidx.compose.foundation.content.consume
import androidx.compose.foundation.content.contentReceiver
import androidx.compose.foundation.content.hasMediaType
import androidx.compose.foundation.interaction.MutableInteractionSource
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.R
import cloud.artemify.mobile.data.SocialMessage

/**
 * Bottom composer bar for ChatScreen containing reply/edit preview strips,
 * text input, emoji trigger, attachment button, send action, and emoji/sticker drawer.
 */
@Composable
internal fun ChatComposerBar(
    replyTo: SocialMessage?,
    onCancelReply: () -> Unit,
    editing: SocialMessage?,
    onCancelEdit: () -> Unit,
    draft: String,
    onDraftChange: (String) -> Unit,
    onSend: () -> Unit,
    onAttachToggle: () -> Unit,
    isAttachOpen: Boolean = false,
    onEmojiToggle: () -> Unit,
    isEmojiOrStickerOpen: Boolean,
    inputFocusRequester: FocusRequester,
    onFocusGained: () -> Unit,
    onInputClicked: () -> Unit,
    displayName: String,
    shortName: String,
    pillRadius: Dp,
    theme: ChatUiTheme,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
    onImagePasted: ((android.net.Uri) -> Unit)? = null,
    isRecordingVoice: Boolean = false,
    voiceDurationSec: Int = 0,
    onStartVoiceRecord: () -> Unit = {},
    onStopVoiceRecord: (send: Boolean) -> Unit = {},
    emojiPanelContent: @Composable () -> Unit = {},
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(pillRadius))
            .background(theme.panel.copy(alpha = 0.97f))
            .border(1.dp, theme.hairline, RoundedCornerShape(pillRadius)),
    ) {
        replyTo?.let { target ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 12.dp, end = 6.dp, top = 6.dp, bottom = 5.dp),
            ) {
                Icon(
                    painterResource(R.drawable.ic_reply),
                    null,
                    Modifier.size(16.dp),
                    tint = arta.accent,
                )
                Spacer(Modifier.width(8.dp))
                Column(Modifier.weight(1f)) {
                    val by = if (target.senderId == "me") "You"
                    else (target.senderUsername ?: displayName.ifEmpty { shortName })
                    Text(by, style = ArtaTypography.labelMedium, color = arta.accent)
                    Text(replyExcerpt(target), style = ArtaTypography.labelMedium, color = theme.inkSoft, maxLines = 1)
                }
                Text(
                    "✕",
                    color = theme.inkSoft,
                    fontSize = 14.sp,
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable { onCancelReply() }
                        .padding(8.dp),
                )
            }
            Box(
                Modifier
                    .padding(horizontal = 8.dp)
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(theme.hairline),
            )
        }
        editing?.let { target ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 12.dp, end = 6.dp, top = 6.dp, bottom = 5.dp),
            ) {
                Box(
                    Modifier
                        .width(3.dp)
                        .height(26.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(arta.accent),
                )
                Spacer(Modifier.width(8.dp))
                Column(Modifier.weight(1f)) {
                    Text("Editing message", style = ArtaTypography.labelMedium, color = arta.accent)
                    Text(target.body, style = ArtaTypography.labelMedium, color = theme.inkSoft, maxLines = 1)
                }
                Text(
                    "✕",
                    color = theme.inkSoft,
                    fontSize = 14.sp,
                    modifier = Modifier
                        .clip(CircleShape)
                        .clickable { onCancelEdit() }
                        .padding(8.dp),
                )
            }
            Box(
                Modifier
                    .padding(horizontal = 8.dp)
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(theme.hairline),
            )
        }

        if (isRecordingVoice) {
            val pulseTransition = rememberInfiniteTransition(label = "voicePulse")
            val dotAlpha by pulseTransition.animateFloat(
                initialValue = 0.35f,
                targetValue = 1f,
                animationSpec = infiniteRepeatable(
                    animation = tween(650, easing = LinearEasing),
                    repeatMode = RepeatMode.Reverse,
                ),
                label = "dotAlpha",
            )
            // Live Voice Recording Bar
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 6.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .alpha(dotAlpha)
                        .clip(CircleShape)
                        .background(Color(0xFFEF4444)),
                )
                Spacer(Modifier.width(8.dp))
                val min = voiceDurationSec / 60
                val sec = voiceDurationSec % 60
                Text(
                    text = String.format(java.util.Locale.US, "%d:%02d", min, sec),
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                    color = Color(0xFFEF4444),
                )
                Spacer(Modifier.width(12.dp))
                Text(
                    text = "Recording voice…",
                    style = ArtaTypography.labelSmall,
                    color = theme.inkSoft,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { onStopVoiceRecord(false) }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                ) {
                    Text("Cancel", color = theme.inkSoft, fontSize = 13.sp)
                }
                Spacer(Modifier.width(6.dp))
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(arta.accent)
                        .clickable { onStopVoiceRecord(true) },
                ) {
                    Icon(
                        imageVector = ArtaIcons.send,
                        contentDescription = "Send Voice",
                        tint = Color.White,
                        modifier = Modifier.size(17.dp),
                    )
                }
            }
        } else {
            // Input row
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(4.dp),
            ) {
                // Left: Emoji & Sticker button (Lucide sticker SVG)
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .clickable { onEmojiToggle() },
                ) {
                    Icon(
                        imageVector = ArtaIcons.sticker,
                        contentDescription = "Stickers and Emojis",
                        modifier = Modifier.size(23.dp),
                        tint = if (isEmojiOrStickerOpen) arta.accent else theme.inkSoft,
                    )
                }

                // Middle: Text input with Gboard rich image insertion support
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clickable(
                            indication = null,
                            interactionSource = remember { MutableInteractionSource() }
                        ) { onInputClicked() }
                ) {
                    BasicTextField(
                        value = draft,
                        onValueChange = onDraftChange,
                        singleLine = false,
                        maxLines = 4,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Text,
                            imeAction = ImeAction.Send,
                        ),
                        keyboardActions = KeyboardActions(onSend = { onSend() }),
                        decorationBox = { inner ->
                            Box(modifier = Modifier.fillMaxWidth()) {
                                if (draft.isEmpty() && editing == null) {
                                    Text("Message…", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
                                }
                                inner()
                            }
                        },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp)
                            .focusRequester(inputFocusRequester)
                            .then(
                                if (onImagePasted != null) {
                                    Modifier.contentReceiver(object : ReceiveContentListener {
                                        override fun onReceive(transferableContent: TransferableContent): TransferableContent? {
                                            if (!transferableContent.hasMediaType(MediaType.Image)) {
                                                return transferableContent
                                            }
                                            return transferableContent.consume { item ->
                                                val uri = item.uri
                                                if (uri != null) {
                                                    onImagePasted(uri)
                                                    true
                                                } else {
                                                    false
                                                }
                                            }
                                        }
                                    })
                                } else Modifier
                            )
                            .onFocusChanged { state ->
                                if (state.isFocused) {
                                    onFocusGained()
                                }
                            },
                    )
                }

                // Right: Attach button
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .clickable { onAttachToggle() },
                ) {
                    Icon(
                        imageVector = ArtaIcons.plus,
                        contentDescription = "Attach",
                        modifier = Modifier.size(20.dp),
                        tint = if (isAttachOpen) arta.accent else theme.inkSoft,
                    )
                }

                // Right: Send or Mic button with smooth morph
                val hasDraft = draft.isNotBlank()
                val btnBg by androidx.compose.animation.animateColorAsState(
                    targetValue = if (hasDraft) theme.sendDisc else arta.accent.copy(alpha = 0.14f),
                    animationSpec = androidx.compose.animation.core.tween(180),
                    label = "btnBg"
                )
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CircleShape)
                        .background(btnBg)
                        .clickable {
                            if (hasDraft) onSend() else onStartVoiceRecord()
                        },
                ) {
                    AnimatedContent(
                        targetState = hasDraft,
                        transitionSpec = {
                            (scaleIn(initialScale = 0.65f, animationSpec = tween(180, easing = FastOutSlowInEasing)) + fadeIn(tween(180)))
                                .togetherWith(scaleOut(targetScale = 0.65f, animationSpec = tween(140)) + fadeOut(tween(140)))
                                .using(SizeTransform(clip = false))
                        },
                        label = "SendMicMorph",
                    ) { targetHasDraft ->
                        if (targetHasDraft) {
                            Icon(
                                imageVector = ArtaIcons.send,
                                contentDescription = "Send",
                                tint = theme.sendIcon,
                                modifier = Modifier.size(18.dp),
                            )
                        } else {
                            Icon(
                                imageVector = ArtaIcons.mic,
                                contentDescription = "Record Voice",
                                tint = arta.accent,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
            }
        }

        emojiPanelContent()
    }
}

/**
 * Floating attachment menu positioned right above the composer.
 */
@Composable
internal fun ChatAttachMenu(
    composerTopY: Float,
    theme: ChatUiTheme,
    onDismiss: () -> Unit,
    onPickPhoto: () -> Unit,
    onPickDoc: () -> Unit,
    onPickMusic: () -> Unit,
    onSelectFormKind: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val entrance = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        entrance.snapTo(0f)
        entrance.animateTo(1f, tween(170))
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .clickable(
                indication = null,
                interactionSource = remember { MutableInteractionSource() },
            ) { onDismiss() },
    ) {
        var cardH by remember { mutableStateOf(0f) }
        val density = LocalDensity.current
        val yPx = if (cardH > 0f) {
            val statusBarPad = with(density) { 64.dp.toPx() }
            (composerTopY - cardH - with(density) { 8.dp.toPx() }).coerceAtLeast(statusBarPad).toInt()
        } else Int.MAX_VALUE

        Column(
            modifier = Modifier
                .align(Alignment.TopStart)
                .offset { IntOffset(0, yPx) }
                .padding(start = 12.dp)
                .width(232.dp)
                .onSizeChanged { cardH = it.height.toFloat() }
                .graphicsLayer {
                    alpha = entrance.value
                    val scale = 0.86f + 0.14f * entrance.value
                    scaleX = scale
                    scaleY = scale
                    transformOrigin = TransformOrigin(0f, 1f)
                }
                .clip(RoundedCornerShape(14.dp))
                .background(theme.panel)
                .border(1.dp, theme.hairline, RoundedCornerShape(14.dp))
                .padding(vertical = 4.dp),
        ) {
            MenuRow(label = "Photo or video", theme = theme, kind = MenuGlyph.Image) { onPickPhoto() }
            MenuRow(label = "Document", theme = theme, kind = MenuGlyph.Doc) { onPickDoc() }
            MenuRow(label = "Poll", theme = theme, kind = MenuGlyph.Poll) { onSelectFormKind("poll") }
            MenuRow(label = "Checklist", theme = theme, kind = MenuGlyph.Poll) { onSelectFormKind("check") }
            MenuRow(label = "Article", theme = theme, kind = MenuGlyph.Article) { onSelectFormKind("article") }
            MenuRow(label = "Location", theme = theme, kind = MenuGlyph.MapPin, muted = true) { }
            MenuRow(label = "Music", theme = theme, kind = MenuGlyph.Music) { onPickMusic() }
        }
    }
}
