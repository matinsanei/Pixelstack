package cloud.artemify.mobile.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Native-style gift catalog (media.artemify.cloud/gifts/v2).
 *
 * The manifest is fetched once per process; each entry maps a chat slug
 * (e.g. "algorithm_cup__Bronze") to the ABSOLUTE URL of its Lottie model
 * on MinIO. Old web sticker packs use relative paths under artemify.cloud —
 * consumers can branch on the "http" prefix (GiftSticker helpers).
 */
object GiftCatalog {
    const val MANIFEST_URL = "https://media.artemify.cloud/gifts/v2/manifest.json"
    private const val BASE = "https://media.artemify.cloud/gifts/v2/"

    @Volatile
    private var cache: Map<String, String>? = null

    suspend fun slugs(): Map<String, String> {
        cache?.let { return it }
        return withContext(Dispatchers.IO) {
            runCatching {
                val raw = AppGraph.api.fetchText(MANIFEST_URL)
                val items = org.json.JSONObject(raw).getJSONArray("items")
                val map = mutableMapOf<String, String>()
                for (i in 0 until items.length()) {
                    val entry = items.getJSONObject(i)
                    // v1 hosts the oversized "models" group only — 853 full
                    // Lottie gift models. Patterns (recolor overlays) and the
                    // fat originals stay out until a use case needs them.
                    if (entry.optString("group") != "models") continue
                    val gift = entry.optString("gift")
                    val title = entry.optString("title")
                    if (gift.isEmpty() || title.isEmpty()) continue
                    val file = entry.optString("file")
                    if (file.isEmpty()) continue
                    map["${gift}__$title"] = BASE + file
                }
                map
            }.getOrDefault(emptyMap())
        }.also {
            if (it.isNotEmpty()) cache = it
        }
    }

    /** Tiny (~2KB) pattern variants, one per shelf preview — a full-scroll
     *  preview pass stays under 1.5MB instead of ~500KB-per-model. */
    suspend fun previews(): Map<String, String> {
        cachePreviews?.let { return it }
        return withContext(Dispatchers.IO) {
            runCatching {
                val raw = AppGraph.api.fetchText(MANIFEST_URL)
                val items = org.json.JSONObject(raw).getJSONArray("items")
                val map = mutableMapOf<String, String>()
                for (i in 0 until items.length()) {
                    val entry = items.getJSONObject(i)
                    if (entry.optString("group") != "patterns") continue
                    val gift = entry.optString("gift")
                    val title = entry.optString("title")
                    val file = entry.optString("file")
                    if (gift.isEmpty() || title.isEmpty() || file.isEmpty()) continue
                    map["${gift}__$title"] = BASE + file
                }
                map
            }.getOrDefault(emptyMap())
        }.also {
            if (it.isNotEmpty()) cachePreviews = it
        }
    }

    @Volatile
    private var cachePreviews: Map<String, String>? = null
}
