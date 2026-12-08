package cloud.artemify.mobile.ui.storefront

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import cloud.artemify.mobile.data.CmsRepository
import cloud.artemify.mobile.ui.LocalArta

data class ShopThemeColors(
    val background: Color,
    val surface: Color,
    val surfaceElevated: Color,
    val border: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val accent: Color,
    val onAccent: Color,
    val isLight: Boolean,
)

@Composable
fun rememberShopColors(): ShopThemeColors {
    val arta = LocalArta.current
    val isLight = CmsRepository.isLight(arta.isDark)
    val tone = CmsRepository.activeThemeTone

    return if (isLight) {
        ShopThemeColors(
            background = Color(0xFFFFFFFF),
            surface = Color(0xFFFFFFFF),
            surfaceElevated = Color(0xFFF5F5F7),
            border = Color(0xFFE4E4EB), // Soft luxury grey border
            textPrimary = Color(0xFF141418),
            textSecondary = Color(0xFF70707C),
            accent = Color(0xFF141418),
            onAccent = Color(0xFFFFFFFF),
            isLight = true,
        )
    } else {
        ShopThemeColors(
            background = Color(tone.bgHex),
            surface = Color(tone.surfaceHex),
            surfaceElevated = Color(0xFF1C1C24),
            border = Color(tone.borderHex),
            textPrimary = Color(tone.textHex),
            textSecondary = Color(tone.mutedHex),
            accent = Color(tone.accentHex),
            onAccent = Color(0xFF09090C),
            isLight = false,
        )
    }
}
