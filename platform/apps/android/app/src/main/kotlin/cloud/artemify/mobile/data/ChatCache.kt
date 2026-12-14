package cloud.artemify.mobile.data

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import java.io.File
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong

/**
 * ChatCache provides an instant 0ms local message cache (Memory + Persistent Disk).
 * Eliminates the annoying "Loading..." screen when entering any chat.
 */
object ChatCache {
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    private val mem = ConcurrentHashMap<String, List<SocialMessage>>()
    private val scope = CoroutineScope(Dispatchers.IO)
    private val writeLock = Any()
    private val sessionGeneration = AtomicLong(0L)

    /**
     * Get cached messages synchronously (memory first, then disk).
     * Returns emptyList() if not cached yet.
     */
    fun get(context: Context, username: String): List<SocialMessage> {
        val key = sanitize(username)
        mem[key]?.let { return it }

        return try {
            val file = File(cacheDir(context), "$key.json")
            if (file.exists() && file.length() > 0) {
                val text = file.readText()
                val list = json.decodeFromString(ListSerializer(SocialMessage.serializer()), text)
                mem[key] = list
                list
            } else {
                emptyList()
            }
        } catch (_: Throwable) {
            emptyList()
        }
    }

    /**
     * Save messages in memory immediately and asynchronously to disk.
     */
    fun put(context: Context, username: String, messages: List<SocialMessage>) {
        if (messages.isEmpty()) return
        val key = sanitize(username)
        val gen = sessionGeneration.get()
        // Store up to the latest 100 messages for quick loading
        val trimmed = if (messages.size > 100) messages.takeLast(100) else messages
        mem[key] = trimmed

        scope.launch {
            synchronized(writeLock) {
                if (sessionGeneration.get() != gen) return@launch
                try {
                    val dir = cacheDir(context)
                    if (!dir.exists()) dir.mkdirs()
                    val file = File(dir, "$key.json")
                    val text = json.encodeToString(ListSerializer(SocialMessage.serializer()), trimmed)
                    file.writeText(text)
                } catch (_: Throwable) {
                }
            }
        }
    }

    /**
     * Clear cache for a specific chat or all chats.
     */
    fun clear(context: Context, username: String? = null) {
        if (username != null) {
            val key = sanitize(username)
            mem.remove(key)
            synchronized(writeLock) {
                try {
                    File(cacheDir(context), "$key.json").delete()
                } catch (_: Throwable) {}
            }
        } else {
            sessionGeneration.incrementAndGet()
            mem.clear()
            synchronized(writeLock) {
                try {
                    cacheDir(context).deleteRecursively()
                } catch (_: Throwable) {}
            }
        }
    }

    private fun cacheDir(context: Context): File =
        File(context.filesDir, "chat_cache")

    private fun sanitize(username: String): String =
        username.replace(Regex("[^a-zA-Z0-9_-]"), "_")
}
