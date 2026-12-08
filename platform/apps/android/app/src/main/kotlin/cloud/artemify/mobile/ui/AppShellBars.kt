package cloud.artemify.mobile.ui

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.PagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.R
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.HazeStyle
import dev.chrisbanes.haze.HazeTint
import dev.chrisbanes.haze.hazeChild

internal const val NAV_LENS_AGSL = """
    uniform shader content;
    uniform float2 uCenter;
    uniform float uRadius;
    uniform float uZoom;
    half4 main(float2 p) {
        float2 v = p - uCenter;
        float r = length(v) / max(uRadius, 1.0);
        half4 base = content.eval(p);
        // Outer scope untouched.
        if (r >= 1.0 || uZoom <= 1.001) return base;
        // Magnifier shader (Orbbloff, MIT) — round-reduced magnification:
        // the zoom fades to zero at the rim, so the sample converges to the
        // pixel itself and nothing can ever paint outside the inner scope.
        float mag = (uZoom - 1.0) / uZoom;
        mag /= (smoothstep(0.0, 1.0, r) + 1.0);
        return content.eval(uCenter + v * (1.0 - mag));
    }
"""

@androidx.annotation.RequiresApi(33)
internal object NavLensShaderCompat {
    fun createShader(agsl: String): Any? {
        return runCatching { android.graphics.RuntimeShader(agsl) }.getOrNull()
    }

    fun applyEffect(
        scope: androidx.compose.ui.graphics.GraphicsLayerScope,
        shaderInstance: Any,
        w: Float,
        h: Float,
        itemsCount: Int,
        pagerPos: Float,
        centerOffsetY: Float,
    ) {
        val shader = shaderInstance as? android.graphics.RuntimeShader ?: return
        if (w <= 0f || h <= 0f || itemsCount <= 0) return
        val slotPx = w / itemsCount
        shader.setFloatUniform(
            "uCenter",
            pagerPos * slotPx + slotPx / 2f,
            h / 2f + centerOffsetY,
        )
        shader.setFloatUniform("uRadius", slotPx / 2f)
        shader.setFloatUniform("uZoom", 1.26f)
        scope.renderEffect = android.graphics.RenderEffect
            .createRuntimeShaderEffect(shader, "content")
            .asComposeRenderEffect()
    }
}

@Composable
internal fun AppShellTopBar(
    tab: Tab,
    dark: Boolean,
    onToggleTheme: () -> Unit,
    searchQuery: String,
    onSearchQueryChange: (String) -> Unit,
    onOpenSearch: () -> Unit,
    onCloseSearch: () -> Unit = {},
    searchFocus: FocusRequester,
    effectiveStatusBar: Dp,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    if (tab == Tab.LOGIN) return

    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(arta.background.copy(alpha = 0.94f))
            .padding(
                top = effectiveStatusBar + 6.dp,
                start = 12.dp,
                end = 12.dp,
                bottom = 8.dp,
            ),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Image(
            painter = painterResource(if (dark) R.drawable.app_logo_full else R.drawable.app_logo),
            contentDescription = "Artemify",
            modifier = Modifier.height(30.dp),
        )
        Crossfade(
            targetState = (tab == Tab.SEARCH),
            animationSpec = tween(180),
            modifier = Modifier.weight(1f),
            label = "searchFade",
        ) { isSearching ->
            if (isSearching) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .clip(RoundedCornerShape(21.dp))
                        .background(arta.surfaceMuted)
                        .border(1.dp, arta.accent.copy(alpha = 0.5f), RoundedCornerShape(21.dp))
                        .padding(horizontal = 12.dp),
                ) {
                    Icon(
                        imageVector = ArtaIcons.search,
                        contentDescription = "Search",
                        tint = arta.accent,
                        modifier = Modifier.size(17.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    BasicTextField(
                        value = searchQuery,
                        onValueChange = onSearchQueryChange,
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary),
                        cursorBrush = SolidColor(arta.accent),
                        modifier = Modifier
                            .weight(1f)
                            .focusRequester(searchFocus),
                        decorationBox = { innerTextField ->
                            if (searchQuery.isEmpty()) {
                                Text(
                                    "Search people, posts…",
                                    style = ArtaTypography.bodyMedium,
                                    color = arta.textHandle,
                                    maxLines = 1,
                                )
                            }
                            innerTextField()
                        },
                    )
                    if (searchQuery.isNotEmpty()) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Clear",
                            tint = arta.textHandle,
                            modifier = Modifier
                                .size(18.dp)
                                .clip(CircleShape)
                                .clickable { onSearchQueryChange("") },
                        )
                    } else {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Close",
                            tint = arta.textHandle,
                            modifier = Modifier
                                .size(18.dp)
                                .clip(CircleShape)
                                .clickable {
                                    onSearchQueryChange("")
                                    onCloseSearch()
                                },
                        )
                    }
                }
            } else {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .clip(RoundedCornerShape(21.dp))
                        .background(arta.surfaceMuted)
                        .border(1.dp, arta.border, RoundedCornerShape(21.dp))
                        .clickable { onOpenSearch() }
                        .padding(horizontal = 12.dp),
                ) {
                    Icon(
                        imageVector = ArtaIcons.search,
                        contentDescription = "Search",
                        tint = arta.textHandle,
                        modifier = Modifier.size(17.dp),
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        "Search people, posts…",
                        style = ArtaTypography.bodyMedium,
                        color = arta.textHandle,
                        maxLines = 1,
                    )
                }
            }
        }
        val rotation = remember { Animatable(if (dark) 0f else 180f) }
        LaunchedEffect(dark) {
            rotation.animateTo(
                if (dark) 0f else 180f,
                tween(durationMillis = 380),
            )
        }
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .clickable { onToggleTheme() }
                .padding(6.dp),
            contentAlignment = Alignment.Center,
        ) {
            val switched = if (dark) ArtaIcons.moon else ArtaIcons.sun
            Icon(
                imageVector = switched,
                contentDescription = "Toggle theme",
                tint = arta.textPrimary,
                modifier = Modifier
                    .height(20.dp)
                    .graphicsLayer {
                        rotationZ = rotation.value
                        alpha = 0.4f + 0.6f * (1f - (rotation.value / 180f).let { if (it > 1f) 2f - it else it })
                    },
            )
        }
    }
}

