package cloud.artemify.mobile.data

import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonArray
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
import java.io.File

// ── Space, Room, Cinema & Stories extensions for SocialApi ─────────────

internal suspend fun SocialApi.spacesJoinGroup(slug: String): Boolean = try {
    post(API_ROOT + "/groups/" + android.net.Uri.encode(slug) + "/join")
    true
} catch (error: AuthException) {
    false
}

internal suspend fun SocialApi.spacesJoinGroupByCode(code: String): Boolean = try {
    val payload = buildJsonObject { put("code", code) }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/groups/join-by-code")
        .post(payload)
        .build()
    withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
} catch (_: Exception) {
    false
}

internal suspend fun SocialApi.spacesJoinChannel(slug: String): Boolean = try {
    post(API_ROOT + "/channels/" + android.net.Uri.encode(slug) + "/subscribe")
    true
} catch (error: AuthException) {
    false
}

internal suspend fun SocialApi.spacesJoinChannelByCode(code: String): Boolean = try {
    val payload = buildJsonObject { put("code", code) }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/channels/join-by-code")
        .post(payload)
        .build()
    withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
} catch (_: Exception) {
    false
}

internal suspend fun SocialApi.spacesCreateGroup(name: String, slug: String? = null, visibility: String? = null): SocialGroup? {
    val payload = buildJsonObject {
        put("name", name.trim())
        if (!slug.isNullOrBlank()) put("slug", slug.trim().lowercase())
        if (!visibility.isNullOrBlank()) put("visibility", visibility)
    }.toString()
    android.util.Log.d("SocialApi", "POST /groups request: $payload")
    val request = Request.Builder()
        .url(API_ROOT + "/groups")
        .post(payload.toRequestBody("application/json".toMediaType()))
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            android.util.Log.d("SocialApi", "POST /groups [${response.code}] response: $text")
            val obj = runCatching {
                json.decodeFromString(JsonObject.serializer(), text)
            }.getOrNull()
            if (!response.isSuccessful) {
                val message = (obj?.get("error") as? JsonPrimitive)?.content
                    ?: (obj?.get("message") as? JsonPrimitive)?.content
                    ?: "HTTP ${response.code}"
                android.util.Log.e("SocialApi", "POST /groups failed: $message")
                throw HttpException(response.code, message)
            }
            obj?.get("group")?.let {
                json.decodeFromJsonElement(SocialGroup.serializer(), it)
            } ?: obj?.let {
                runCatching { json.decodeFromJsonElement(GroupWire.serializer(), it).group }.getOrNull()
            }
        }
    }
}

internal suspend fun SocialApi.spacesCreateChannel(name: String, slug: String? = null, visibility: String? = null): SocialChannel? {
    val payload = buildJsonObject {
        put("name", name.trim())
        if (!slug.isNullOrBlank()) put("slug", slug.trim().lowercase())
        if (!visibility.isNullOrBlank()) put("visibility", visibility)
    }.toString()
    android.util.Log.d("SocialApi", "POST /channels request: $payload")
    val request = Request.Builder()
        .url(API_ROOT + "/channels")
        .post(payload.toRequestBody("application/json".toMediaType()))
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            android.util.Log.d("SocialApi", "POST /channels [${response.code}] response: $text")
            val obj = runCatching {
                json.decodeFromString(JsonObject.serializer(), text)
            }.getOrNull()
            if (!response.isSuccessful) {
                val message = (obj?.get("error") as? JsonPrimitive)?.content
                    ?: (obj?.get("message") as? JsonPrimitive)?.content
                    ?: "HTTP ${response.code}"
                android.util.Log.e("SocialApi", "POST /channels failed: $message")
                throw HttpException(response.code, message)
            }
            obj?.get("channel")?.let {
                json.decodeFromJsonElement(SocialChannel.serializer(), it)
            } ?: obj?.let {
                runCatching { json.decodeFromJsonElement(ChannelWire.serializer(), it).channel }.getOrNull()
            }
        }
    }
}

internal suspend fun SocialApi.spacesUpdateSpace(
    kind: String,
    slug: String,
    name: String? = null,
    description: String? = null,
    visibility: String? = null,
    avatarUrl: String? = null,
): Boolean {
    val payload = buildJsonObject {
        if (name != null) put("name", name.trim())
        if (description != null) put("description", description)
        if (visibility != null) put("visibility", visibility)
        if (avatarUrl != null) put("avatarUrl", avatarUrl)
    }.toString()
    val request = Request.Builder()
        .url(API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug))
        .patch(payload.toRequestBody("application/json".toMediaType()))
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
}

