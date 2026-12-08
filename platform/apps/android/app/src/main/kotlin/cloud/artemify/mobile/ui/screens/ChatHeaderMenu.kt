package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp

/**
 * 3-dots popup menu on the chat top bar.
 */
@Composable
internal fun ChatHeaderDropdownMenu(
    theme: ChatUiTheme,
    isRoom: Boolean,
    rtcLive: Boolean,
    typing: Boolean,
    muted: Boolean,
    blocked: Boolean,
    onDismiss: () -> Unit,
    onOpenRtDebug: () -> Unit,
    onOpenCinema: () -> Unit,
    onOpenSpaceSettings: () -> Unit,
    onOpenProfile: () -> Unit,
    onToggleMute: () -> Unit,
    onToggleBlock: () -> Unit,
    onClearHistory: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .clickable(
                indication = null,
                interactionSource = remember { MutableInteractionSource() },
            ) { onDismiss() },
    ) {
        val entrance = remember { Animatable(0f) }
        LaunchedEffect(Unit) {
            entrance.snapTo(0f)
            entrance.animateTo(1f, tween(150))
        }
        Column(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 96.dp, end = 8.dp)
                .width(206.dp)
                .graphicsLayer {
                    alpha = entrance.value
                    val scale = 0.9f + 0.1f * entrance.value
                    scaleX = scale
                    scaleY = scale
                    transformOrigin = TransformOrigin(1f, 0f)
                }
                .clip(RoundedCornerShape(14.dp))
                .background(theme.panel)
                .border(1.dp, theme.hairline, RoundedCornerShape(14.dp))
                .clickable(
                    indication = null,
                    interactionSource = remember { MutableInteractionSource() },
                ) { }
                .padding(4.dp),
        ) {
            MenuRow(label = if (rtcLive) "Realtime" else "Realtime (down)", theme = theme) {
                onDismiss()
                onOpenRtDebug()
            }
            MenuRow(
                label = if (typing) "Peer typing" else "Peer typing (-)",
                theme = theme,
                muted = !typing,
            ) { }
            MenuRow(label = "Cinema Mode (Watch Together)", theme = theme) {
                onDismiss()
                onOpenCinema()
            }
            if (isRoom) {
                MenuRow(label = "Space settings", theme = theme) {
                    onDismiss()
                    onOpenSpaceSettings()
                }
            }
            MenuRow(label = "Profile", theme = theme, enabled = !isRoom) {
                onDismiss()
                onOpenProfile()
            }
            if (!isRoom) {
                MenuRow(label = if (muted) "Unmute" else "Mute", theme = theme) {
                    onDismiss()
                    onToggleMute()
                }
                MenuRow(label = if (blocked) "Unblock" else "Block", theme = theme) {
                    onDismiss()
                    onToggleBlock()
                }
                MenuRow(label = "Clear history", theme = theme) {
                    onDismiss()
                    onClearHistory()
                }
            }
        }
    }
}

/**
 * Confirmation dialog for clearing conversation history.
 */
@Composable
internal fun ChatClearHistoryDialog(
    theme: ChatUiTheme,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Clear history?", color = theme.ink) },
        text = { Text("This deletes the whole conversation for you.", color = theme.inkSoft) },
        confirmButton = {
            TextButton(onClick = onConfirm) {
                Text("Clear", color = Danger)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = theme.inkSoft)
            }
        },
    )
}

/**
 * Confirmation dialog for permanently deleting a message.
 */
@Composable
internal fun ChatDeleteMessageDialog(
    theme: ChatUiTheme,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Delete message?", color = theme.ink) },
        text = { Text("This permanently removes the message.", color = theme.inkSoft) },
        confirmButton = {
            TextButton(onClick = onConfirm) {
                Text("Delete", color = Danger)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = theme.inkSoft)
            }
        },
    )
}
