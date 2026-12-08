package cloud.artemify.mobile.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/**
 * ChatOverlay — shell-level DM thread overlay that rides above tabs and the bottom nav.
 * Slides in from right, grabbable rightward to close.
 */
@Composable
internal fun ChatOverlay(
    target: String,
    meta: ChatRowView,
    contentPadding: PaddingValues,
    onClose: () -> Unit,
) {
    val theme = chatTheme(LocalArta.current.isDark)
    val density = LocalDensity.current
    val paneX = remember { mutableFloatStateOf(0f) }
    val paneScope = rememberCoroutineScope()
    val paneWidth = remember { mutableIntStateOf(1) }
    val paneEase = CubicBezierEasing(0.18f, 0.95f, 0.2f, 1f)

    suspend fun paneAnimateTo(targetPx: Float) {
        animate(
            initialValue = paneX.floatValue,
            targetValue = targetPx,
            animationSpec = tween(160, easing = paneEase),
        ) { value, _ -> paneX.floatValue = value }
    }

    var profileInView by remember { mutableStateOf<String?>(null) }
    var railTarget by remember { mutableStateOf<String?>(null) }
    var railParent by remember { mutableStateOf<String?>(null) }
    val liveTarget = railTarget ?: target
    val liveParent = railParent ?: meta.parentRoom

    fun closeChatPane() {
        if (profileInView != null) {
            profileInView = null
            return
        }
        railTarget = null
        railParent = null
        paneScope.launch {
            paneAnimateTo(paneWidth.intValue.toFloat())
            onClose()
            paneX.floatValue = 0f
        }
    }

    var entering by remember(target) { mutableStateOf(true) }
    val chatDark = LocalArtaTargetDark.current
    val chatDoodleTheme = remember(chatDark) { chatTheme(chatDark) }
    val chatTile = rememberDoodleTile(chatDark)

    BackHandler(enabled = true) {
        closeChatPane()
    }

    Box(
        Modifier
            .zIndex(15f)
            .fillMaxSize()
            .onSizeChanged { paneWidth.intValue = it.width }
            .paneBackDrag(
                enabled = { profileInView == null },
                paneWidth = { paneWidth.intValue },
                dragX = { paneX.floatValue },
                follow = { px ->
                    paneX.floatValue = px.coerceIn(0f, paneWidth.intValue.toFloat())
                },
                settle = { dxf, velocity ->
                    val width = paneWidth.intValue.toFloat()
                    val cssScale = density.density
                    val dxcss = dxf / cssScale
                    val velcss = velocity / cssScale
                    val commit = dxcss > (width / cssScale) * 0.3f ||
                        (velcss > 480f && dxcss > 60f) ||
                        dxcss >= 96f
                    paneScope.launch {
                        if (commit) {
                            paneAnimateTo(width)
                            onClose()
                            paneX.floatValue = 0f
                        } else {
                            paneAnimateTo(0f)
                        }
                    }
                },
            )
            .offset {
                IntOffset(
                    (if (entering) paneWidth.intValue.toFloat() else paneX.floatValue).roundToInt(),
                    0,
                )
            }
    ) {
        LaunchedEffect(target) {
            paneX.floatValue = paneWidth.intValue.toFloat()
            entering = false
            paneAnimateTo(0f)
        }
        ChatScreen(
            username = liveTarget,
            displayName = meta.name,
            avatarUrl = meta.avatarUrl,
            contentPadding = contentPadding,
            parentRoomSlug = liveParent.removePrefix("g:"),
            onBack = { closeChatPane() },
            onOpenRoomRequested = { ref, parent ->
                if (ref != liveTarget) {
                    railTarget = ref
                    railParent = "g:" + parent
                }
            },
            onOpenProfile = {
                if (target.startsWith("g:").not() && target.startsWith("c:").not() &&
                    target.startsWith("r:").not()
                ) {
                    profileInView = target
                }
            },
            onOpenUserProfile = { uname ->
                profileInView = uname
            },
        )

        AnimatedVisibility(
            visible = profileInView != null,
            enter = fadeIn(tween(180)),
            exit = fadeOut(tween(140)),
            modifier = Modifier.fillMaxSize(),
        ) {
            val heldProfile = remember { mutableStateOf<String?>(null) }
            if (profileInView != null) heldProfile.value = profileInView
            val sighted = heldProfile.value
            if (sighted != null) {
                Box(Modifier.fillMaxSize()) {
                    Box(
                        Modifier
                            .matchParentSize()
                            .clipToBounds()
                            .clickable(
                                indication = null,
                                interactionSource = remember { MutableInteractionSource() },
                            ) { },
                    ) {
                        Canvas(Modifier.matchParentSize().blur(30.dp)) {
                            drawDoodleTile(chatDoodleTheme.wall, chatTile)
                        }
                        Box(Modifier.matchParentSize().background(chatDoodleTheme.wall.copy(alpha = 0.45f)))
                    }
                    ProfileScreen(
                        viewUsername = sighted,
                        contentPadding = contentPadding,
                        onMessage = { /* already in this thread */ },
                    )
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .statusBarsPadding()
                            .padding(8.dp)
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(theme.panel.copy(alpha = 0.9f))
                            .clickable { profileInView = null }
                            .align(Alignment.TopStart),
                    ) {
                        Text("‹", color = theme.ink, fontSize = 20.sp)
                    }
                }
            }
        }
    }
}
