package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.runtime.mutableStateOf

/**
 * Manages saved (favorited) stickers and recently sent stickers across chat sessions.
 */
object StickerFavoritesManager {
    private const val PREFS = "arta_prefs"
    private const val KEY_FAV_STICKERS = "saved_favorite_stickers"
    private const val KEY_RECENT_STICKERS = "recent_stickers_list"

    val savedStickersState = mutableStateOf<List<String>>(emptyList())
    val recentStickersState = mutableStateOf<List<String>>(emptyList())
    private var initialized = false

    fun init(context: Context) {
        if (initialized) return
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val favRaw = prefs.getString(KEY_FAV_STICKERS, null)
        savedStickersState.value = favRaw?.split(",")?.filter { it.isNotBlank() } ?: emptyList()
        val recRaw = prefs.getString(KEY_RECENT_STICKERS, null)
        recentStickersState.value = recRaw?.split(",")?.filter { it.isNotBlank() } ?: emptyList()
        initialized = true
    }

    fun isSaved(slug: String): Boolean = savedStickersState.value.contains(slug)

    fun toggleSave(context: Context, slug: String): Boolean {
        init(context)
        val current = savedStickersState.value.toMutableList()
        val isNowSaved = if (current.contains(slug)) {
            current.remove(slug)
            false
        } else {
            current.add(0, slug)
            true
        }
        savedStickersState.value = current
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_FAV_STICKERS, current.joinToString(","))
            .apply()
        return isNowSaved
    }

    fun pushRecent(context: Context, slug: String) {
        init(context)
        val current = recentStickersState.value.filter { it != slug }.toMutableList()
        current.add(0, slug)
        val trimmed = current.take(40)
        recentStickersState.value = trimmed
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_RECENT_STICKERS, trimmed.joinToString(","))
            .apply()
    }
}
