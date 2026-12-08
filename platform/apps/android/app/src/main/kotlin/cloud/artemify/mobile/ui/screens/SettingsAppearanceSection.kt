package cloud.artemify.mobile.ui.screens

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.AppThemeEngine
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.DynamicFontManager
import cloud.artemify.mobile.ui.EmojiThemeManager
import kotlinx.coroutines.launch

@Composable
fun AppearanceFontsSection(
    arta: ArtaColors,
    context: Context,
    onFlash: (String) -> Unit,
) {
    val prefs = remember { context.getSharedPreferences("arta_prefs", Context.MODE_PRIVATE) }
    val scope = rememberCoroutineScope()

    var doodleEnabled by remember { mutableStateOf(prefs.getBoolean("pref_doodle_enabled", true)) }
    var doodleMode by remember { mutableStateOf(prefs.getString("pref_doodle_color_mode", "accent") ?: "accent") }
    var selectedAccentHex by remember { mutableStateOf(prefs.getString("pref_accent_color", "#2481CC") ?: "#2481CC") }

    val activeFontId = DynamicFontManager.activeFontIdState.value
    val downloadProgressMap = DynamicFontManager.downloadProgress.value
    val currentEmojiThemeId = EmojiThemeManager.currentThemeIdState.value

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // ── Accent Color Swatches ──────────────────────────────────────────
        SettingsCard {
            Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp)) {
                Text("Theme accent", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = arta.textPrimary)
                Text("Choose your primary aesthetic color", fontSize = 12.sp, color = arta.textHandle)
                Spacer(Modifier.height(10.dp))
                val colorSwatches = listOf(
                    "#2481CC" to Color(0xFF2481CC), // Artemify Blue (Default)
                    "#FF7A1A" to Color(0xFFFF7A1A), // Artemify Orange
                    "#5865F2" to Color(0xFF5865F2), // Blurple
                    "#10B981" to Color(0xFF10B981), // Emerald Green
                    "#8B5CF6" to Color(0xFF8B5CF6), // Cyber Purple
                    "#EF4444" to Color(0xFFEF4444), // Crimson Red
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    colorSwatches.forEach { (hex, color) ->
                        val isSel = selectedAccentHex.equals(hex, ignoreCase = true)
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(36.dp)
                                .clip(CircleShape)
                                .background(color)
                                .clickable {
                                    selectedAccentHex = hex
                                    AppThemeEngine.setAccent(hex, context)
                                    onFlash("Theme accent updated!")
                                },
                        ) {
                            if (isSel) {
                                Text("✓", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                            }
                        }
                    }
                }
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            // Doodle toggle
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        val v = !doodleEnabled
                        doodleEnabled = v
                        prefs.edit().putBoolean("pref_doodle_enabled", v).apply()
                        onFlash("Wallpaper pattern " + if (v) "enabled" else "disabled")
                    }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text("Chat wallpaper doodle", fontSize = 14.sp, color = arta.textPrimary)
                    Text("Display subtle background pattern in chats", fontSize = 12.sp, color = arta.textHandle)
                }
                Switch(
                    checked = doodleEnabled,
                    onCheckedChange = { v ->
                        doodleEnabled = v
                        prefs.edit().putBoolean("pref_doodle_enabled", v).apply()
                    },
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }

            if (doodleEnabled) {
                Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            val next = if (doodleMode == "accent") "monochrome" else "accent"
                            doodleMode = next
                            prefs.edit().putString("pref_doodle_color_mode", next).apply()
                            onFlash("Doodle color: " + (if (next == "accent") "Theme Accent" else "Monochrome"))
                        }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Doodle pattern color", fontSize = 14.sp, color = arta.textPrimary)
                        Text("Tint doodle lines with theme accent or monochrome", fontSize = 12.sp, color = arta.textHandle)
                    }
                    Text(
                        if (doodleMode == "monochrome") "Monochrome" else "Theme Accent",
                        style = ArtaTypography.labelMedium,
                        color = arta.accentText,
                    )
                }
            }
        }

        // ── Downloadable Fonts Section ─────────────────────────────────────
        SettingsCard {
            Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("App Fonts & Typography", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = arta.textPrimary)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        "Downloadable",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = arta.accentText,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(arta.accent.copy(alpha = 0.12f))
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
                Text(
                    "Default app font is Arad. Other typefaces can be dynamically downloaded and switched without bloating the base APK.",
                    fontSize = 12.sp,
                    color = arta.textHandle,
                    modifier = Modifier.padding(top = 4.dp, bottom = 12.dp),
                )

                DynamicFontManager.availableFonts.forEachIndexed { index, font ->
                    val isDownloaded = DynamicFontManager.isDownloaded(context, font.id)
                    val isActive = activeFontId == font.id
                    val isDownloading = downloadProgressMap.containsKey(font.id)
                    val progress = downloadProgressMap[font.id] ?: 0f

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 8.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    font.persianName,
                                    fontSize = 14.sp,
                                    fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isActive) arta.accentText else arta.textPrimary,
                                )
                                if (font.isBuiltIn) {
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        "Default",
                                        fontSize = 10.sp,
                                        color = arta.textHandle,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(4.dp))
                                            .background(arta.border)
                                            .padding(horizontal = 5.dp, vertical = 1.dp),
                                    )
                                }
                            }
                            Text(
                                font.sampleText,
                                fontSize = 11.sp,
                                color = arta.textHandle,
                                maxLines = 1,
                                modifier = Modifier.padding(top = 2.dp),
                            )
                        }

                        Spacer(Modifier.width(10.dp))

                        if (isActive) {
                            Text(
                                "✓ Active",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = arta.accentText,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(arta.accent.copy(alpha = 0.15f))
                                    .border(1.dp, arta.accent.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                            )
                        } else if (isDownloading) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CircularProgressIndicator(
                                    progress = { progress },
                                    color = arta.accent,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("${(progress * 100).toInt()}%", fontSize = 11.sp, color = arta.accentText)
                            }
                        } else if (isDownloaded) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    "Apply",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = arta.textPrimary,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(arta.border)
                                        .clickable {
                                            DynamicFontManager.applyFont(context, font.id)
                                            onFlash("Font ${font.persianName} applied")
                                        }
                                        .padding(horizontal = 12.dp, vertical = 6.dp),
                                )
                                if (!font.isBuiltIn) {
                                    Spacer(Modifier.width(6.dp))
                                    Icon(
                                        imageVector = ArtaIcons.close,
                                        contentDescription = "Delete",
                                        tint = arta.danger,
                                        modifier = Modifier
                                            .size(24.dp)
                                            .clip(CircleShape)
                                            .clickable {
                                                DynamicFontManager.deleteFont(context, font.id)
                                                onFlash("Font deleted")
                                            }
                                            .padding(4.dp),
                                    )
                                }
                            }
                        } else {
                            Text(
                                "Download",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = arta.accentText,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(arta.accent.copy(alpha = 0.12f))
                                    .border(1.dp, arta.accent.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                                    .clickable {
                                        scope.launch {
                                            DynamicFontManager.downloadFont(
                                                context = context,
                                                font = font,
                                                onSuccess = { onFlash("Font ${font.persianName} downloaded and applied") },
                                                onError = { err -> onFlash("Download failed: $err") },
                                            )
                                        }
                                    }
                                    .padding(horizontal = 12.dp, vertical = 6.dp),
                            )
                        }
                    }
                    if (index < DynamicFontManager.availableFonts.lastIndex) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border.copy(alpha = 0.5f)))
                    }
                }
            }
        }

        // ── Downloadable Emoji Pack Themes Section ────────────────────────
        SettingsCard {
            Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Emoji Packs & Style", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = arta.textPrimary)
                    Spacer(Modifier.width(8.dp))
                    Text(
                        "Downloadable",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = arta.accentText,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(arta.accent.copy(alpha = 0.12f))
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
                Text(
                    "Download and switch emoji packs (Apple iOS 26, Google Noto, Twemoji, Fluent 3D, OneUI) dynamically.",
                    fontSize = 12.sp,
                    color = arta.textHandle,
                    modifier = Modifier.padding(top = 4.dp, bottom = 12.dp),
                )

                val emojiProgressMap = EmojiThemeManager.downloadProgressMap.value

                EmojiThemeManager.availablePacks.forEachIndexed { index, pack ->
                    val isDownloaded = EmojiThemeManager.isDownloaded(context, pack.id)
                    val isActive = currentEmojiThemeId == pack.id
                    val isDownloading = emojiProgressMap.containsKey(pack.id)
                    val progress = emojiProgressMap[pack.id] ?: 0f

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 8.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    pack.name,
                                    fontSize = 14.sp,
                                    fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isActive) arta.accentText else arta.textPrimary,
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    pack.previewEmoji,
                                    fontSize = 13.sp,
                                )
                                if (pack.isBuiltIn) {
                                    Spacer(Modifier.width(6.dp))
                                    Text(
                                        "Default",
                                        fontSize = 10.sp,
                                        color = arta.textHandle,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(4.dp))
                                            .background(arta.border)
                                            .padding(horizontal = 5.dp, vertical = 1.dp),
                                    )
                                }
                            }
                            Text(
                                "${pack.description} • ${pack.sizeMb}",
                                fontSize = 11.sp,
                                color = arta.textHandle,
                                maxLines = 1,
                                modifier = Modifier.padding(top = 2.dp),
                            )
                        }

                        Spacer(Modifier.width(10.dp))

                        if (isActive) {
                            Text(
                                "✓ Active",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = arta.accentText,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(arta.accent.copy(alpha = 0.15f))
                                    .border(1.dp, arta.accent.copy(alpha = 0.4f), RoundedCornerShape(8.dp))
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                            )
                        } else if (isDownloading) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CircularProgressIndicator(
                                    progress = { progress },
                                    color = arta.accent,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp),
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("${(progress * 100).toInt()}%", fontSize = 11.sp, color = arta.accentText)
                            }
                        } else if (isDownloaded) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    "Apply",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = arta.textPrimary,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(arta.border)
                                        .clickable {
                                            EmojiThemeManager.setTheme(context, pack.id)
                                            onFlash("Emoji pack changed to ${pack.name}")
                                        }
                                        .padding(horizontal = 12.dp, vertical = 6.dp),
                                    )
                                if (!pack.isBuiltIn) {
                                    Spacer(Modifier.width(6.dp))
                                    Icon(
                                        imageVector = ArtaIcons.close,
                                        contentDescription = "Delete",
                                        tint = arta.danger,
                                        modifier = Modifier
                                            .size(24.dp)
                                            .clip(CircleShape)
                                            .clickable {
                                                EmojiThemeManager.deletePack(context, pack.id)
                                                onFlash("Emoji pack deleted")
                                            }
                                            .padding(4.dp),
                                    )
                                }
                            }
                        } else {
                            Text(
                                "Download",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = arta.accentText,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(arta.accent.copy(alpha = 0.12f))
                                    .border(1.dp, arta.accent.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                                    .clickable {
                                        scope.launch {
                                            EmojiThemeManager.downloadPack(
                                                context = context,
                                                packId = pack.id,
                                                onComplete = {
                                                    onFlash("${pack.name} downloaded! Tap Apply to use.")
                                                },
                                            )
                                        }
                                    }
                                    .padding(horizontal = 12.dp, vertical = 6.dp),
                            )
                        }
                    }
                    if (index < EmojiThemeManager.availablePacks.lastIndex) {
                        Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border.copy(alpha = 0.5f)))
                    }
                }
            }
        }
    }
}
