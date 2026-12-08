package cloud.artemify.mobile.data

import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException

// ── Auth & Account implementations for SocialApi ──────────────────────────

internal suspend fun SocialApi.authUsernameAvailable(username: String): SocialApi.UsernameProbe = withContext(io) {
    val request = Request.Builder()
        .url(AUTH_ROOT + "/username/available?username=" +
            java.net.URLEncoder.encode(username.trim().lowercase(), "UTF-8"))
        .get()
        .build()
    http.newCall(request).execute().use { response ->
        val text = response.body?.string().orEmpty()
        if (!response.isSuccessful) {
            SocialApi.UsernameProbe(available = true)
        } else {
            val available = jsonString(text, "available") == "true"
            SocialApi.UsernameProbe(available = available, reason = jsonString(text, "reason"))
        }
    }
}

internal suspend fun SocialApi.authClaimUsername(username: String, bio: String? = null): Unit = withContext(io) {
    val payload = buildJsonObject {
        put("username", username.trim().lowercase())
        if (!bio.isNullOrBlank()) put("bio", bio.trim())
    }.toString().toRequestBody("application/json".toMediaType())
    val request = Request.Builder()
        .url(AUTH_ROOT + "/profile/username")
        .post(payload)
        .build()
    http.newCall(request).execute().use { response ->
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            val text = response.body?.string().orEmpty()
            val message = runCatching { org.json.JSONObject(text).optString("message") }
                .getOrNull()?.takeIf { it.isNotEmpty() }
            throw HttpException(response.code, message ?: "HTTP ${response.code}")
        }
    }
}

internal suspend fun SocialApi.authCompleteProfile(token: String, username: String, bio: String? = null): PasswordLoginResult = withContext(io) {
    val payload = buildJsonObject {
        put("username", username.trim().lowercase())
        if (!bio.isNullOrBlank()) put("bio", bio.trim())
    }.toString()
    val request = Request.Builder()
        .url(AUTH_ROOT + "/complete-profile")
        .post(payload.toRequestBody("application/json".toMediaType()))
        .build()
    val previous = bearerToken
    bearerToken = token
    try {
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            when {
                response.isSuccessful -> PasswordLoginResult(accessToken = jsonString(text, "accessToken"))
                else -> {
                    val message = runCatching {
                        json.decodeFromString(JsonObject.serializer(), text)["message"]
                    }.getOrNull()?.let { (it as? JsonPrimitive)?.content }
                    PasswordLoginResult(message = message ?: "HTTP " + response.code)
                }
            }
        }
    } finally {
        bearerToken = previous
    }
}

internal suspend fun SocialApi.authInitiateAuth(identifier: String, rememberMe: Boolean): AuthInitiateResult {
    val payload = buildJsonObject {
        put("identifier", identifier)
        put("rememberMe", rememberMe)
    }.toString()
    return withContext(io) {
        val request = Request.Builder()
            .url(AUTH_ROOT + "/initiate")
            .post(payload.toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            val retryAfter = runCatching {
                json.decodeFromString(JsonObject.serializer(), text)["retryAfter"]
            }.getOrNull()?.let { (it as? JsonPrimitive)?.content?.toIntOrNull() }
            when (response.code) {
                200 -> AuthInitiateResult(ok = true)
                404 -> AuthInitiateResult(ok = false, userNotFound = true)
                429 -> AuthInitiateResult(ok = false, retryAfterSeconds = retryAfter ?: 30)
                else -> AuthInitiateResult(ok = false, message = "HTTP " + response.code)
            }
        }
    }
}

internal suspend fun SocialApi.authVerifyAuthCode(identifier: String, code: String, deviceId: String): AuthVerifyResult {
    val payload = buildJsonObject {
        if (identifier.contains("@")) put("email", identifier) else put("phone", identifier)
        put("code", code)
        put("deviceId", deviceId)
    }.toString()
    return withContext(io) {
        val request = Request.Builder()
            .url(AUTH_ROOT + "/phone/magic-code/verify")
            .post(payload.toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            val obj = runCatching {
                json.decodeFromString(JsonObject.serializer(), text).jsonObject
            }.getOrNull()
            fun key(value: String): String? {
                val element = obj?.get(value) as? JsonPrimitive
                return if (element == null || element is JsonNull) null else element.content
            }
            when {
                response.isSuccessful -> AuthVerifyResult(
                    nextStep = key("nextStep"),
                    token = key("token"),
                    accessToken = key("accessToken"),
                )
                response.code == 429 -> AuthVerifyResult(
                    retryAfterSeconds = key("retryAfter")?.toIntOrNull() ?: 30,
                )
                else -> {
                    val invalid = key("code") == "OTP_INVALID_CODE"
                    AuthVerifyResult(
                        invalid = invalid,
                        expired = key("code") == "OTP_EXPIRED_CODE",
                        message = key("message"),
                    )
                }
            }
        }
    }
}

