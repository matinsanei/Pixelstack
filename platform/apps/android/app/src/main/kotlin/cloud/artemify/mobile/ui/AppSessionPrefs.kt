package cloud.artemify.mobile.ui

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import cloud.artemify.mobile.data.AppGraph
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

private const val KEYSTORE_ALIAS = "arta_session_aes_key"
private const val ENC_PREFIX = "enc_v1:"

private fun getOrCreateSecretKey(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (ks.getKey(KEYSTORE_ALIAS, null) as? SecretKey)?.let { return it }
    val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    keyGen.init(
        KeyGenParameterSpec.Builder(
            KEYSTORE_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
    )
    return keyGen.generateKey()
}

private fun encryptSecret(plain: String): String {
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
    val iv = cipher.iv
    val ct = cipher.doFinal(plain.toByteArray(Charsets.UTF_8))
    val combined = ByteArray(1 + iv.size + ct.size)
    combined[0] = iv.size.toByte()
    System.arraycopy(iv, 0, combined, 1, iv.size)
    System.arraycopy(ct, 0, combined, 1 + iv.size, ct.size)
    return ENC_PREFIX + Base64.encodeToString(combined, Base64.NO_WRAP)
}

private fun decryptSecret(stored: String?): String? {
    if (stored.isNullOrBlank()) return null
    if (!stored.startsWith(ENC_PREFIX)) return stored
    return runCatching {
        val raw = Base64.decode(stored.removePrefix(ENC_PREFIX), Base64.NO_WRAP)
        val ivLen = raw[0].toInt() and 0xFF
        val iv = raw.copyOfRange(1, 1 + ivLen)
        val ct = raw.copyOfRange(1 + ivLen, raw.size)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(), GCMParameterSpec(128, iv))
        String(cipher.doFinal(ct), Charsets.UTF_8)
    }.getOrNull()
}

private const val PREFS = "arta_prefs"
private const val PREF_DARK = "dark"
private const val PREF_TOKEN = "session_token"
private const val PREF_REFRESH = "refresh_cookie"
internal const val PREF_BG_NOTIFICATIONS = "bg_notifications"
private const val PREF_SELF_USERNAME = "self_username"
private const val PREF_STORE_HANDLE = "active_store_handle"

fun saveActiveStoreHandle(context: Context, handle: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .apply {
            if (handle.isNullOrBlank()) remove(PREF_STORE_HANDLE) else putString(PREF_STORE_HANDLE, handle)
        }
        .apply()
}

fun loadActiveStoreHandle(context: Context): String? =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getString(PREF_STORE_HANDLE, null)

fun saveSessionToken(context: Context, token: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .apply {
            if (token == null) remove(PREF_TOKEN) else putString(PREF_TOKEN, encryptSecret(token))
        }
        .apply()
}

fun loadSessionToken(context: Context): String? {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val raw = prefs.getString(PREF_TOKEN, null) ?: return null
    val dec = decryptSecret(raw)
    if (dec != null && !raw.startsWith(ENC_PREFIX)) {
        val migrated = runCatching { saveSessionToken(context, dec) }
        if (migrated.isFailure) {
            Log.w("AuthFlow", "Legacy session token encryption migration failed", migrated.exceptionOrNull())
            return null
        }
    }
    return dec
}

/** Rotating refresh cookie lives its own prefs life (rotation-proof). */
internal fun saveRefreshCookie(context: Context, value: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .apply {
            if (value == null) remove(PREF_REFRESH) else putString(PREF_REFRESH, encryptSecret(value))
        }
        .apply()
}

internal fun loadRefreshCookie(context: Context): String? {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val raw = prefs.getString(PREF_REFRESH, null) ?: return null
    val dec = decryptSecret(raw)
    if (dec != null && !raw.startsWith(ENC_PREFIX)) {
        val migrated = runCatching { saveRefreshCookie(context, dec) }
        if (migrated.isFailure) {
            Log.w("AuthFlow", "Legacy refresh cookie encryption migration failed", migrated.exceptionOrNull())
            return null
        }
    }
    return dec
}

/** Cached self username so the notification relay can drop own echoes even
 *  when the service starts before the profile request finishes. */
internal fun saveSelfUsername(context: Context, value: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .apply {
            if (value.isNullOrBlank()) remove(PREF_SELF_USERNAME) else putString(PREF_SELF_USERNAME, value)
        }
        .apply()
}

internal fun loadSelfUsername(context: Context): String? {
    val saved = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getString(PREF_SELF_USERNAME, null)
    if (!saved.isNullOrBlank()) return saved
    val inMem = InboxCache.meName
    if (!inMem.isNullOrBlank()) {
        saveSelfUsername(context, inMem)
        return inMem
    }
    val token = loadSessionToken(context) ?: AppGraph.api.bearerToken
    if (!token.isNullOrBlank()) {
        try {
            val parts = token.split(".")
            if (parts.size >= 2) {
                val payloadJson = String(Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_WRAP))
                val json = JSONObject(payloadJson)
                val extracted = json.optString("username").ifBlank { json.optString("preferred_username") }
                if (extracted.isNotBlank()) {
                    saveSelfUsername(context, extracted)
                    return extracted
                }
            }
        } catch (_: Exception) {}
    }
    return null
}

/** Background delivery is on by default; the settings switch flips it. */
internal fun backgroundNotificationsEnabled(context: Context): Boolean =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .getBoolean(PREF_BG_NOTIFICATIONS, true)

internal fun setBackgroundNotifications(context: Context, enabled: Boolean) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .putBoolean(PREF_BG_NOTIFICATIONS, enabled)
        .apply()
}

/** Wire token rotation + cookie restore for whichever process is running —
 *  the UI or the notification service starting cold in the background. */
internal fun restoreSession(context: Context) {
    AppGraph.api.onAccessTokenRotated = { token -> saveSessionToken(context, token) }
    AppGraph.api.onRefreshCookieObserved = { value -> saveRefreshCookie(context, value) }
    AppGraph.api.restoreRefreshCookie(loadRefreshCookie(context))
    val token = loadSessionToken(context)
    Log.d("AuthFlow", "restoreSession: token = ${if (token != null) "present" else "null"}")
    token?.let { AppGraph.api.bearerToken = it }
    val savedStore = loadActiveStoreHandle(context)
    if (!savedStore.isNullOrBlank()) {
        cloud.artemify.mobile.data.StorefrontRepository.loadStore(savedStore)
    }
}

internal fun loadTheme(context: Context): Boolean =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(PREF_DARK, true)

internal fun saveTheme(context: Context, dark: Boolean) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        .edit()
        .putBoolean(PREF_DARK, dark)
        .apply()
}
