package cloud.artemify.mobile.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.Entrance
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.SignInPrompt
import cloud.artemify.mobile.ui.SocialAvatar
import cloud.artemify.mobile.ui.TabPill
import coil.compose.AsyncImage
import kotlinx.coroutines.delay

/** Shared shell pieces: section headers, sign-in telemetry-free prompts. */

@Composable
fun SectionHeader(text: String) {
    Text(
        text = text,
        style = ArtaTypography.titleLarge,
        color = LocalArta.current.textPrimary,
        modifier = Modifier
            .padding(horizontal = 12.dp, vertical = 6.dp),
    )
}

/** Native sign-in prompt (browser hand-off, matches the Tauri shell). */
@Composable
fun SignInPrompt(
    contentPadding: PaddingValues,
    message: String,
    onSignIn: (() -> Unit)? = null,
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(contentPadding)
            .padding(horizontal = 20.dp, vertical = 24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(arta.surfaceMuted)
                .border(1.dp, arta.border, RoundedCornerShape(24.dp))
                .padding(28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // Ambient icon badge
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(arta.accent.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.userStroke,
                    contentDescription = null,
                    tint = arta.accent,
                    modifier = Modifier.size(30.dp),
                )
            }
            Spacer(Modifier.height(20.dp))
            Text(
                text = message,
                style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold, fontSize = 18.sp),
                color = arta.textPrimary,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = "Browsing is fully open — sign in only to post, vote or chat.",
                style = ArtaTypography.bodyMedium.copy(fontSize = 13.5.sp),
                color = arta.textHandle,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(24.dp))
            Button(
                onClick = {
                    if (onSignIn != null) {
                        onSignIn()
                    } else {
                        runCatching {
                            context.startActivity(
                                Intent(Intent.ACTION_VIEW, Uri.parse("https://artemify.cloud/auth/login")),
                            )
                        }
                    }
                },
                colors = ButtonDefaults.buttonColors(containerColor = arta.accent),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
            ) {
                Text(
                    "Sign in",
                    color = Color.White,
                    style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold, fontSize = 15.sp),
                )
            }
        }
    }
}


/**
 * SocialAvatar — Feed.tsx parity: the real image when available, otherwise
 * an initial disc — zinc-900 with white text in light, white with black
 * text in dark. Font size is size * 0.42, bold.
 */
@Composable
fun SocialAvatar(
    url: String,
    username: String,
    displayName: String = "",
    sizeDp: Int,
) {
    val arta = LocalArta.current
    val label = (displayName.ifBlank { username }).trim().take(1).uppercase().ifBlank { "\u2022" }
    if (url.isNotEmpty()) {
        AsyncImage(
            model = url,
            contentDescription = username,
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(CircleShape)
                .background(arta.surfaceMuted),
        )
    } else {
        Box(
            modifier = Modifier
                .size(sizeDp.dp)
                .clip(CircleShape)
                .background(if (arta.isDark) Color(0xFFFFFFFF) else Color(0xFF18181B)),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = label,
                color = if (arta.isDark) Color(0xFF000000) else Color(0xFFFFFFFF),
                style = ArtaTypography.titleSmall.copy(
                    fontWeight = FontWeight.Bold,
                    fontSize = (sizeDp * 0.42f).sp,
                ),
                maxLines = 1,
            )
        }
    }
}

fun Color.lighten(factor: Float = 0.15f): Color = Color(
    red = (red + (1f - red) * factor).coerceIn(0f, 1f),
    green = (green + (1f - green) * factor).coerceIn(0f, 1f),
    blue = (blue + (1f - blue) * factor).coerceIn(0f, 1f),
    alpha = alpha,
)

fun Color.darken(factor: Float = 0.15f): Color = Color(
    red = (red * (1f - factor)).coerceIn(0f, 1f),
    green = (green * (1f - factor)).coerceIn(0f, 1f),
    blue = (blue * (1f - factor)).coerceIn(0f, 1f),
    alpha = alpha,
)

/**
 * TabPill — sliding-pill tab bar, 1:1 port of the web component:
 * container padding 3 / radius 12 / bg tertiary + hairline border, equal
 * slots (w-full), indicator radius 9 that springs to the active slot —
 * #0A0A0A with white label in light, #FAFAFA with near-black in dark.
 * Shadow 0/2/12·28% under the pill like the web CSS.
 */
@Composable
fun TabPill(
    tabs: List<String>,
    active: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
    leadingIcon: (@Composable (tab: String, active: Boolean) -> Unit)? = null,
) {
    val arta = LocalArta.current
    val indicatorBg = arta.accent
    val activeFg = Color.White
    val inactiveFg = if (arta.isDark) Color(0xFFA1A1AA) else Color(0xFF71717A)
    val gap = 3.dp

    Box(
        modifier
            .height(44.dp)
            .clip(RoundedCornerShape(22.dp))
            .background(arta.surfaceMuted)
            .border(1.dp, if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7), RoundedCornerShape(22.dp))
            .padding(3.dp),
    ) {
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val count = tabs.size.coerceAtLeast(1)
            val slot = (maxWidth - gap * (count - 1)) / count
            val pillOffset = remember { androidx.compose.animation.core.Animatable(0f) }
            val activeIndex = tabs.indexOfFirst { it == active }.coerceAtLeast(0)
            LaunchedEffect(active, count) {
                pillOffset.animateTo(
                    activeIndex.toFloat(),
                    androidx.compose.animation.core.spring(
                        dampingRatio = 0.82f,
                        stiffness = 380f,
                    ),
                )
            }
            // Pill indicator behind the buttons
            Box(
                Modifier
                    .offset(x = (slot + gap) * pillOffset.value)
                    .width(slot)
                    .fillMaxHeight(),
            ) {
                Box(
                    Modifier
                        .fillMaxSize()
                        .shadow(elevation = 2.dp, shape = RoundedCornerShape(19.dp), clip = false)
                        .clip(RoundedCornerShape(19.dp))
                        .background(indicatorBg),
                )
            }
            Row(Modifier.fillMaxSize()) {
                tabs.forEach { tab ->
                    val on = tab == active
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center,
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clip(RoundedCornerShape(19.dp))
                            .clickable(
                                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                                indication = null,
                            ) { onSelect(tab) },
                    ) {
                        if (leadingIcon != null) {
                            leadingIcon(tab, on)
                        }
                        Text(
                            text = tab,
                            style = ArtaTypography.labelLarge.copy(
                                fontWeight = if (on) FontWeight.Bold else FontWeight.Medium,
                                fontSize = 13.5.sp,
                            ),
                            color = if (on) activeFg else inactiveFg,
                        )
                    }
                }
            }
        }
    }
}