internal suspend fun SocialApi.spacesSpaceMembers(kind: String, slug: String): List<SpaceMember>? = graceful {
    getJson<SpaceMembersWire>(API_ROOT + "/" + kind + "/" +
        android.net.Uri.encode(slug) + "/members").members.orEmpty()
}

internal suspend fun SocialApi.spacesSetSpaceRole(
    kind: String,
    slug: String,
    username: String,
    role: String,
): Boolean {
    val payload = buildJsonObject { put("role", role) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
            "/members/" + android.net.Uri.encode(username))
        .patch(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
}

internal suspend fun SocialApi.spacesKickSpaceMember(kind: String, slug: String, username: String): Boolean {
    val request = Request.Builder()
        .url(API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
            "/members/" + android.net.Uri.encode(username))
        .delete()
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
}

internal suspend fun SocialApi.spacesUploadSpaceAvatar(file: File): String? {
    val form = MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart(
            "avatar",
            file.name,
            file.asRequestBody(sniffImageMime(file).toMediaTypeOrNull()),
        )
        .build()
    val request = Request.Builder()
        .url(API_ROOT + "/spaces/avatar")
        .post(form)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) return@use null
            val obj = runCatching {
                json.decodeFromString(JsonObject.serializer(), response.body?.string().orEmpty())
            }.getOrNull()
            (obj?.get("url") as? JsonPrimitive)?.content
        }
    }
}

internal suspend fun SocialApi.spacesInviteCode(kind: String, slug: String): String? {
    return withContext(io) {
        runCatching {
            val request = Request.Builder()
                .url(API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/invites")
                .post("{}".toRequestBody("application/json".toMediaType()))
                .build()
            http.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return@use null
                val obj = json.decodeFromString(
                    JsonObject.serializer(),
                    response.body?.string().orEmpty(),
                )
                (obj["code"] as? JsonPrimitive)?.content
            }
        }.getOrNull()
    }
}

internal suspend fun SocialApi.spacesRoomInfo(room: String): RoomInfoWire? = graceful {
    getJson<RoomInfoWire>(API_ROOT + "/messages/room/" + android.net.Uri.encode(room) + "/info")
}

internal suspend fun SocialApi.spacesGetSpaceRoles(kind: String, slug: String): List<SpaceRoleEntry>? = graceful {
    getJson<SpaceRolesWire>(API_ROOT + "/" + kind + "/" +
        android.net.Uri.encode(slug) + "/roles").roles.orEmpty()
}

internal suspend fun SocialApi.spacesCreateSpaceRole(
    kind: String,
    slug: String,
    name: String,
    permissions: List<String>,
): Boolean = sendJson(
    "POST",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/roles",
    buildJsonObject {
        put("name", name.trim())
        put("permissions", JsonArray(permissions.map { JsonPrimitive(it) }))
    },
)

internal suspend fun SocialApi.spacesUpdateSpaceRole(
    kind: String,
    slug: String,
    roleId: String,
    name: String? = null,
    permissions: List<String>? = null,
): Boolean = sendJson(
    "PATCH",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
        "/roles/" + android.net.Uri.encode(roleId),
    buildJsonObject {
        name?.let { put("name", it.trim()) }
        permissions?.let { perms -> put("permissions", JsonArray(perms.map { JsonPrimitive(it) })) }
    },
)

internal suspend fun SocialApi.spacesDeleteSpaceRole(kind: String, slug: String, roleId: String): Boolean = sendJson(
    "DELETE",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
        "/roles/" + android.net.Uri.encode(roleId),
    null,
)

internal suspend fun SocialApi.spacesUpdateSpaceMember(
    kind: String,
    slug: String,
    username: String,
    role: String? = null,
    roleId: String? = null,
    tag: String? = null,
): Boolean = sendJson(
    "PATCH",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
        "/members/" + android.net.Uri.encode(username.trim().removePrefix("@")),
    buildJsonObject {
        role?.let { put("role", it) }
        roleId?.let { put("roleId", it) }
        tag?.let { put("tag", it) }
    },
)

internal suspend fun SocialApi.spacesBanSpaceMember(
    kind: String,
    slug: String,
    username: String,
    reason: String? = null,
    until: String? = null,
): Boolean = sendJson(
    "POST",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
        "/members/" + android.net.Uri.encode(username.trim().removePrefix("@")) + "/ban",
    buildJsonObject {
        reason?.let { put("reason", it) }
        until?.let { put("until", it) }
    },
)

internal suspend fun SocialApi.spacesUnbanSpaceMember(kind: String, slug: String, username: String): Boolean = sendJson(
    "DELETE",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) +
        "/members/" + android.net.Uri.encode(username.trim().removePrefix("@")) + "/ban",
    null,
)

