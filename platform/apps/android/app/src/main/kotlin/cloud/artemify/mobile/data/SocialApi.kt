package cloud.artemify.mobile.data

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.File
import java.io.IOException
import java.time.Instant
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.TimeUnit


// ── BFF endpoints (api.artemify.cloud) ─────────────────────────────────────

internal const val API_ROOT = "https://api.artemify.cloud/api/hub/social"
internal const val API_BASE = "https://api.artemify.cloud/api"
internal const val AUTH_ROOT = API_BASE + "/auth"
// Storefront host used to resolve the shop's sign-in policy (admin-editable).
internal const val STORE_HOST = "artemify.cloud"

/** Web-origin Artemis endpoints (public, anonymous-safe). */
internal const val WEB_ROOT = "https://artemify.cloud/api/artemis"

// ── Social API: OkHttp + kotlinx-serialization (off-main-thread) ───────────
// The web app forwards /api/hub/social to the API origin; routing straight
// to the real BFF matches the Tauri shell contract. Mock-only responses live
// behind the web origin — never fetch those from the mobile client.

class SocialApi(
    internal val io: CoroutineDispatcher = Dispatchers.IO,
) {
    internal val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
        coerceInputValues = true
    }

    /** Optional bearer token (captured from the in-app WebView login). */
    @Volatile
    var bearerToken: String? = null

    /** Shell hook: persist rotated access tokens (crash/logout-proof). */
    @Volatile
    var onAccessTokenRotated: ((String) -> Unit)? = null

    /** Shell hook: persist the rotating refreshToken cookie separately. */
    @Volatile
    var onRefreshCookieObserved: ((String) -> Unit)? = null

    /**
     * In-memory cookie jar (process lifetime): the magic-code verify handler
     * plants the rotating refreshToken cookie; /auth/refresh requires it.
     */
    private val cookieStore = HashMap<String, MutableList<Cookie>>()
    private val cookieJar = object : CookieJar {
        override fun saveFromResponse(url: HttpUrl, list: List<Cookie>) {
            synchronized(cookieStore) {
                val bucket = cookieStore.getOrPut(url.host) { mutableListOf() }
                for (cookie in list) {
                    bucket.removeAll { it.name == cookie.name }
                    bucket.add(cookie)
                }
            }
            list.firstOrNull { it.name == "refreshToken" }?.let { cookie ->
                android.util.Log.d("AuthCookie", "Saved refreshToken cookie for ${url.host}")
                onRefreshCookieObserved?.invoke(cookie.value)
            }
        }

        override fun loadForRequest(url: HttpUrl): List<Cookie> =
            synchronized(cookieStore) {
                val allCookies = cookieStore.values.flatten()
                allCookies.filter { it.matches(url) }
            }
    }

    private val sessionLock = Any()
    @Volatile
    private var sessionGeneration: Long = 0L

    fun clearCookies() {
        synchronized(sessionLock) {
            sessionGeneration += 1L
        }
        synchronized(cookieStore) {
            cookieStore.clear()
        }
    }

    /** Replant a persisted refreshToken cookie (startup, after restarts). */
    fun restoreRefreshCookie(value: String?) {
        val raw = value?.trim().orEmpty()
        if (raw.isEmpty()) return
        val url: HttpUrl = AUTH_ROOT.toHttpUrl()
        val cookie = Cookie.parse(url, "refreshToken=" + raw) ?: return
        synchronized(cookieStore) {
            val bucket = cookieStore.getOrPut(url.host) { mutableListOf() }
            bucket.removeAll { it.name == "refreshToken" }
            bucket.add(cookie)
        }
    }

    /** Single-flight gate for the 401 → refresh → retry round-trip. */
    private val refreshGate = Mutex()

    /**
     * POST /api/auth/refresh with the rotating cookie. 200 + non-guest
     * accessToken rotates both cookie and local bearer. Revoked sessions
     * answer 401 (sign-out is then handled by the caller's graceful paths).
     */
    private fun blockingRefresh(): Boolean {
        val startGen = sessionGeneration
        android.util.Log.d("SocialApi", "Attempting token refresh at $AUTH_ROOT/refresh...")
        val request = Request.Builder()
            .url(AUTH_ROOT + "/refresh")
            .post("{}".toRequestBody("application/json".toMediaType()))
            .build()
        return try {
            http.newCall(request).execute().use { response ->
                val text = response.body?.string().orEmpty()
                android.util.Log.d("SocialApi", "POST /auth/refresh [${response.code}] (${text.length} bytes)")
                if (!response.isSuccessful) return false
                val payload = runCatching { org.json.JSONObject(text) }.getOrNull() ?: return false
                if (payload.optBoolean("guest", false)) {
                    android.util.Log.w("SocialApi", "Refresh returned guest: true (user not signed in)")
                    return false
                }
                val access = payload.optString("accessToken")
                if (access.isBlank()) return false
                synchronized(sessionLock) {
                    if (sessionGeneration != startGen) {
                        android.util.Log.i("SocialApi", "Discarding token refresh completed after sign-out.")
                        return false
                    }
                    bearerToken = access
                }
                android.util.Log.i("SocialApi", "Token refresh successful, new bearer acquired.")
                onAccessTokenRotated?.invoke(access)
                true
            }
        } catch (err: Exception) {
            android.util.Log.e("SocialApi", "Token refresh exception: ${err.message}", err)
            false
        }
    }

    internal val http: OkHttpClient = OkHttpClient.Builder()
        // Cloudflare/edge filters reject the default okhttp UA silently.
        .addInterceptor { chain ->
            chain.proceed(
                chain.request().newBuilder()
                    .header("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36")
                    .build(),
            )
        }
        .addInterceptor { chain ->
            // Network diagnostics: every non-2xx plus auth/upload surfaces
            // mirror to the trace file with the exact final URL + status.
            val __diagReq = chain.request()
            val __diagResp = chain.proceed(__diagReq)
            val __diagPath = __diagReq.url.encodedPath
            if (!__diagResp.isSuccessful || __diagPath.contains("media") || __diagPath.contains("/api/auth/")) {
                cloud.artemify.mobile.ui.GestureTrace.log(
                    "net " + __diagResp.code + " " + __diagReq.method + " " + __diagReq.url,
                )
            }
            cloud.artemify.mobile.ui.GestureTrace.log(__diagReq.method + " " + __diagReq.url)
            return@addInterceptor __diagResp
        }
        .addInterceptor { chain ->
            bearerToken?.takeIf { it.isNotBlank() }?.let { token ->
                chain.proceed(
                    chain.request().newBuilder()
                        .header("Authorization", "Bearer " + token)
                        .build(),
                )
            } ?: chain.proceed(chain.request())
        }
        .addInterceptor { chain ->
            val request = chain.request()
            val usedToken = request.header("Authorization")
                ?.let { header ->
                    if (header.startsWith("Bearer ", ignoreCase = true)) header.substring(7) else header
                }
                ?.trim()
                ?.takeIf { it.isNotBlank() }
            val response = chain.proceed(request)
            val path = request.url.encodedPath
            val isAuthSurface = path.endsWith("/refresh") || path.contains("/api/auth/")
            if (response.code != 401 || isAuthSurface || usedToken.isNullOrBlank()) {
                return@addInterceptor response
            }
            // Access token expired: rotate the pair once (single-flight) and
            // replay the request with the fresh bearer (web client parity).
            val refreshed = runBlocking {
                refreshGate.withLock {
                    val current = bearerToken
                    if (!current.isNullOrBlank() && current != usedToken) true
                    else blockingRefresh()
                }
            }
            if (!refreshed) return@addInterceptor response
            response.close()
            chain.proceed(
                request.newBuilder().apply {
                    bearerToken?.takeIf { it.isNotBlank() }?.let { token ->
                        header("Authorization", "Bearer " + token)
                    }
                }.build(),
            )
        }
        .cookieJar(cookieJar)
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(10, TimeUnit.SECONDS)
        .callTimeout(12, TimeUnit.SECONDS)
        .build()

    /**
     * Media uploads share the interceptor stack but lift the 12s call cap —
     * a 64MB video legitimately outruns it on mobile links.
     */
    internal val uploadHttp: OkHttpClient by lazy {
        http.newBuilder()
            .callTimeout(0, TimeUnit.SECONDS)
            .readTimeout(300, TimeUnit.SECONDS)
            .writeTimeout(300, TimeUnit.SECONDS)
            .build()
    }

    // Published-plugin lookup (slug -> component id): 60s TTL, in-flight dedupe.
    private val pluginMutex = Mutex()
    private var pluginCache: Map<String, String>? = null
    private var pluginCacheAt: Long = 0

    suspend fun feedPage(sort: FeedSort, cursor: String, limit: Int = 20): FeedPage =
        feedFeedPage(sort, cursor, limit)

    suspend fun exploreFeed(limit: Int = 36): List<SocialPost> =
        feedExplorePage(limit)

    suspend fun userFeed(author: String, limit: Int = 20): List<SocialPost> =
        feedUserFeed(author, limit)

    suspend fun postComments(postId: String): List<SocialComment> =
        feedPostComments(postId)

    /**
     * Follow lists from /follows/followers and /follows/following endpoints.
     */
    suspend fun fetchFollowList(username: String, mode: String): List<FollowPerson>? =
        profileFetchFollowList(username, mode)

    suspend fun searchProfiles(query: String): List<SocialProfile> =
        profileSearchProfiles(query)

    suspend fun groups(): List<SocialGroup> = graceful {
        getJson<GroupsWire>(API_ROOT + "/groups").groups.orEmpty()
            .filter { it.visibility != "private" }
    } ?: emptyList()

    suspend fun channels(): List<SocialChannel> = graceful {
        getJson<ChannelsWire>(API_ROOT + "/channels").channels.orEmpty()
            .filter { it.visibility != "private" }
    } ?: emptyList()

    suspend fun whoToFollow(): List<SocialProfile> = profileWhoToFollow()

    suspend fun profile(username: String): SocialProfile = profileProfile(username)

    suspend fun savedIds(): List<String> = feedSavedIds()

    suspend fun savedPosts(limit: Int = 50): List<SocialPost> = feedSavedPosts(limit)

    /** Viewer profile: 401 resolves to null (anonymous browsing is expected). */
    suspend fun ownProfile(): SocialProfile? = profileOwnProfile()

    // ── Chat & Messages (delegated to SocialApiChat.kt) ─────────────────
    suspend fun conversations(): List<SocialConversation>? = chatConversations()
    suspend fun thread(username: String, before: String? = null, limit: Int = 50): ThreadPage? =
        chatThread(username, before, limit)
    suspend fun sendDm(username: String, body: String, clientId: String? = null): SocialMessage =
        chatSendDm(username, body, clientId)
    suspend fun sendTyping(username: String): Unit = chatSendTyping(username)
    suspend fun editDm(username: String, id: String, body: String): SocialMessage =
        chatEditDm(username, id, body)
    suspend fun deleteDm(username: String, id: String): Unit = chatDeleteDm(username, id)
    suspend fun deleteRoomMessage(room: String, id: String): Unit = chatDeleteRoomMessage(room, id)
    suspend fun forwardMessage(
        id: String,
        srcRoom: String?,
        peer: String? = null,
        room: String? = null,
    ): Boolean = chatForwardMessage(id, srcRoom, peer, room)
    suspend fun addSpaceMember(kind: String, slug: String, username: String): Boolean =
        spacesAddSpaceMember(kind, slug, username)
    suspend fun sendDmPhoto(
        username: String,
        file: File,
        caption: String = "",
        spoiler: Boolean = false,
        clientId: String? = null,
    ): SocialMessage = chatSendDmPhoto(username, file, caption, spoiler, clientId)
    suspend fun sendDmAudio(
        username: String,
        file: File,
        kind: String? = null,
        durationMs: Long = 0,
        caption: String = "",
        clientId: String? = null,
    ): SocialMessage = chatSendDmAudio(username, file, kind, durationMs, caption, clientId)
    suspend fun sendRoomMedia(
        room: String,
        file: File,
        kind: String,
        durationMs: Long = 0,
        caption: String = "",
        clientId: String? = null,
    ): SocialMessage? = chatSendRoomMedia(room, file, kind, durationMs, caption, clientId)
    suspend fun toggleReaction(username: String, id: String, emoji: String): Unit =
        chatToggleReaction(username, id, emoji)
    suspend fun pinMessage(username: String, id: String): Unit = chatPinMessage(username, id)
    suspend fun unpinMessage(username: String): Unit = chatUnpinMessage(username)
    suspend fun realtimeConfig(): RtConfigWire = chatRealtimeConfig()
    suspend fun fetchText(url: String): String = withContext(io) {
        val req = Request.Builder().url(url).build()
        http.newCall(req).execute().use { resp ->
            check(resp.isSuccessful) { "HTTP " + resp.code }
            resp.body?.string() ?: ""
        }
    }
    suspend fun realtimeTicket(): RtTicketWire? = chatRealtimeTicket()
    suspend fun toggleSaveMessage(id: String, room: String? = null): Boolean =
        chatToggleSaveMessage(id, room)
    suspend fun savedMessages(): List<SavedChatMessage>? = chatSavedMessages()
    suspend fun setThreadMuted(username: String, muted: Boolean): Unit =
        chatSetThreadMuted(username, muted)
    suspend fun mutedUsernames(): List<String>? = chatMutedUsernames()
    suspend fun setThreadBlocked(username: String, blocked: Boolean): Unit =
        chatSetThreadBlocked(username, blocked)
    suspend fun blockedUsernames(): List<String>? = chatBlockedUsernames()
    suspend fun clearThreadHistory(username: String): Int = chatClearThreadHistory(username)
    suspend fun rooms(): List<RoomEntry>? = chatRooms()
    suspend fun roomThread(room: String, before: String? = null, limit: Int = 50): RoomThreadPage? =
        chatRoomThread(room, before, limit)
    suspend fun sendRoomMessage(room: String, body: String, clientId: String? = null): SocialMessage? =
        chatSendRoomMessage(room, body, clientId)
    suspend fun toggleRoomReaction(
        room: String,
        messageId: String,
        emoji: String,
    ): List<MessageReaction> = chatToggleRoomReaction(room, messageId, emoji)

    // ── Spaces: create / join / settings / members (Native parity) ────

    // ── Spaces: create / join / settings / members (delegated to SocialApiSpaces.kt) ────
    suspend fun joinGroup(slug: String): Boolean = spacesJoinGroup(slug)
    suspend fun joinGroupByCode(code: String): Boolean = spacesJoinGroupByCode(code)
    suspend fun joinChannel(slug: String): Boolean = spacesJoinChannel(slug)
    suspend fun joinChannelByCode(code: String): Boolean = spacesJoinChannelByCode(code)
    suspend fun createGroup(name: String, slug: String? = null, visibility: String? = null): SocialGroup? =
        spacesCreateGroup(name, slug, visibility)
    suspend fun createChannel(name: String, slug: String? = null, visibility: String? = null): SocialChannel? =
        spacesCreateChannel(name, slug, visibility)
    suspend fun updateSpace(
        kind: String,
        slug: String,
        name: String? = null,
        description: String? = null,
        visibility: String? = null,
        avatarUrl: String? = null,
    ): Boolean = spacesUpdateSpace(kind, slug, name, description, visibility, avatarUrl)
    suspend fun spaceMembers(kind: String, slug: String): List<SpaceMember>? =
        spacesSpaceMembers(kind, slug)
    suspend fun setSpaceRole(kind: String, slug: String, username: String, role: String): Boolean =
        spacesSetSpaceRole(kind, slug, username, role)
    suspend fun kickSpaceMember(kind: String, slug: String, username: String): Boolean =
        spacesKickSpaceMember(kind, slug, username)
    suspend fun uploadSpaceAvatar(file: File): String? = spacesUploadSpaceAvatar(file)
    suspend fun inviteCode(kind: String, slug: String): String? = spacesInviteCode(kind, slug)
    suspend fun roomInfo(room: String): RoomInfoWire? = spacesRoomInfo(room)

    suspend fun uploadSocialVideo(file: File, mime: String): UploadedMedia =
        feedUploadSocialVideo(file, mime)

    suspend fun getSpaceRoles(kind: String, slug: String): List<SpaceRoleEntry>? = spacesGetSpaceRoles(kind, slug)
    suspend fun createSpaceRole(kind: String, slug: String, name: String, permissions: List<String>): Boolean =
        spacesCreateSpaceRole(kind, slug, name, permissions)
    suspend fun updateSpaceRole(kind: String, slug: String, roleId: String, name: String? = null, permissions: List<String>? = null): Boolean =
        spacesUpdateSpaceRole(kind, slug, roleId, name, permissions)
    suspend fun deleteSpaceRole(kind: String, slug: String, roleId: String): Boolean =
        spacesDeleteSpaceRole(kind, slug, roleId)
    suspend fun updateSpaceMember(kind: String, slug: String, username: String, role: String? = null, roleId: String? = null, tag: String? = null): Boolean =
        spacesUpdateSpaceMember(kind, slug, username, role, roleId, tag)
    suspend fun banSpaceMember(kind: String, slug: String, username: String, reason: String? = null, until: String? = null): Boolean =
        spacesBanSpaceMember(kind, slug, username, reason, until)
    suspend fun unbanSpaceMember(kind: String, slug: String, username: String): Boolean =
        spacesUnbanSpaceMember(kind, slug, username)
    suspend fun getSpaceBans(kind: String, slug: String): List<SpaceBanEntry>? = spacesGetSpaceBans(kind, slug)
    suspend fun updateSpaceSettings(kind: String, slug: String, slowModeSeconds: Int? = null, welcomeMessage: String? = null, userPerms: Map<String, Boolean>? = null): Boolean =
        spacesUpdateSpaceSettings(kind, slug, slowModeSeconds, welcomeMessage, userPerms)
    suspend fun setSpaceLive(kind: String, slug: String, action: String, title: String? = null): Boolean =
        spacesSetSpaceLive(kind, slug, action, title)
    suspend fun getSpaceLive(kind: String, slug: String): SpaceLive? = spacesGetSpaceLive(kind, slug)
    suspend fun startCinema(kind: String, slug: String, url: String, title: String): CinemaState? =
        spacesStartCinema(kind, slug, url, title)
    suspend fun syncCinema(kind: String, slug: String, isPlaying: Boolean, positionSec: Double): Boolean =
        spacesSyncCinema(kind, slug, isPlaying, positionSec)
    suspend fun syncCinema(kind: String, slug: String, isPlaying: Boolean, positionSec: Int): Boolean =
        spacesSyncCinema(kind, slug, isPlaying, positionSec.toDouble())
    suspend fun stopCinema(kind: String, slug: String): Boolean = spacesStopCinema(kind, slug)
    suspend fun getCinema(kind: String, slug: String): CinemaState? = spacesGetCinema(kind, slug)
    suspend fun getStoriesFeed(author: String? = null, limit: Int = 50, all: Boolean = false): List<SpaceStory>? =
        spacesGetStoriesFeed(author, limit, all)
    suspend fun postUserStory(body: String?, mediaIds: List<String> = emptyList(), durationMs: Long = 0L, ttlHours: Int = 24): Boolean =
        spacesPostUserStory(body, mediaIds, durationMs, ttlHours)
    suspend fun getSpaceStories(kind: String, slug: String): List<SpaceStory>? = spacesGetSpaceStories(kind, slug)
    suspend fun postSpaceStory(kind: String, slug: String, body: String?, mediaIds: List<String>, durationMs: Int = 0): Boolean =
        spacesPostSpaceStory(kind, slug, body, mediaIds, durationMs)
    suspend fun getStoryViews(storyId: String): List<StoryViewerEntry>? = spacesGetStoryViews(storyId)
    suspend fun markStoryViewed(storyId: String): Unit = spacesMarkStoryViewed(storyId)
    suspend fun deleteStory(storyId: String): Boolean = spacesDeleteStory(storyId)
    suspend fun groupRooms(groupSlug: String): List<GroupRoom>? = spacesGroupRooms(groupSlug)
    suspend fun createGroupRoom(groupSlug: String, name: String, slug: String): GroupRoom? =
        spacesCreateGroupRoom(groupSlug, name, slug)
    suspend fun renameGroupRoom(groupSlug: String, roomId: String, name: String): Boolean =
        spacesRenameGroupRoom(groupSlug, roomId, name)
    suspend fun deleteGroupRoom(groupSlug: String, roomId: String): Boolean =
        spacesDeleteGroupRoom(groupSlug, roomId)
    suspend fun setLastSeenPolicy(policy: String): Boolean = spacesSetLastSeenPolicy(policy)
    suspend fun spaceInfo(kind: String, slug: String): SpaceInfo? = spacesSpaceInfo(kind, slug)

    // ── Own-profile edits (delegated to SocialApiProfile.kt) ─────────────────
    suspend fun updateMyProfile(
        displayName: String? = null,
        bio: String? = null,
        birthDate: String? = null,
    ): SocialProfile = profileUpdateMyProfile(displayName, bio, birthDate)

    suspend fun uploadProfileAvatar(file: File): SocialProfile = profileUploadProfileAvatar(file)

    suspend fun uploadProfileCover(file: File): Pair<String, String> = profileUploadProfileCover(file)

    suspend fun clearProfileCover(): Unit = profileClearProfileCover()

    suspend fun changeUsername(username: String): Unit = profileChangeUsername(username)

    // ── Username claim (native complete-profile — no WebView) ────────────

    /** Advisory availability probe (GET /api/auth/username/available). */
    data class UsernameProbe(val available: Boolean, val reason: String? = null)

    // ── Auth & Account delegates (implementation in SocialApiAuth.kt) ─────────
    suspend fun usernameAvailable(username: String): UsernameProbe = authUsernameAvailable(username)
    suspend fun claimUsername(username: String, bio: String? = null): Unit = authClaimUsername(username, bio)
    suspend fun completeProfile(token: String, username: String, bio: String? = null): PasswordLoginResult =
        authCompleteProfile(token, username, bio)
    suspend fun initiateAuth(identifier: String, rememberMe: Boolean): AuthInitiateResult =
        authInitiateAuth(identifier, rememberMe)
    suspend fun verifyAuthCode(identifier: String, code: String, deviceId: String): AuthVerifyResult =
        authVerifyAuthCode(identifier, code, deviceId)
    fun googleSignInUrl(nonce: String): String = authGoogleSignInUrl(nonce)
    suspend fun exchangeMobileTicket(ticket: String, nonce: String): PasswordLoginResult =
        authExchangeMobileTicket(ticket, nonce)
    suspend fun loginWithPassword(identifier: String, password: String, deviceId: String): PasswordLoginResult =
        authLoginWithPassword(identifier, password, deviceId)
    suspend fun accountSettings(): AccountSettings = authAccountSettings()
    suspend fun accountSessions(): List<DeviceSession> = authAccountSessions()
    suspend fun revokeSession(sessionId: String): AccountAction = authRevokeSession(sessionId)
    suspend fun revokeOtherSessions(): AccountAction = authRevokeOtherSessions()
    suspend fun sendEmailChangeCode(email: String): AccountAction = authSendEmailChangeCode(email)
    suspend fun verifyEmailChange(email: String, code: String): AccountAction = authVerifyEmailChange(email, code)
    suspend fun sendPhoneChangeCode(phone: String): AccountAction = authSendPhoneChangeCode(phone)
    suspend fun verifyPhoneChange(phone: String, code: String): AccountAction = authVerifyPhoneChange(phone, code)
    suspend fun sendPasswordCode(): AccountAction = authSendPasswordCode()
    suspend fun setPassword(
        newPassword: String,
        currentPassword: String? = null,
        verificationCode: String? = null,
    ): AccountAction = authSetPassword(newPassword, currentPassword, verificationCode)
    suspend fun fetchAuthMethods(): List<String> = authFetchAuthMethods()

    suspend fun createComment(postId: String, text: String): SocialComment =
        feedCreateComment(postId, text)

    suspend fun toggleVote(postId: String): Unit = feedToggleVote(postId)

    suspend fun toggleSave(postId: String): Unit = feedToggleSave(postId)

    suspend fun deletePost(postId: String): Unit = feedDeletePost(postId)

    suspend fun editPost(postId: String, newBody: String): Boolean = feedEditPost(postId, newBody)

    suspend fun createPost(
        text: String,
        mediaIds: List<String> = emptyList(),
        spoilers: List<Boolean> = emptyList(),
    ): SocialPost = feedCreatePost(text, mediaIds, spoilers)

    suspend fun uploadSocialMedia(files: List<File>): List<UploadedMedia> =
        feedUploadSocialMedia(files)

    suspend fun followUser(username: String): Unit = profileFollowUser(username)

    suspend fun unfollowUser(username: String): Unit = profileUnfollowUser(username)

    /** Artemis artifact: plain { code, css } pair published to the proxy. */
    suspend fun pluginPlugins(): Map<String, String> = pluginMutex.withLock {
        val fresh = pluginCache != null && System.currentTimeMillis() - pluginCacheAt < 60_000
        if (!fresh) {
            val payload = getJson<PluginsWire>(WEB_ROOT + "/feed/plugins")
            pluginCache = payload.plugins.orEmpty()
                .filter { it.slug != null && it.componentId != null }
                .associate { it.slug!! to it.componentId!! }
            pluginCacheAt = System.currentTimeMillis()
        }
        pluginCache.orEmpty()
    }

    suspend fun artifact(componentId: String): Pair<String, String?> {
        val payload = getJson<ArtifactWire>(WEB_ROOT + "/component/" + android.net.Uri.encode(componentId))
        if (payload.missing == true || payload.code == null) {
            throw IOException("component not found: $componentId")
        }
        return payload.code!! to payload.css
    }

    /** First string field from a JSON body; null when absent or JSON null. */
    internal fun jsonString(text: String, key: String): String? = runCatching {
        val obj = json.decodeFromString(JsonObject.serializer(), text)
        val element = obj[key] as? JsonPrimitive
        if (element == null || element is JsonNull) null else element.content
    }.getOrNull()

    // ── Internals ──────────────────────────────────────────────────────────

    internal fun encodePost(postId: String): String = android.net.Uri.encode(postId)

    /**
     * Image type from the file's first bytes (JPEG/PNG/GIF/WebP/AVIF).
     * Falls back to image/jpeg — the staged copies the composer attaches
     * are re-encoded JPEG/PNG, so the sniff never misses in practice.
     */
    internal fun sniffImageMime(file: java.io.File): String {
        return runCatching {
            val head = ByteArray(12)
            java.io.FileInputStream(file).use { it.read(head) }
            when {
                head[0] == 0xFF.toByte() && head[1] == 0xD8.toByte() -> "image/jpeg"
                head[0] == 0x89.toByte() && head[1] == 0x50.toByte() -> "image/png"
                head[0] == 0x47.toByte() && head[1] == 0x49.toByte() -> "image/gif"
                head[0] == 0x52.toByte() && head[8] == 0x57.toByte() && head[9] == 0x45.toByte() -> "image/webp"
                head[4] == 0x66.toByte() && head[8] == 0x61.toByte() -> "image/avif"
                else -> "image/jpeg"
            }
        }.getOrDefault("image/jpeg")
    }


    internal inline fun <reified T> Response.read(): T {
        val status = code
        val bodyText = body?.string().orEmpty()
        if (!isSuccessful) {
            android.util.Log.e("SocialApi", "HTTP Error $status for ${request.url}: $bodyText")
            if (status == 401 || status == 403) throw AuthException(status)
            throw HttpException(status, "HTTP $status: $bodyText")
        }
        return json.decodeFromString(bodyText)
    }

    internal suspend inline fun <reified T> getJson(url: String): T = withContext(io) {
        val request = Request.Builder().url(url).get().build()
        http.newCall(request).execute().use { it.read<T>() }
    }

    internal suspend inline fun <reified T> postJson(url: String): T = withContext(io) {
        val body = "{}".toRequestBody("application/json".toMediaType())
        val request = Request.Builder().url(url).post(body).build()
        http.newCall(request).execute().use { it.read<T>() }
    }

    internal suspend fun post(url: String): Unit = withContext(io) {
        val body = "{}".toRequestBody("application/json".toMediaType())
        val request = Request.Builder().url(url).post(body).build()
        http.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                if (response.code == 401 || response.code == 403) throw AuthException(response.code)
                throw HttpException(response.code, "HTTP ${response.code}")
            }
            response.body?.string()
        }
    }

    internal suspend fun sendJson(method: String, url: String, body: JsonObject?): Boolean =
        withContext(io) {
            val payload = body?.toString()?.toRequestBody("application/json".toMediaType())
            val request = Request.Builder()
                .url(url)
                .method(method, payload)
                .build()
            http.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    if (response.code == 401 || response.code == 403) throw AuthException(response.code)
                    throw HttpException(response.code, "HTTP ${response.code}")
                }
                true
            }
        }

    /**
     * Graceful calls: Network failures (timeouts, unknown host, connection refused),
     * auth failures (401/403), and general exceptions resolve to null instead of crashing the app.
     */
    internal suspend inline fun <T> graceful(block: suspend () -> T): T? = try {
        block()
    } catch (error: AuthException) {
        null
    } catch (error: java.io.IOException) {
        android.util.Log.w("SocialApi", "Network/timeout in graceful call: ${error.message}")
        null
    } catch (error: Exception) {
        android.util.Log.w("SocialApi", "Exception in graceful call: ${error.message}")
        null
    }
}
