package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.R

/**
 * Theme — token parity with the web client (globals.css):
 * dark default, orange accent, Arad static weights for Persian-first type.
 */

/**
 * Arad ships as static instances — the variable file defaults to wght=100
 * (Thin) on Android, which made every string feather-light. Mapping the
 * five static TTFs keeps real weights everywhere.
 */
val AradFont = FontFamily(
    Font(R.font.arad_400, FontWeight.Normal),
    Font(R.font.arad_500, FontWeight.Medium),
    Font(R.font.arad_600, FontWeight.SemiBold),
    Font(R.font.arad_700, FontWeight.Bold),
    Font(R.font.arad_800, FontWeight.ExtraBold),
)

// ── ArtaTheme colors (web parity + layered surfaces) ───────────────────────

class ArtaColors(
    val isDark: Boolean,
    val background: Color,
    // Posts sit 3% darker than the background on light (elevated on dark);
    // replies sit a step darker again on light / lighter again on dark.
    val postBackground: Color,
    val replyBackground: Color,
    val surfaceMuted: Color,
    /** TabPill container (web --color-background-tertiary). */
    val tertiary: Color,
    /** Opaque panel that sits on the page (login sheet, dialogs). */
    val cardSurface: Color,
    /** Input fill: a step above cardSurface so fields read as wells. */
    val fieldSurface: Color,
    val textPrimary: Color,
    val textHandle: Color,
    val border: Color,
    val accent: Color,
    /** Accent reserved for text/glyphs — never the fill accent (fails 4.5:1). */
    val accentText: Color,
    /** Ink that sits on top of an accent fill. */
    val onAccent: Color,
    val danger: Color,
    val pillIndicatorFg: Color,
    val scrim: Color,
)

object AppThemeEngine {
    val accentHexState = androidx.compose.runtime.mutableStateOf("#2481CC")

    fun init(context: android.content.Context) {
        val saved = context.getSharedPreferences("arta_prefs", android.content.Context.MODE_PRIVATE)
            .getString("pref_accent_color", "#2481CC") ?: "#2481CC"
        accentHexState.value = saved
    }

    fun setAccent(hex: String, context: android.content.Context) {
        accentHexState.value = hex
        context.getSharedPreferences("arta_prefs", android.content.Context.MODE_PRIVATE)
            .edit()
            .putString("pref_accent_color", hex)
            .apply()
    }
}

fun buildArtaColors(isDark: Boolean, accentHex: String): ArtaColors {
    val accentColor = runCatching { Color(android.graphics.Color.parseColor(accentHex)) }.getOrDefault(Color(0xFF2481CC))
    return if (isDark) {
        ArtaColors(
            isDark = true,
            background = Color(0xFF000000),
            postBackground = Color(0xFF111113),
            replyBackground = Color(0xFF1B1B1E),
            surfaceMuted = Color(0xFF18181B),
            tertiary = Color(0xFF18181B),
            cardSurface = Color(0xFF121215),
            fieldSurface = Color(0xFF1B1B1F),
            textPrimary = Color(0xFFFAFAFA),
            textHandle = Color(0xFFA1A1AA),
            border = Color(0x14FFFFFF),
            accent = accentColor,
            accentText = accentColor,
            onAccent = Color(0xFF0A0A0A),
            danger = Color(0xFFFF6B6B),
            pillIndicatorFg = Color(0xFFFFFFFF),
            scrim = Color(0x99000000),
        )
    } else {
        ArtaColors(
            isDark = false,
            background = Color(0xFFFFFFFF),
            postBackground = Color(0xFFF7F7F8),
            replyBackground = Color(0xFFF1F1F3),
            surfaceMuted = Color(0xFFF7F7F8),
            tertiary = Color(0xFFEFEFEF),
            cardSurface = Color(0xFFFFFFFF),
            fieldSurface = Color(0xFFF7F7F8),
            textPrimary = Color(0xFF0A0A0A),
            textHandle = Color(0xFF71717A),
            border = Color(0xFFE4E4E7),
            accent = accentColor,
            accentText = accentColor,
            onAccent = Color(0xFFFFFFFF),
            danger = Color(0xFFD92D20),
            pillIndicatorFg = Color(0xFFFFFFFF),
            scrim = Color(0x99FFFFFF),
        )
    }
}

val DarkColors = buildArtaColors(true, "#2481CC")
val LightColors = buildArtaColors(false, "#2481CC")

val LocalArta = staticCompositionLocalOf { DarkColors }

/**
 * The TARGET palette flag (not the interpolated one). Heavy surfaces — the
 * wallpaper doodle, blurred wallpaper layers — key off this so the 380ms
 * palette crossfade does not force a full-screen re-raster every frame.
 */
val LocalArtaTargetDark = staticCompositionLocalOf { true }

/**
 * Animated palette interpolation — the entire color surface crossfades
 * between light and dark (user request: theme switching must never snap).
 */