internal suspend fun SocialApi.spacesGetSpaceBans(kind: String, slug: String): List<SpaceBanEntry>? = graceful {
    getJson<SpaceBansWire>(API_ROOT + "/" + kind + "/" +
        android.net.Uri.encode(slug) + "/bans").bans.orEmpty()
}

internal suspend fun SocialApi.spacesUpdateSpaceSettings(
    kind: String,
    slug: String,
    slowModeSeconds: Int? = null,
    welcomeMessage: String? = null,
    userPerms: Map<String, Boolean>? = null,
): Boolean = sendJson(
    "PATCH",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/settings",
    buildJsonObject {
        slowModeSeconds?.let { put("slowModeSeconds", it) }
        welcomeMessage?.let { put("welcomeMessage", it) }
        userPerms?.let { perms ->
            put("userPerms", buildJsonObject { perms.forEach { (k, v) -> put(k, v) } })
        }
    },
)

internal suspend fun SocialApi.spacesSetSpaceLive(kind: String, slug: String, action: String, title: String? = null): Boolean =
    sendJson(
        "POST",
        API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/live",
        buildJsonObject {
            put("action", action)
            title?.let { put("title", it) }
        },
    )

internal suspend fun SocialApi.spacesGetSpaceLive(kind: String, slug: String): SpaceLive? = graceful {
    getJson<SpaceLiveWire>(API_ROOT + "/" + kind + "/" +
        android.net.Uri.encode(slug) + "/live").live
}