internal fun SocialApi.authGoogleSignInUrl(nonce: String): String =
    AUTH_ROOT + "/google?app=1&client=" + java.net.URLEncoder.encode(nonce, "UTF-8")

internal suspend fun SocialApi.authExchangeMobileTicket(ticket: String, nonce: String): PasswordLoginResult {
    val payload = buildJsonObject {
        put("ticket", ticket)
        put("nonce", nonce)
    }.toString()
    return withContext(io) {
        val request = Request.Builder()
            .url(AUTH_ROOT + "/mobile/exchange")
            .post(payload.toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            if (response.isSuccessful) {
                val accessToken = jsonString(text, "accessToken")
                val token = jsonString(text, "token")
                val nextStep = jsonString(text, "nextStep")
                PasswordLoginResult(
                    accessToken = accessToken,
                    token = token,
                    nextStep = nextStep,
                )
            } else {
                val message = jsonString(text, "message") ?: "Exchange failed: ${response.code}"
                PasswordLoginResult(message = message)
            }
        }
    }
}

internal suspend fun SocialApi.authLoginWithPassword(
    identifier: String,
    password: String,
    deviceId: String,
): PasswordLoginResult {
    val payload = buildJsonObject {
        put("identifier", identifier)
        put("password", password)
        put("deviceId", deviceId)
    }.toString()
    return withContext(io) {
        val request = Request.Builder()
            .url(AUTH_ROOT + "/login")
            .post(payload.toRequestBody("application/json".toMediaType()))
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            val token = jsonString(text, "accessToken")
            when {
                response.isSuccessful && !token.isNullOrBlank() ->
                    PasswordLoginResult(accessToken = token)
                response.code == 401 -> PasswordLoginResult(invalid = true)
                response.code == 429 -> PasswordLoginResult(
                    retryAfterSeconds = jsonString(text, "retryAfter")?.toIntOrNull() ?: 30,
                )
                else -> PasswordLoginResult(
                    disabled = jsonString(text, "code") == "AUTH_METHOD_DISABLED",
                    message = jsonString(text, "message"),
                )
            }
        }
    }
}

internal suspend fun SocialApi.authAccountSettings(): AccountSettings = withContext(io) {
    val request = Request.Builder()
        .url(API_BASE + "/me/settings")
        .get()
        .build()
    http.newCall(request).execute().use { response ->
        val text = response.body?.string().orEmpty()
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw IOException(jsonString(text, "message") ?: "HTTP ${response.code}")
        }
        parseAccountSettings(text) ?: throw IOException("Malformed account settings")
    }
}

internal suspend fun SocialApi.authAccountSessions(): List<DeviceSession> = withContext(io) {
    val request = Request.Builder()
        .url(API_BASE + "/sessions/me")
        .get()
        .build()
    http.newCall(request).execute().use { response ->
        val text = response.body?.string().orEmpty()
        if (!response.isSuccessful) {
            if (response.code == 401 || response.code == 403) throw AuthException(response.code)
            throw IOException(jsonString(text, "message") ?: "HTTP ${response.code}")
        }
        parseSessions(text)
    }
}

internal suspend fun SocialApi.authRevokeSession(sessionId: String): AccountAction = withContext(io) {
    val request = Request.Builder()
        .url(API_BASE + "/sessions/" + android.net.Uri.encode(sessionId))
        .delete()
        .build()
    http.newCall(request).execute().use { response ->
        val text = response.body?.string().orEmpty()
        AccountAction(
            ok = response.isSuccessful,
            message = jsonString(text, "message"),
            unauthorized = response.code == 401 || response.code == 403,
        )
    }
}

internal suspend fun SocialApi.authRevokeOtherSessions(): AccountAction = accountPost("/sessions/revoke-all", null)

internal suspend fun SocialApi.authSendEmailChangeCode(email: String): AccountAction = accountPost(
    "/me/email/send-code",
    buildJsonObject { put("email", email.trim().lowercase()) },
)

