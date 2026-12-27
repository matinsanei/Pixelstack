package cloud.artemify.mobile.data

/**
 * In-memory zero-latency cache for the mobile feed.
 * Instant resume architecture mirroring Telegram & Twitter:
 * Posts are immediately visible from cache on frame 1 without spinners,
 * and background refresh smoothly updates the stream.
 */
object FeedCache {
    private val memoryCache = mutableMapOf<FeedSort, List<SocialPost>>()
    private val cursorCache = mutableMapOf<FeedSort, String>()

    @Synchronized
    fun get(sort: FeedSort): List<SocialPost>? = memoryCache[sort]

    @Synchronized
    fun getCursor(sort: FeedSort): String = cursorCache[sort] ?: ""

    @Synchronized
    fun put(sort: FeedSort, posts: List<SocialPost>, cursor: String) {
        if (posts.isNotEmpty()) {
            memoryCache[sort] = posts
            cursorCache[sort] = cursor
        }
    }

    @Synchronized
    fun updateVote(postId: String, hasVoted: Boolean, countDelta: Int) {
        memoryCache.forEach { (sort, list) ->
            memoryCache[sort] = list.map { post ->
                if (post.id == postId) {
                    post.copy(
                        hasVoted = hasVoted,
                        voteCount = (post.voteCount + countDelta).coerceAtLeast(0)
                    )
                } else post
            }
        }
    }

    @Synchronized
    fun remove(postId: String) {
        memoryCache.forEach { (sort, list) ->
            memoryCache[sort] = list.filter { it.id != postId }
        }
    }

    @Synchronized
    fun clear() {
        memoryCache.clear()
        cursorCache.clear()
    }
}