/**
 * Entrance — staggered rise-in for feed cards (25ms per index, 350ms cap,
 * 420ms expo-out). Deep pages skip the animation to protect scroll perf.
 * The animation fires ONCE per key (post id): re-entering a card while
 * scrolling re-runs an alpha/translate animation and that re-run is exactly
 * what read as "lag" — after the first play the card is pinned opaque.
 */

private val entranceEase = androidx.compose.animation.core.CubicBezierEasing(0.16f, 1f, 0.3f, 1f)

@Composable
fun Entrance(index: Int, key: String = "", content: @Composable () -> Unit) {
    val progress = remember { androidx.compose.animation.core.Animatable(1f) }
    val risePx = with(LocalDensity.current) { 18.dp.toPx() }
    val done = rememberSaveable(key) { mutableStateOf(false) }

    LaunchedEffect(key) {
        if (done.value) return@LaunchedEffect
        if (index > 8) {
            progress.snapTo(1f)
            done.value = true
            return@LaunchedEffect
        }
        progress.snapTo(0f)
        kotlinx.coroutines.delay((index * 20).coerceAtMost(280).toLong())
        progress.animateTo(1f, androidx.compose.animation.core.tween(durationMillis = 300, easing = entranceEase))
        done.value = true
    }

    // Lambda form reads the animation state in the draw phase (no recomposition).
    Box(
        Modifier.graphicsLayer {
            alpha = progress.value
            translationY = (1f - progress.value) * risePx
        },
    ) { content() }
}

/**
 * CommentComposer — reply input with the accent send button; the network
 * call lives in the card's coroutine scope (401 degrades to a toast).
 */

@Composable
fun CommentComposer(
    draft: String,
    onDraftChange: (String) -> Unit,
    sending: Boolean,
    onSend: () -> Unit,
) {
    val arta = LocalArta.current
    val ready = draft.isNotBlank() && !sending
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 10.dp),
    ) {
        // Chat-style rounded field — no underline rails.
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .weight(1f)
                .clip(RoundedCornerShape(50))
                .background(arta.surfaceMuted)
                .border(1.dp, arta.border, RoundedCornerShape(50))
                .padding(horizontal = 14.dp, vertical = 10.dp),
        ) {
            BasicTextField(
                value = draft,
                onValueChange = onDraftChange,
                singleLine = true,
                enabled = !sending,
                textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary),
                cursorBrush = SolidColor(arta.accent),
                decorationBox = { inner ->
                    if (draft.isEmpty()) {
                        Text(
                            "Write a reply…",
                            style = ArtaTypography.bodyMedium,
                            color = arta.textHandle,
                        )
                    }
                    inner()
                },
                modifier = Modifier.weight(1f),
            )
        }
        Spacer(modifier = Modifier.width(10.dp))
        // Circular accent send — dimmed until there is text.
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(50))
                .background(if (ready) arta.accent else arta.surfaceMuted)
                .border(
                    1.dp,
                    if (ready) Color.Transparent else arta.border,
                    RoundedCornerShape(50),
                )
                .clickable(enabled = ready, onClick = onSend),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.send,
                contentDescription = "Send reply",
                tint = if (ready) arta.pillIndicatorFg else arta.textHandle,
                modifier = Modifier.size(17.dp),
            )
        }
    }
}

/**
 * Fluid, hardware-accelerated shimmer brush. Sweeps across skeleton placeholders
 * with an ultra-smooth infinite linear transition.
 */
@Composable
fun rememberShimmerBrush(dark: Boolean = LocalArta.current.isDark): Brush {
    val shimmerColors = if (dark) {
        listOf(
            Color(0xFF1E1E22),
            Color(0xFF2E2E35),
            Color(0xFF1E1E22),
        )
    } else {
        listOf(
            Color(0xFFE4E4E8),
            Color(0xFFF4F4F7),
            Color(0xFFE4E4E8),
        )
    }
    val transition = rememberInfiniteTransition(label = "shimmerTransition")
    val translateAnim by transition.animateFloat(
        initialValue = -600f,
        targetValue = 1600f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "shimmerTranslate",
    )
    return Brush.linearGradient(
        colors = shimmerColors,
        start = androidx.compose.ui.geometry.Offset(translateAnim - 400f, translateAnim - 400f),
        end = androidx.compose.ui.geometry.Offset(translateAnim, translateAnim),
    )
}


