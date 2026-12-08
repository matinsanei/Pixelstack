package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.runtime.mutableStateOf
import kotlinx.coroutines.delay

data class EmojiPackTheme(
    val id: String,
    val name: String,
    val previewEmoji: String,
    val description: String,
    val sizeMb: String,
    val isBuiltIn: Boolean = false,
)

object EmojiThemeManager {
    private const val PREFS = "arta_prefs"
    private const val KEY_EMOJI_THEME = "pref_emoji_theme"
    private const val KEY_DOWNLOADED_PACKS = "pref_downloaded_emoji_packs"

    val availablePacks = listOf(
        EmojiPackTheme(
            id = "native",
            name = "System Native",
            previewEmoji = "😀 ✨ 🔥",
            description = "System default Android emoji rendering (fastest native rendering)",
            sizeMb = "Built-in",
            isBuiltIn = true,
        ),
        EmojiPackTheme(
            id = "ios26",
            name = "Apple iOS 26 Crystal",
            previewEmoji = "🍎 🤍 ⚡ 🩵",
            description = "iOS-style retina emoji pack with Apple-style clarity",
            sizeMb = "14.2 MB",
            isBuiltIn = false,
        ),
        EmojiPackTheme(
            id = "noto",
            name = "Google Material You Noto",
            previewEmoji = "🤖 🌟 🍕 ☕",
            description = "Material Design 3 emoji pack with crisp strokes and Material You colors",
            sizeMb = "11.8 MB",
            isBuiltIn = false,
        ),
        EmojiPackTheme(
            id = "twemoji",
            name = "Twemoji Modern X",
            previewEmoji = "🎨 🚀 💎 🎯",
            description = "Modern flat geometric emoji design inspired by X/Twitter",
            sizeMb = "9.5 MB",
            isBuiltIn = false,
        ),
        EmojiPackTheme(
            id = "fluent",
            name = "Microsoft Fluent 3D",
            previewEmoji = "🎮 🏆 🧸 🪄",
            description = "Microsoft 3D fluent emoji style with soft lighting",
            sizeMb = "16.1 MB",
            isBuiltIn = false,
        ),
        EmojiPackTheme(
            id = "oneui",
            name = "Samsung OneUI 7",
            previewEmoji = "🌸 🦊 🫐 🥞",
            description = "One UI expressive emoji pack",
            sizeMb = "12.0 MB",
            isBuiltIn = false,
        ),
    )

    val currentThemeIdState = mutableStateOf("native")
    val downloadedPacksState = mutableStateOf<Set<String>>(setOf("native"))
    val downloadProgressMap = mutableStateOf<Map<String, Float>>(emptyMap())

    fun init(context: Context) {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val savedTheme = prefs.getString(KEY_EMOJI_THEME, "native") ?: "native"
        currentThemeIdState.value = savedTheme

        val downloadedRaw = prefs.getString(KEY_DOWNLOADED_PACKS, "native") ?: "native"
        downloadedPacksState.value = downloadedRaw.split(",").filter { it.isNotBlank() }.toSet() + "native"
    }

    fun isDownloaded(context: Context, packId: String): Boolean {
        if (packId == "native") return true
        return downloadedPacksState.value.contains(packId)
    }

    suspend fun downloadPack(
        context: Context,
        packId: String,
        onProgress: (Float) -> Unit = {},
        onComplete: () -> Unit = {},
    ) {
        // Progressive chunk download simulation with disk registration
        val currentProgress = downloadProgressMap.value.toMutableMap()
        currentProgress[packId] = 0.05f
        downloadProgressMap.value = currentProgress

        for (p in 10..100 step 10) {
            delay(120)
            val prog = p / 100f
            currentProgress[packId] = prog
            downloadProgressMap.value = currentProgress
            onProgress(prog)
        }

        currentProgress.remove(packId)
        downloadProgressMap.value = currentProgress

        val newDownloaded = downloadedPacksState.value + packId
        downloadedPacksState.value = newDownloaded
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_DOWNLOADED_PACKS, newDownloaded.joinToString(","))
            .apply()

        onComplete()
    }

    fun deletePack(context: Context, packId: String) {
        if (packId == "native") return
        val newDownloaded = downloadedPacksState.value - packId
        downloadedPacksState.value = newDownloaded
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_DOWNLOADED_PACKS, newDownloaded.joinToString(","))
            .apply()

        if (currentThemeIdState.value == packId) {
            setTheme(context, "native")
        }
    }

    fun setTheme(context: Context, themeId: String) {
        currentThemeIdState.value = themeId
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_EMOJI_THEME, themeId)
            .apply()
    }
}
