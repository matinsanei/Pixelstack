package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialMessage

@Composable
internal fun OverlayScrim(
    onDismiss: () -> Unit,
    content: @Composable androidx.compose.foundation.layout.BoxScope.() -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.35f))
            .clickable { onDismiss() },
        content = content,
    )
}

/** Web-parity long-press menu: floating card anchored to the pressed message. */
@Composable
internal fun MessageMenuOverlay(
    target: SocialMessage,
    theme: ChatUiTheme,
    accent: Color,
    isRoom: Boolean,
    /** Room owner/role "owner"/"admin" (moderator delete) — rooms only. */
    canDeleteRoom: Boolean = false,
    pinnedAlready: Boolean,
    anchorY: Float,
    rootHeight: Float,
    onDismiss: () -> Unit,
    onReact: (String) -> Unit,
    onReply: () -> Unit,
    onCopy: (String) -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onPin: () -> Unit,
    onForward: () -> Unit,
    onSave: () -> Unit,
    onSelecting: () -> Unit,
) {
    var moreOpen by remember { mutableStateOf(false) }
    var panelH by remember { mutableStateOf(0f) }
    val density = LocalDensity.current
    val mine = target.senderId == "me"
    val entrance = remember { Animatable(0f) }
    LaunchedEffect(target.id) {
        entrance.snapTo(0f)
        entrance.animateTo(1f, tween(150))
    }
    OverlayScrim(onDismiss = onDismiss) {
        // Clamp so the card never leaves the screen (web smart placement).
        val topPad = with(density) { 110.dp.toPx() }
        val botPad = with(density) { 120.dp.toPx() }
        val y = if (panelH > 0f) {
            (anchorY - panelH / 2f)
                .coerceIn(topPad, (rootHeight - panelH - botPad).coerceAtLeast(topPad))
                .toInt()
        } else Int.MAX_VALUE
        Column(
            modifier = Modifier
                .align(if (mine) Alignment.TopEnd else Alignment.TopStart)
                .offset { IntOffset(0, y) }
                .padding(horizontal = 12.dp)
                .width(254.dp)
                .onSizeChanged { panelH = it.height.toFloat() }
                .graphicsLayer {
                    alpha = entrance.value
                    val scale = 0.9f + 0.1f * entrance.value
                    scaleX = scale
                    scaleY = scale
                    transformOrigin = TransformOrigin(if (mine) 1f else 0f, 1f)
                },
        ) {
            // Reaction selector pill — horizontally scrollable with rich popular reactions.
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .widthIn(max = 330.dp)
                    .clip(RoundedCornerShape(24.dp))
                    .background(theme.panel)
                    .border(1.dp, theme.hairline, RoundedCornerShape(24.dp))
                    .clickable(
                        indication = null,
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    ) { }
                    .padding(horizontal = 6.dp, vertical = 4.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .weight(1f, fill = false)
                        .horizontalScroll(rememberScrollState())
                        .padding(horizontal = 2.dp),
                ) {
                    val allQuick = remember {
                        listOf("👍", "❤️", "🔥", "😂", "👏", "🎉", "😮", "😢", "🤩", "🙏", "🚀", "💯", "💩", "🤡", "🥳", "🤔", "🤯", "⚡", "💎", "👀")
                    }
                    allQuick.forEach { emoji ->
                        val chosen = target.reactions.any { it.emoji == emoji && it.chosen }
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .padding(horizontal = 2.dp)
                                .clip(CircleShape)
                                .background(if (chosen) accent.copy(alpha = 0.25f) else Color.Transparent)
                                .clickable { onReact(emoji) }
                                .padding(horizontal = 6.dp, vertical = 4.dp),
                        ) {
                            Text(
                                emoji,
                                fontSize = 24.sp,
                                textAlign = TextAlign.Center,
                            )
                        }
                    }
                }
                Spacer(Modifier.width(2.dp))
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .background(theme.hairline.copy(alpha = 0.5f))
                        .clickable { moreOpen = !moreOpen }
                        .padding(4.dp),
                ) {
                    GlyphIcon(if (moreOpen) MenuGlyph.ChevronUp else MenuGlyph.ChevronDown, theme.inkSoft, modifier = Modifier.size(15.dp))
                }
            }
            if (moreOpen) {
                Spacer(Modifier.height(6.dp))
                Column(
                    modifier = Modifier
                        .clip(RoundedCornerShape(16.dp))
                        .background(theme.panel)
                        .border(1.dp, theme.hairline, RoundedCornerShape(16.dp))
                        .clickable(
                            indication = null,
                            interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                        ) { }
                        .padding(8.dp),
                ) {
                    MORE_REACTIONS.distinct().chunked(8).forEach { chunk ->
                        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            chunk.forEach { emoji ->
                                Text(
                                    emoji,
                                    fontSize = 22.sp,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .clickable { onReact(emoji) }
                                        .padding(horizontal = 6.dp, vertical = 3.dp),
                                )
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            // Action rows (Lucide React design matching screenshot).
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(18.dp))
                    .background(if (theme.dark) Color(0xFF2B2D31) else Color.White)
                    .border(1.dp, if (theme.dark) Color(0xFF383A40) else Color(0xFFE5E7EB), RoundedCornerShape(18.dp))
                    .clickable(
                        indication = null,
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    ) { }
                    .padding(6.dp),
            ) {
                MenuRow(label = "Reply", theme = theme, kind = MenuGlyph.Reply, onClick = onReply)
                if (!target.url.isNullOrEmpty()) {
                    MenuRow(label = "Copy Image", theme = theme, kind = MenuGlyph.Copy) { onCopy("Copy Image") }
                } else if (target.body.isNotEmpty()) {
                    MenuRow(label = "Copy Text", theme = theme, kind = MenuGlyph.Copy) { onCopy("Copy Text") }
                }
                val editable = target.senderId == "me" && !isRoom &&
                    target.url.isNullOrEmpty() &&
                    replyExcerpt(target) != "Photo" &&
                    !target.id.startsWith("tmp-")
                if (target.body.isNotEmpty() && splitQuote(target.body).first == null && editable) {
                    MenuRow(label = "Edit", theme = theme, kind = MenuGlyph.Edit, onClick = onEdit)
                }
                // Forward/save work everywhere now (server-side forward +
                // room saves landed); pin/select stay DM flows on purpose.
                if (!isRoom) {
                    MenuRow(label = if (pinnedAlready) "Unpin" else "Pin", theme = theme, kind = MenuGlyph.MapPin, onClick = onPin)
                }
                MenuRow(label = "Forward", theme = theme, kind = MenuGlyph.Forward, onClick = onForward)
                MenuRow(label = "Save", theme = theme, kind = MenuGlyph.Bookmark, onClick = onSave)
                if (!isRoom) {
                    MenuRow(label = "Select", theme = theme, kind = MenuGlyph.Select, onClick = onSelecting)
                }
                // Rooms: own messages always; owners/admins moderate anyone's
                // (channel cleanup, Telegram parity). tmp rows never delete.
                val canDelete = !target.id.startsWith("tmp-") && when {
                    isRoom -> target.senderId == "me" || canDeleteRoom
                    else -> target.senderId == "me"
                }
                if (canDelete) {
                    MenuRow(label = "Delete", theme = theme, kind = MenuGlyph.Trash, danger = true, onClick = onDelete)
                }
            }
        }
    }
}

















