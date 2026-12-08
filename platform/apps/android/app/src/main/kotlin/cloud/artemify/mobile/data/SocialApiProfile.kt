package cloud.artemify.mobile.data

import java.io.File
import java.io.IOException
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody

/**
 * Follow lists from /follows/followers and /follows/following endpoints.
 */
internal suspend fun SocialApi.profileFetchFollowList(username: String, mode: String): List<FollowPerson>? = try {
    val endpoint = if (mode.contains("following", ignoreCase = true)) "/follows/following" else "/follows/followers"
    val url = if (username.isNotBlank()) {
        API_ROOT + endpoint + "?username=" + android.net.Uri.encode(username.trim())
    } else {
        API_ROOT + endpoint
    }
    val element = getJson<JsonElement>(url)
    val items: JsonArray = when (element) {
        is JsonArray -> element
        is JsonObject -> {
            val array = element["profiles"] ?: element[mode] ?: element["users"] ?: element["items"]
            array as? JsonArray ?: JsonArray(emptyList())
        }
        else -> JsonArray(emptyList())
    }
    items.mapNotNull { item ->
        val obj = item as? JsonObject ?: return@mapNotNull null
        fun pick(vararg keys: String): String {
            for (key in keys) {
                val value = obj[key] as? JsonPrimitive
                if (value != null && value !is JsonNull) {
                    return value.content
                }
            }
            return ""
        }
        val u = pick("username")
        if (u.isBlank()) null else FollowPerson(
            username = u,
            displayName = pick("displayName", "display_name", "name").ifBlank { u },
            avatarUrl = pick("avatarUrl", "avatar_url", "avatar"),
        )
    }
} catch (err: Exception) {
    android.util.Log.e("SocialApi", "fetchFollowList failed: ${err.message}")
    null
}

internal suspend fun SocialApi.profileSearchProfiles(query: String): List<SocialProfile> {
    if (query.isBlank()) return emptyList()
    val encoded = android.net.Uri.encode(query.trim())
    return getJson<ProfilesWire>(API_ROOT + "/search?q=" + encoded + "&limit=12")
        .profiles.orEmpty()
}

internal suspend fun SocialApi.profileWhoToFollow(): List<SocialProfile> =
    getJson<ProfilesWire>(API_ROOT + "/who-to-follow?limit=5").profiles.orEmpty()

internal suspend fun SocialApi.profileProfile(username: String): SocialProfile =
    getJson<ProfileWire>(API_ROOT + "/profiles/" + android.net.Uri.encode(username)).profile!!

/** Viewer profile: 401 resolves to null (anonymous browsing is expected). */
internal suspend fun SocialApi.profileOwnProfile(): SocialProfile? = graceful {
    getJson<ProfileWire>(API_ROOT + "/me").profile
}

/** PATCH /me — return only the fields present in [patch]. */
internal suspend fun SocialApi.profileUpdateMyProfile(
    displayName: String? = null,
    bio: String? = null,
    birthDate: String? = null,
): SocialProfile {
    val payload = buildJsonObject {
        if (!displayName.isNullOrBlank()) put("displayName", displayName.trim())
        if (bio != null) put("bio", bio.trim())
        if (!birthDate.isNullOrBlank()) put("birthDate", birthDate.trim())
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/me")
        .patch(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: ProfileWire = response.read()
            parsed.profile ?: throw IOException("profile update rejected")
        }
    }
}

/** Avatar swap (multipart "avatar") — server returns the fresh profile. */
internal suspend fun SocialApi.profileUploadProfileAvatar(file: File): SocialProfile {
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("avatar", file.name, file.asRequestBody(sniffImageMime(file).toMediaTypeOrNull()))
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/me/avatar")
        .post(form)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: ProfileWire = response.read()
            parsed.profile ?: throw IOException("avatar upload rejected")
        }
    }
}

/** Cover swap (multipart "cover") — thin response, just the URL. */
internal suspend fun SocialApi.profileUploadProfileCover(file: File): Pair<String, String> {
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("cover", file.name, file.asRequestBody(sniffImageMime(file).toMediaTypeOrNull()))
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/me/cover")
        .post(form)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val parsed: CoverWire = response.read()
            val url = parsed.profile?.coverUrl.orEmpty()
            if (url.isEmpty()) throw IOException("cover upload rejected")
            parsed.profile?.username.orEmpty() to url
        }
    }
}

internal suspend fun SocialApi.profileClearProfileCover(): Unit = withContext(io) {
    val request = Request.Builder().url(API_ROOT + "/me/cover").delete().build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw HttpException(response.code, "HTTP ${response.code}")
        }
    }
}

/**
 * Username change lives on the auth surface (PATCH /api/auth/profile/username).
 * 400s carry the server message — surfaced as the thrown exception body.
 */
internal suspend fun SocialApi.profileChangeUsername(username: String): Unit = withContext(io) {
    val payload = buildJsonObject { put("username", username.trim()) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(AUTH_ROOT + "/profile/username")
        .patch(payload)
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            val text = response.body?.string().orEmpty()
            val message = runCatching {
                org.json.JSONObject(text).optString("message")
            }.getOrNull()?.takeIf { it.isNotEmpty() }
            throw HttpException(response.code, message ?: "HTTP ${response.code}")
        }
    }
}

/**
 * Follow / unfollow a profile — the exact web-BFF contract:
 *   follow   → POST   /follows           body { username }
 *   unfollow → DELETE /follows/{username}
 */
internal suspend fun SocialApi.profileFollowUser(username: String): Unit {
    val payload = buildJsonObject {
        put("username", username)
    }.toString()
    withContext(io) {
        val request = Request.Builder()
            .url(API_ROOT + "/follows")
            .post(payload.toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            when {
                response.code == 401 || response.code == 403 -> throw AuthException(response.code)
                response.code == 404 -> throw IOException("follow endpoint not wired")
                !response.isSuccessful -> throw IOException("follow failed: ${response.code}")
                else -> Unit
            }
        }
    }
}

internal suspend fun SocialApi.profileUnfollowUser(username: String): Unit {
    val request = Request.Builder()
        .url(API_ROOT + "/follows/" + android.net.Uri.encode(username))
        .delete()
        .build()
    withContext(io) {
        http.newCall(request).execute().use { response ->
            when {
                response.code == 401 || response.code == 403 -> throw AuthException(response.code)
                response.code == 404 -> Unit
                !response.isSuccessful -> throw IOException("unfollow failed: ${response.code}")
                else -> Unit
            }
        }
    }
}
