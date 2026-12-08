package cloud.artemify.mobile.data

import java.io.File
import java.io.IOException
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.add
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody

internal suspend fun SocialApi.feedFeedPage(sort: FeedSort, cursor: String, limit: Int = 20): FeedPage {
    val query = buildString {
        append("?sort=").append(sort.wire)
        append("&limit=").append(limit)
        if (cursor.isNotEmpty()) {
            append("&cursor=").append(android.net.Uri.encode(cursor))
        }
    }
    val payload = getJson<FeedWire>(API_ROOT + "/feed" + query)
    return FeedPage(payload.posts.orEmpty(), payload.nextCursor.orEmpty())
}

internal suspend fun SocialApi.feedExplorePage(limit: Int = 36): List<SocialPost> = graceful {
    getJson<FeedWire>(API_ROOT + "/explore?limit=" + limit).posts.orEmpty()
} ?: emptyList()

internal suspend fun SocialApi.feedUserFeed(author: String, limit: Int = 20): List<SocialPost> {
    val query = "?sort=new&limit=" + limit + "&author=" + android.net.Uri.encode(author)
    val payload = getJson<FeedWire>(API_ROOT + "/feed" + query)
    return payload.posts.orEmpty()
}

internal suspend fun SocialApi.feedPostComments(postId: String): List<SocialComment> =
    getJson<CommentsWire>(API_ROOT + "/posts/" + encodePost(postId) + "/comments?limit=50")
        .comments.orEmpty()

internal suspend fun SocialApi.feedSavedIds(): List<String> = graceful {
    getJson<SavedWire>(API_ROOT + "/saved?limit=500").ids.orEmpty()
} ?: emptyList()

internal suspend fun SocialApi.feedSavedPosts(limit: Int = 50): List<SocialPost> = graceful {
    getJson<FeedWire>(API_ROOT + "/saved/posts?limit=" + limit).posts.orEmpty()
} ?: emptyList()

/**
 * Video upload (posts + stories): multipart "file", POST /media/video
 * → { item: { id, url, thumbUrl, mime, size } } (64MB server cap).
 */
internal suspend fun SocialApi.feedUploadSocialVideo(bytes: ByteArray, filename: String, mime: String): UploadedMedia {
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("file", filename, bytes.toRequestBody(mime.toMediaType()))
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/media/video")
        .post(form)
        .build()
    return withContext(io) {
        uploadHttp.newCall(request).execute().use { response ->
            val parsed: VideoUploadWire = response.read()
            parsed.item ?: throw IOException("video upload rejected")
        }
    }
}

internal suspend fun SocialApi.feedCreateComment(postId: String, text: String): SocialComment {
    val wire = json.encodeToString(CommentBodyWire(text))
        .toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/posts/" + encodePost(postId) + "/comments")
        .post(wire)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            val parsed: CommentWire = response.read()
            parsed.comment ?: throw IOException("comment rejected")
        }
    }
}

internal suspend fun SocialApi.feedToggleVote(postId: String): Unit =
    post(API_ROOT + "/posts/" + encodePost(postId) + "/vote")

internal suspend fun SocialApi.feedToggleSave(postId: String): Unit =
    post(API_ROOT + "/posts/" + encodePost(postId) + "/save")

/** Delete own post — DELETE /posts/{id} (double-tap confirm owned by the UI). */
internal suspend fun SocialApi.feedDeletePost(postId: String): Unit {
    val request = Request.Builder()
        .url(API_ROOT + "/posts/" + encodePost(postId))
        .delete()
        .build()
    withContext(io) {
        http.newCall(request).execute().use { response ->
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            if (!response.isSuccessful && response.code != 404) {
                throw HttpException(response.code, "delete failed: ${response.code}")
            }
        }
    }
}

/** PATCH /posts/{id} — edit own post. */
internal suspend fun SocialApi.feedEditPost(postId: String, newBody: String): Boolean = sendJson(
    "PATCH",
    API_ROOT + "/posts/" + encodePost(postId),
    buildJsonObject {
        put("body", newBody)
    },
)

/** Feed post — body plus optional posted-media ids (web composer parity). */
internal suspend fun SocialApi.feedCreatePost(
    text: String,
    mediaIds: List<String> = emptyList(),
    spoilers: List<Boolean> = emptyList(),
): SocialPost {
    val payload = buildJsonObject {
        put("body", text)
        if (mediaIds.isNotEmpty()) {
            putJsonArray("mediaIds") {
                mediaIds.forEachIndexed { idx, id ->
                    val isSpoiler = spoilers.getOrNull(idx) ?: false
                    add(buildJsonObject {
                        put("id", JsonPrimitive(id))
                        put("spoiler", JsonPrimitive(isSpoiler))
                    })
                }
            }
        }
    }
        .toString()
        .toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/posts")
        .post(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            val parsed: PostSingleWire = response.read()
            parsed.post ?: throw IOException("post rejected")
        }
    }
}

/**
 * Feed photo upload (web parity): multipart "files", up to 4,
 * POST /media → { items: [{ id, url, thumbUrl }] }.
 */
internal suspend fun SocialApi.feedUploadSocialMedia(files: List<File>): List<UploadedMedia> {
    if (files.isEmpty()) return emptyList()
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
    files.take(4).forEach {
        form.addFormDataPart(
            "files",
            it.name,
            it.asRequestBody(sniffImageMime(it).toMediaTypeOrNull()),
        )
    }
    val request = Request.Builder()
        .url(API_ROOT + "/media")
        .post(form.build())
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            val parsed: MediaUploadWire = response.read()
            parsed.items
        }
    }
}
