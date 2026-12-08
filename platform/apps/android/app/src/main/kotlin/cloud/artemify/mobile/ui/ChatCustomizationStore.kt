package cloud.artemify.mobile.ui

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class CustomChatFolder(
    val id: String,
    val name: String,
    val filterType: String, // "all", "unread", "groups", "dms", "channels", "bots", "archived"
    val enabled: Boolean = true,
)

object ChatCustomizationStore {
    private const val PREFS = "arta_prefs"
    private const val KEY_PINNED = "chat_pinned_keys"
    private const val KEY_ARCHIVED = "chat_archived_keys"
    private const val KEY_FOLDERS = "chat_custom_folders"

    val defaultFolders = listOf(
        CustomChatFolder(id = "all", name = "All", filterType = "all"),
        CustomChatFolder(id = "unread", name = "Unread", filterType = "unread"),
        CustomChatFolder(id = "groups", name = "Groups", filterType = "groups"),
        CustomChatFolder(id = "dms", name = "DMs", filterType = "dms"),
        CustomChatFolder(id = "channels", name = "Channels", filterType = "channels"),
        CustomChatFolder(id = "bots", name = "Bots", filterType = "bots"),
        CustomChatFolder(id = "archived", name = "Archived", filterType = "archived"),
    )

    fun getPinned(context: Context): Set<String> {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return sp.getStringSet(KEY_PINNED, emptySet()) ?: emptySet()
    }

    fun togglePin(context: Context, key: String): Boolean {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val current = (sp.getStringSet(KEY_PINNED, emptySet()) ?: emptySet()).toMutableSet()
        val willPin = !current.contains(key)
        if (willPin) current.add(key) else current.remove(key)
        sp.edit().putStringSet(KEY_PINNED, current).apply()
        return willPin
    }

    fun getArchived(context: Context): Set<String> {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return sp.getStringSet(KEY_ARCHIVED, emptySet()) ?: emptySet()
    }

    fun toggleArchive(context: Context, key: String): Boolean {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val current = (sp.getStringSet(KEY_ARCHIVED, emptySet()) ?: emptySet()).toMutableSet()
        val willArchive = !current.contains(key)
        if (willArchive) current.add(key) else current.remove(key)
        sp.edit().putStringSet(KEY_ARCHIVED, current).apply()
        return willArchive
    }

    fun getSpaceIcon(context: Context, roomKey: String): String? {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        return sp.getString("space_icon_$roomKey", null)
    }

    fun setSpaceIcon(context: Context, roomKey: String, iconId: String) {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        sp.edit().putString("space_icon_$roomKey", iconId).apply()
    }

    fun getFolders(context: Context): List<CustomChatFolder> {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val raw = sp.getString(KEY_FOLDERS, null) ?: return defaultFolders
        return try {
            val arr = JSONArray(raw)
            val list = mutableListOf<CustomChatFolder>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                list.add(
                    CustomChatFolder(
                        id = obj.getString("id"),
                        name = obj.getString("name"),
                        filterType = obj.getString("filterType"),
                        enabled = obj.optBoolean("enabled", true),
                    )
                )
            }
            if (list.isEmpty()) defaultFolders else list
        } catch (_: Exception) {
            defaultFolders
        }
    }

    fun saveFolders(context: Context, folders: List<CustomChatFolder>) {
        val sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val arr = JSONArray()
        folders.forEach { f ->
            val obj = JSONObject()
            obj.put("id", f.id)
            obj.put("name", f.name)
            obj.put("filterType", f.filterType)
            obj.put("enabled", f.enabled)
            arr.put(obj)
        }
        sp.edit().putString(KEY_FOLDERS, arr.toString()).apply()
    }

    fun addFolder(context: Context, name: String, filterType: String): List<CustomChatFolder> {
        val current = getFolders(context).toMutableList()
        val id = "folder-" + System.currentTimeMillis()
        current.add(CustomChatFolder(id = id, name = name, filterType = filterType, enabled = true))
        saveFolders(context, current)
        return current
    }

    fun toggleFolder(context: Context, id: String): List<CustomChatFolder> {
        val current = getFolders(context).map {
            if (it.id == id) it.copy(enabled = !it.enabled) else it
        }
        saveFolders(context, current)
        return current
    }

    fun deleteFolder(context: Context, id: String): List<CustomChatFolder> {
        val current = getFolders(context).filter { it.id != id }
        val finalFolders = if (current.isEmpty()) defaultFolders else current
        saveFolders(context, finalFolders)
        return finalFolders
    }

    fun resetFolders(context: Context): List<CustomChatFolder> {
        saveFolders(context, defaultFolders)
        return defaultFolders
    }
}