internal suspend fun SocialApi.spacesStartCinema(kind: String, slug: String, url: String, title: String): CinemaState? = graceful {
    val payload = buildJsonObject {
        put("action", "start")
        put("url", url)
        put("title", title)
        put("isPlaying", true)
        put("positionSec", 0)
    }
    val req = Request.Builder()
        .url(API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/cinema")
        .post(payload.toString().toRequestBody("application/json".toMediaType()))
        .build()
    withContext(io) {
        http.newCall(req).execute().use { it.read<CinemaWire>() }.cinema
    }
}

internal suspend fun SocialApi.spacesSyncCinema(kind: String, slug: String, isPlaying: Boolean, positionSec: Double): Boolean = sendJson(
    "POST",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/cinema",
    buildJsonObject {
        put("action", "sync")
        put("isPlaying", isPlaying)
        put("positionSec", positionSec)
    },
)

internal suspend fun SocialApi.spacesStopCinema(kind: String, slug: String): Boolean = sendJson(
    "POST",
    API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/cinema",
    buildJsonObject {
        put("action", "stop")
    },
)

internal suspend fun SocialApi.spacesGetCinema(kind: String, slug: String): CinemaState? = graceful {
    getJson<CinemaWire>(API_ROOT + "/" + kind + "/" + android.net.Uri.encode(slug) + "/cinema").cinema
}

internal suspend fun SocialApi.spacesGetStoriesFeed(author: String? = null, limit: Int = 50, all: Boolean = false): List<SpaceStory>? = graceful {
    val query = buildString {
        append("?limit=").append(limit)
        if (!author.isNullOrBlank()) append("&author=").append(android.net.Uri.encode(author))
        if (all) append("&all=true")
    }
    getJson<SpaceStoriesWire>(API_ROOT + "/stories/feed" + query).stories.orEmpty()
}

internal suspend fun SocialApi.spacesPostUserStory(
    body: String?,
    mediaIds: List<String> = emptyList(),
    durationMs: Long = 0L,
    ttlHours: Int = 24,
): Boolean = sendJson(
    "POST",
    API_ROOT + "/stories",
    buildJsonObject {
        body?.let { put("body", it) }
        if (mediaIds.isNotEmpty()) put("mediaIds", JsonArray(mediaIds.map { JsonPrimitive(it) }))
        if (durationMs > 0) put("durationMs", durationMs)
        put("ttlHours", ttlHours)
    },
)

internal suspend fun SocialApi.spacesGetSpaceStories(kind: String, slug: String): List<SpaceStory>? = graceful {
    getJson<SpaceStoriesWire>(API_ROOT + "/" + kind + "/" +
        android.net.Uri.encode(slug) + "/stories").stories.orEmpty()
}

internal suspend fun SocialApi.spacesPostSpaceStory(
    kind: String,
    slug: String,
    body: String?,
    mediaIds: List<String>,
    durationMs: Int = 0,
): Boolean = sendJson(
    "POST",
    API_ROOT + "/stories",
    buildJsonObject {
        body?.let { put("body", it) }
        if (mediaIds.isNotEmpty()) put("mediaIds", JsonArray(mediaIds.map { JsonPrimitive(it) }))
        put("durationMs", durationMs)
        if (kind == "groups") put("groupSlug", slug) else put("channelSlug", slug)
    },
)

internal suspend fun SocialApi.spacesGetStoryViews(storyId: String): List<StoryViewerEntry>? = graceful {
    getJson<StoryViewsWire>(API_ROOT + "/stories/" +
        android.net.Uri.encode(storyId) + "/views").viewers.orEmpty()
}

internal suspend fun SocialApi.spacesMarkStoryViewed(storyId: String): Unit = withContext(io) {
    runCatching {
        val request = Request.Builder()
            .url(API_ROOT + "/stories/" + android.net.Uri.encode(storyId) + "/view")
            .post("{}".toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { }
    }
}

internal suspend fun SocialApi.spacesDeleteStory(storyId: String): Boolean = sendJson(
    "DELETE",
    API_ROOT + "/stories/" + android.net.Uri.encode(storyId),
    null,
)

internal suspend fun SocialApi.spacesGroupRooms(groupSlug: String): List<GroupRoom>? = graceful {
    getJson<GroupRoomsWire>(API_ROOT + "/groups/" +
        android.net.Uri.encode(groupSlug) + "/rooms").rooms.orEmpty()
}

internal suspend fun SocialApi.spacesCreateGroupRoom(groupSlug: String, name: String, slug: String): GroupRoom? {
    val payload = buildJsonObject {
        put("name", name.trim())
        put("slug", slug.trim().lowercase())
    }.toString()
    val request = Request.Builder()
        .url(API_ROOT + "/groups/" + android.net.Uri.encode(groupSlug) + "/rooms")
        .post(payload.toRequestBody("application/json".toMediaType()))
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { response ->
            val obj = runCatching {
                json.decodeFromString(JsonObject.serializer(), response.body?.string().orEmpty())
            }.getOrNull()
            if (!response.isSuccessful) {
                val message = (obj?.get("error") as? JsonPrimitive)?.content ?: "HTTP ${response.code}"
                throw HttpException(response.code, message)
            }
            obj?.get("room")?.let { json.decodeFromJsonElement(GroupRoom.serializer(), it) }
        }
    }
}

internal suspend fun SocialApi.spacesRenameGroupRoom(groupSlug: String, roomId: String, name: String): Boolean {
    val payload = buildJsonObject { put("name", name.trim()) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/groups/" + android.net.Uri.encode(groupSlug) +
            "/rooms/" + android.net.Uri.encode(roomId))
        .patch(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
}

internal suspend fun SocialApi.spacesDeleteGroupRoom(groupSlug: String, roomId: String): Boolean {
    val request = Request.Builder()
        .url(API_ROOT + "/groups/" + android.net.Uri.encode(groupSlug) +
            "/rooms/" + android.net.Uri.encode(roomId))
        .delete()
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
}

internal suspend fun SocialApi.spacesSetLastSeenPolicy(policy: String): Boolean {
    val payload = buildJsonObject { put("lastSeenPolicy", policy) }
        .toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/me/privacy")
        .patch(payload)
        .build()
    return withContext(io) {
        http.newCall(request).execute().use { it.isSuccessful }
    }
}

internal suspend fun SocialApi.spacesSpaceInfo(kind: String, slug: String): SpaceInfo? = graceful {
    if (kind == "groups") {
        getJson<GroupWire>(API_ROOT + "/groups/" + android.net.Uri.encode(slug)).group?.let {
            SpaceInfo(
                slug = it.slug,
                name = it.name,
                description = it.description,
                avatarUrl = it.avatarUrl,
                visibility = it.visibility.orEmpty(),
                memberCount = it.memberCount,
                slowModeSeconds = it.slowModeSeconds ?: 0,
                welcomeMessage = it.welcomeMessage.orEmpty(),
                liveActive = it.liveActive,
                liveTitle = it.liveTitle.orEmpty(),
            )
        }
    } else {
        getJson<ChannelWire>(API_ROOT + "/channels/" + android.net.Uri.encode(slug)).channel?.let {
            SpaceInfo(
                slug = it.slug,
                name = it.name,
                description = it.description,
                avatarUrl = it.avatarUrl,
                visibility = it.visibility.orEmpty(),
                memberCount = it.subscriberCount,
                slowModeSeconds = it.slowModeSeconds ?: 0,
                welcomeMessage = it.welcomeMessage.orEmpty(),
                liveActive = it.liveActive,
                liveTitle = it.liveTitle.orEmpty(),
            )
        }
    }
}

internal suspend fun SocialApi.spacesAddSpaceMember(kind: String, slug: String, username: String): Boolean = withContext(io) {
    val payload = buildJsonObject {
        put("username", username.trim().removePrefix("@"))
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(API_ROOT + "/" + kind + "/" + encodePost(slug) + "/members")
        .post(payload)
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw HttpException(response.code, "HTTP ${response.code}")
        }
        true
    }
}