@Composable
internal fun AppShellBottomBar(
    tab: Tab,
    pagerState: PagerState,
    hazeState: HazeState,
    navBar: Dp,
    arta: ArtaColors,
    onNavTo: (Tab, String?) -> Unit,
    modifier: Modifier = Modifier,
) {
    val navShape = RoundedCornerShape(50)
    val navLensShader: Any? = remember {
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            NavLensShaderCompat.createShader(NAV_LENS_AGSL)
        } else null
    }
    val navItems = listOf(
        Triple(Tab.FEED, "Feed", 0),
        Triple(Tab.EXPLORE, "Explore", 1),
        Triple(Tab.MESSAGES, "Messages", 2),
        Triple(Tab.PROFILE, "Profile", 3),
    )
    val itemHeight = 52.dp
    val navRim = Brush.verticalGradient(
        if (arta.isDark) {
            listOf(Color(0x59FFFFFF), Color(0x0FFFFFFF), Color.Transparent)
        } else {
            listOf(
                Color(0xFFFFFFFF),
                Color(0x59FFFFFF),
                Color.Transparent,
            )
        },
    )
    val dropletBg = Brush.verticalGradient(
        if (arta.isDark) {
            listOf(Color(0x2BFFFFFF), Color(0x14FFFFFF))
        } else {
            listOf(Color(0xFFD8D9DE), Color(0xFFCDCFD6))
        },
    )
    val dropletRim = Brush.verticalGradient(
        if (arta.isDark) {
            listOf(Color(0x33FFFFFF), Color.Transparent)
        } else {
            listOf(Color.Transparent, Color(0x99FFFFFF))
        },
    )
    Box(
        modifier = modifier
            .padding(bottom = navBar + 10.dp)
            .padding(horizontal = 12.dp)
            .clip(navShape)
            .hazeChild(
                state = hazeState,
                style = HazeStyle(
                    backgroundColor = arta.background,
                    tints = listOf(
                        HazeTint(
                            if (arta.isDark) {
                                arta.background.copy(alpha = 0.58f)
                            } else {
                                Color(0xFFE9E9EC).copy(alpha = 0.93f)
                            },
                        ),
                    ),
                    blurRadius = 30.dp,
                ),
            )
            .border(1.dp, navRim, navShape)
            .padding(5.dp),
    ) {
        BoxWithConstraints(
            modifier = Modifier.height(itemHeight),
        ) {
            val slot = maxWidth / navItems.size
            val pagerPos = pagerState.currentPage + pagerState.currentPageOffsetFraction
            Box(
                modifier = Modifier
                    .offset(x = slot * pagerPos)
                    .width(slot)
                    .height(itemHeight)
                    .clip(RoundedCornerShape(50))
                    .background(dropletBg)
                    .border(1.dp, dropletRim, RoundedCornerShape(50)),
            )
            Box(
                modifier = Modifier
                    .offset(y = (-10).dp)
                    .fillMaxWidth()
                    .height(itemHeight + 20.dp)
                    .clipToBounds()
                    .graphicsLayer {
                        if (android.os.Build.VERSION.SDK_INT >= 33 && navLensShader != null) {
                            val w = size.width
                            val h = size.height
                            val pagerPosNow = pagerState.currentPage + pagerState.currentPageOffsetFraction
                            NavLensShaderCompat.applyEffect(
                                this,
                                navLensShader,
                                w,
                                h,
                                navItems.size,
                                pagerPosNow,
                                5.dp.toPx(),
                            )
                        }
                    },
            ) {
                Row(modifier = Modifier.padding(top = 10.dp)) {
                    navItems.forEachIndexed { _, (item, label, iconIndex) ->
                        val glyph = ArtaIcons.nav[iconIndex]
                        val selected = tab == item
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                            modifier = Modifier
                                .width(slot)
                                .height(itemHeight)
                                .padding(top = 5.dp)
                                .clickable(
                                    interactionSource = remember { MutableInteractionSource() },
                                    indication = null,
                                ) {
                                    if (item == Tab.PROFILE) {
                                        onNavTo(Tab.PROFILE, null)
                                    } else {
                                        onNavTo(item, null)
                                    }
                                },
                        ) {
                            Icon(
                                imageVector = glyph.second,
                                contentDescription = label,
                                tint = if (selected) arta.textPrimary else arta.textHandle,
                                modifier = Modifier.height(20.dp),
                            )
                            Spacer(Modifier.height(3.dp))
                            Text(
                                label,
                                style = ArtaTypography.labelSmall,
                                color = if (selected) arta.textPrimary else arta.textHandle,
                                fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                                letterSpacing = (-0.1).sp,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}
