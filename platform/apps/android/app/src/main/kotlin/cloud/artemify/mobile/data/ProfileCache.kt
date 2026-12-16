package cloud.artemify.mobile.data

import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong

/** Tiny service locator — one shared API client for the whole shell. */
object AppGraph {
    val api: SocialApi = SocialApi()
}

/** Session profile cache: profile cards render instantly from the last
 * fetch and refresh silently in the background — no per-visit skeleton. */
object ProfileCache {
    private val entries = ConcurrentHashMap<String, Entry>()
    private val sessionGeneration = AtomicLong(0L)

    data class Entry(val profile: SocialProfile, val posts: List<SocialPost> = emptyList())

    fun currentSession(): Long = sessionGeneration.get()

    fun read(username: String?): Entry? = entries[username ?: "me"]

    fun store(
        username: String?,
        profile: SocialProfile,
        posts: List<SocialPost>,
        expectedSession: Long? = null,
    ) {
        if (expectedSession != null && expectedSession != sessionGeneration.get()) return
        entries[username ?: "me"] = Entry(profile, posts)
    }

    /** Update the profile half of an entry (posts survive self edits). */
    fun storeProfile(
        username: String?,
        profile: SocialProfile,
        expectedSession: Long? = null,
    ) {
        if (expectedSession != null && expectedSession != sessionGeneration.get()) return
        entries[username ?: "me"] = (entries[username ?: "me"] ?: Entry(profile)).copy(profile = profile)
    }

    fun clear() {
        sessionGeneration.incrementAndGet()
        entries.clear()
    }
}