internal suspend fun SocialApi.authVerifyEmailChange(email: String, code: String): AccountAction = accountPost(
    "/me/email/verify",
    buildJsonObject {
        put("email", email.trim().lowercase())
        put("code", code.trim())
    },
)

internal suspend fun SocialApi.authSendPhoneChangeCode(phone: String): AccountAction = accountPost(
    "/me/phone/send-code",
    buildJsonObject { put("phone", phone.trim()) },
)

internal suspend fun SocialApi.authVerifyPhoneChange(phone: String, code: String): AccountAction = accountPost(
    "/me/phone/verify",
    buildJsonObject {
        put("phone", phone.trim())
        put("code", code.trim())
    },
)

internal suspend fun SocialApi.authSendPasswordCode(): AccountAction = accountPost("/me/password/send-code", null)

internal suspend fun SocialApi.authSetPassword(
    newPassword: String,
    currentPassword: String? = null,
    verificationCode: String? = null,
): AccountAction = accountPost(
    "/me/password",
    buildJsonObject {
        put("newPassword", newPassword)
        if (!currentPassword.isNullOrBlank()) put("currentPassword", currentPassword)
        if (!verificationCode.isNullOrBlank()) put("verificationCode", verificationCode)
    },
)

internal suspend fun SocialApi.authFetchAuthMethods(): List<String> = withContext(io) {
    runCatching {
        val request = Request.Builder()
            .url(API_BASE + "/shops/resolve?host=" + STORE_HOST)
            .get()
            .build()
        http.newCall(request).execute().use { response ->
            val text = response.body?.string().orEmpty()
            val root = json.decodeFromString(JsonObject.serializer(), text)
            val settings = root["settings"] as? JsonObject
                ?: root["shop"]?.let { (it as? JsonObject)?.get("settings") as? JsonObject }
            val methods = settings?.get("authMethods") as? JsonArray
            val parsed = methods
                ?.mapNotNull { (it as? JsonPrimitive)?.content }
                ?.filter { it.isNotBlank() }
                .orEmpty()
            if (parsed.isEmpty()) {
                DEFAULT_AUTH_METHODS
            } else {
                val legacy = setOf(
                    listOf("otp", "email"),
                    listOf("otp", "email", "password"),
                    listOf("email", "otp"),
                    listOf("email", "otp", "password"),
                )
                if ("google" !in parsed && parsed in legacy) listOf("google") + parsed else parsed
            }
        }
    }.getOrElse { DEFAULT_AUTH_METHODS }
}

private suspend fun SocialApi.accountPost(path: String, body: JsonObject?): AccountAction = withContext(io) {
    val request = Request.Builder()
        .url(API_BASE + path)
        .post((body?.toString() ?: "{}").toRequestBody("application/json".toMediaType()))
        .build()
    http.newCall(request).execute().use { response ->
        val text = response.body?.string().orEmpty()
        AccountAction(
            ok = response.isSuccessful,
            message = jsonString(text, "message"),
            unauthorized = response.code == 401 || response.code == 403,
            settings = parseAccountSettings(text),
        )
    }
}

private fun SocialApi.parseAccountSettings(text: String): AccountSettings? {
    val root = runCatching { json.decodeFromString(JsonObject.serializer(), text) }.getOrNull()
        ?: return null
    val settings = root["settings"] as? JsonObject ?: return null
    fun str(key: String): String? =
        (settings[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content
    fun bool(key: String): Boolean = str(key)?.equals("true", ignoreCase = true) == true
    return AccountSettings(
        email = str("email"),
        phone = str("phone"),
        hasEmail = bool("hasEmail"),
        hasPhone = bool("hasPhone"),
        hasPassword = bool("hasPassword"),
        isVerified = bool("isVerified"),
    )
}

private fun SocialApi.parseSessions(text: String): List<DeviceSession> {
    val root = runCatching { json.decodeFromString(JsonObject.serializer(), text) }.getOrNull()
        ?: return emptyList()
    val rows = root["sessions"] as? JsonArray ?: return emptyList()
    return rows.mapNotNull { row ->
        val obj = row as? JsonObject ?: return@mapNotNull null
        fun str(key: String): String? =
            (obj[key] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content
        val id = str("id") ?: return@mapNotNull null
        DeviceSession(
            id = id,
            ipAddress = str("ipAddress"),
            userAgent = str("userAgent"),
            lastUsedAt = str("lastUsedAt"),
            authMethod = str("authMethod"),
            isCurrent = str("isCurrent")?.equals("true", ignoreCase = true) == true,
        )
    }
}
