package cloud.artemify.mobile.data

import java.util.concurrent.ConcurrentHashMap

/** Tiny service locator — one shared API client for the whole shell. */
object AppGraph {
    val api: SocialApi = SocialApi()
}

/** Session profile cache: profile cards render instantly from the last
 * fetch and refresh silently in the background — no per-visit skeleton. */
object ProfileCache {
    private val entries = ConcurrentHashMap<String, Entry>()

    data class Entry(val profile: SocialProfile, val posts: List<SocialPost> = emptyList())

    fun read(username: String?): Entry? = entries[username ?: "me"]

    fun store(username: String?, profile: SocialProfile, posts: List<SocialPost>) {
        entries[username ?: "me"] = Entry(profile, posts)
    }

    /** Update the profile half of an entry (posts survive self edits). */
    fun storeProfile(username: String?, profile: SocialProfile) {
        entries[username ?: "me"] = (entries[username ?: "me"] ?: Entry(profile)).copy(profile = profile)
    }

    fun clear() {
        entries.clear()
    }
}