private fun mixColors(a: ArtaColors, b: ArtaColors, t: Float): ArtaColors = ArtaColors(
    isDark = t >= 0.5f,
    background = lerp(a.background, b.background, t),
    postBackground = lerp(a.postBackground, b.postBackground, t),
    replyBackground = lerp(a.replyBackground, b.replyBackground, t),
    surfaceMuted = lerp(a.surfaceMuted, b.surfaceMuted, t),
    tertiary = lerp(a.tertiary, b.tertiary, t),
    cardSurface = lerp(a.cardSurface, b.cardSurface, t),
    fieldSurface = lerp(a.fieldSurface, b.fieldSurface, t),
    textPrimary = lerp(a.textPrimary, b.textPrimary, t),
    textHandle = lerp(a.textHandle, b.textHandle, t),
    border = lerp(a.border, b.border, t),
    accent = lerp(a.accent, b.accent, t),
    accentText = lerp(a.accentText, b.accentText, t),
    onAccent = lerp(a.onAccent, b.onAccent, t),
    danger = lerp(a.danger, b.danger, t),
    pillIndicatorFg = lerp(a.pillIndicatorFg, b.pillIndicatorFg, t),
    scrim = lerp(a.scrim, b.scrim, t),
)

/**
 * LocalMediaViewer — opens the full-screen media/post viewer:
 * (imageUrls, startAt) -> Unit. Provided by AppShell; elsewhere it is a
 * no-op so previews stay lightweight.
 */
typealias MediaViewerOpener = (images: List<String>, startAt: Int) -> Unit

val LocalMediaViewer: androidx.compose.runtime.ProvidableCompositionLocal<MediaViewerOpener> =
    staticCompositionLocalOf { { _, _ -> } }

/**
 * LocalPluginViewer — opens the full-screen plugin viewer from the native
 * peek cards (ex-WebView posts). Provided by AppShell; default is a no-op.
 */
typealias PluginViewerOpener = (request: PluginRequest) -> Unit

val LocalPluginViewer: androidx.compose.runtime.ProvidableCompositionLocal<PluginViewerOpener> =
    staticCompositionLocalOf { { _ -> } }

typealias StoryViewerOpener = (authorUsername: String) -> Unit

val LocalStoryViewer: androidx.compose.runtime.ProvidableCompositionLocal<StoryViewerOpener> =
    staticCompositionLocalOf { { _ -> } }

// ── Typography — Dynamic Font Support, Arad default, Persian-first scale ────

object ArtaTypography {
    private val currentFamily: FontFamily
        get() = DynamicFontManager.currentFontFamilyState.value

    val bodyLarge: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(470), fontSize = 15.sp, lineHeight = 23.sp)

    val bodyMedium: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(440), fontSize = 14.sp, lineHeight = 21.sp)

    val bodySmall: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(400), fontSize = 12.sp, lineHeight = 18.sp)

    val titleLarge: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(720), fontSize = 21.sp, lineHeight = 28.sp)

    val titleMedium: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(680), fontSize = 16.sp, lineHeight = 23.sp)

    val titleSmall: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(620), fontSize = 13.sp, lineHeight = 19.sp)

    val labelLarge: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(620), fontSize = 13.sp)

    val labelMedium: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(560), fontSize = 12.sp)

    val labelSmall: TextStyle
        get() = TextStyle(fontFamily = currentFamily, fontWeight = FontWeight(520), fontSize = 10.sp)

    fun toMaterialTypography(): androidx.compose.material3.Typography {
        return androidx.compose.material3.Typography(
            bodyLarge = bodyLarge,
            bodyMedium = bodyMedium,
            bodySmall = bodySmall,
            titleLarge = titleLarge,
            titleMedium = titleMedium,
            titleSmall = titleSmall,
            labelLarge = labelLarge,
            labelMedium = labelMedium,
            labelSmall = labelSmall,
        )
    }
}

@Composable
fun ArtaTheme(dark: Boolean, content: @Composable () -> Unit) {
    val accentHex = AppThemeEngine.accentHexState.value
    val targetDark = remember(accentHex) { buildArtaColors(true, accentHex) }
    val targetLight = remember(accentHex) { buildArtaColors(false, accentHex) }

    // Springs are too bouncy for color; a smooth 380ms tween reads "liquid".
    val progress = remember { Animatable(if (dark) 1f else 0f) }
    LaunchedEffect(dark) {
        progress.animateTo(if (dark) 1f else 0f, tween(durationMillis = 380))
    }
    val colors = when (progress.value) {
        0f -> targetLight
        1f -> targetDark
        else -> mixColors(targetLight, targetDark, progress.value)
    }
    androidx.compose.runtime.CompositionLocalProvider(
        LocalArta provides colors,
        LocalArtaTargetDark provides dark,
    ) {
        MaterialTheme(
            colorScheme = if (colors.isDark) darkColorScheme(
                primary = colors.accent,
                background = colors.background,
                surface = colors.background,
                onBackground = colors.textPrimary,
                onSurface = colors.textPrimary,
            ) else lightColorScheme(
                primary = colors.accent,
                background = colors.background,
                surface = colors.background,
                onBackground = colors.textPrimary,
                onSurface = colors.textPrimary,
            ),
            typography = ArtaTypography.toMaterialTypography(),
            content = content,
        )
    }
}
