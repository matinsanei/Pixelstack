package cloud.artemify.mobile.data

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.launch
import java.util.concurrent.Executors
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.Json
import java.io.File
import java.util.concurrent.ConcurrentHashMap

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
    private val outboxMem = ConcurrentHashMap<String, List<SocialMessage>>()
    private val outboxLock = Any()
    private var outboxGeneration = 0L
    private val scope = CoroutineScope(Dispatchers.IO)
    private val outboxScope = CoroutineScope(Executors.newSingleThreadExecutor().asCoroutineDispatcher())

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
        // Store up to the latest 100 messages for quick loading
        val trimmed = if (messages.size > 100) messages.takeLast(100) else messages
        mem[key] = trimmed

        scope.launch {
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

    fun getOutbox(context: Context, username: String): List<SocialMessage> {
        val key = outboxKey(context, username) ?: return emptyList()
        synchronized(outboxLock) {
            outboxMem[key]?.let { return it }
            val loaded = try {
                val file = File(outboxDir(context), "$key.json")
                if (file.exists() && file.length() > 0) {
                    val text = file.readText()
                    json.decodeFromString(ListSerializer(SocialMessage.serializer()), text)
                } else {
                    emptyList()
                }
            } catch (_: Throwable) {
                emptyList()
            }
            outboxMem[key] = loaded
            return loaded
        }
    }

    fun addOutbox(context: Context, username: String, message: SocialMessage) {
        val key = outboxKey(context, username) ?: return
        synchronized(outboxLock) {
            val current = outboxMem[key] ?: getOutbox(context, username)
            val next = current.filterNot {
                it.id == message.id || (message.clientId != null && it.clientId == message.clientId)
            } + message
            outboxMem[key] = next
        }
        persistOutbox(context, key)
    }

    fun removeOutbox(context: Context, username: String, ids: Set<String>) {
        if (ids.isEmpty()) return
        val key = outboxKey(context, username) ?: return
        var changed = false
        synchronized(outboxLock) {
            val current = outboxMem[key] ?: getOutbox(context, username)
            val next = current.filterNot { msg ->
                ids.contains(msg.id) || (msg.clientId != null && ids.contains(msg.clientId))
            }
            if (next.size != current.size) {
                outboxMem[key] = next
                changed = true
            }
        }
        if (changed) persistOutbox(context, key)
    }

    fun clearOutbox(context: Context, username: String) {
        val key = outboxKey(context, username) ?: return
        synchronized(outboxLock) {
            outboxMem[key] = emptyList()
        }
        persistOutbox(context, key)
    }

    fun clearOutboxMemory() {
        synchronized(outboxLock) {
            outboxMem.clear()
        }
    }

    fun clearAllOutbox(context: Context) {
        synchronized(outboxLock) {
            // Bump the generation so writes queued before a full purge cannot
            // recreate files after the directory is gone.
            outboxGeneration++
            outboxMem.clear()
            try {
                outboxDir(context).deleteRecursively()
            } catch (_: Throwable) {}
        }
    }

    private fun persistOutbox(context: Context, key: String) {
        // Snapshot on the caller's thread: clearOutboxMemory() (sign-out) may
        // evict the entry before the IO job runs, and an evicted entry must
        // not look like an intentionally emptied outbox.
        val (snapshot, generation) = synchronized(outboxLock) {
            val list = outboxMem[key] ?: return
            list to outboxGeneration
        }
        outboxScope.launch {
            synchronized(outboxLock) {
                if (generation != outboxGeneration) return@launch
                try {
                    val dir = outboxDir(context)
                    if (!dir.exists()) dir.mkdirs()
                    val file = File(dir, "$key.json")
                    if (snapshot.isEmpty()) {
                        if (file.exists()) file.delete()
                    } else {
                        val text = json.encodeToString(ListSerializer(SocialMessage.serializer()), snapshot)
                        file.writeText(text)
                    }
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
            val obKey = outboxKey(context, username)
            mem.remove(key)
            if (obKey != null) {
                synchronized(outboxLock) { outboxMem.remove(obKey) }
            }
            try {
                File(cacheDir(context), "$key.json").delete()
                if (obKey != null) {
                    File(outboxDir(context), "$obKey.json").delete()
                }
            } catch (_: Throwable) {}
        } else {
            mem.clear()
            try {
                cacheDir(context).deleteRecursively()
            } catch (_: Throwable) {}
        }
    }

    private fun cacheDir(context: Context): File =
        File(context.filesDir, "chat_cache")

    private fun outboxDir(context: Context): File =
        File(context.filesDir, "chat_outbox")

    private fun outboxKey(context: Context, username: String): String? {
        val account = cloud.artemify.mobile.ui.loadSelfUsername(context)
            ?.trim()
            ?.lowercase()
            .orEmpty()
        if (account.isEmpty()) return null
        return "${encodeKeyPart(account)}__${sanitize(username)}"
    }

    private fun encodeKeyPart(value: String): String =
        value.toByteArray(Charsets.UTF_8).joinToString("") { "%02x".format(it) }

    private fun sanitize(username: String): String =
        username.replace(Regex("[^a-zA-Z0-9_-]"), "_")
}
