package cloud.artemify.mobile

import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat
import cloud.artemify.mobile.ui.AppPresence
import cloud.artemify.mobile.ui.AppShell
import cloud.artemify.mobile.ui.NavBus
import cloud.artemify.mobile.ui.NotificationCenter
import coil.Coil
import coil.ImageLoader
import coil.decode.VideoFrameDecoder
import coil.disk.DiskCache
import coil.memory.MemoryCache

/**
 * MainActivity — single-activity Compose shell. Edge-to-edge; the shell owns
 * status/nav insets and draws the dark-first theme over them.
 */

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        installCrashLogger()
        cloud.artemify.mobile.ui.AppThemeEngine.init(this)
        cloud.artemify.mobile.ui.DynamicFontManager.init(this)
        cloud.artemify.mobile.ui.EmojiThemeManager.init(this)
        cloud.artemify.mobile.ui.StickerFavoritesManager.init(this)
        cloud.artemify.mobile.ui.GestureTrace.init(this)
        cloud.artemify.mobile.data.CmsRepository.init(this)
        val imageLoader = ImageLoader.Builder(this)
            .memoryCache {
                MemoryCache.Builder(this)
                    .maxSizePercent(0.25)
                    .build()
            }
            .diskCache {
                DiskCache.Builder()
                    .directory(cacheDir.resolve("image_cache"))
                    .maxSizeBytes(250L * 1024 * 1024)
                    .build()
            }
            .components {
                add(VideoFrameDecoder.Factory())
            }
            .crossfade(true)
            .build()
        Coil.setImageLoader(imageLoader)
        // Restore user session immediately before any Compose UI starts
        cloud.artemify.mobile.ui.restoreSession(this)
        enableEdgeToEdge()
        WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = false
        // Cold start from the OAuth deep link (`artemify://auth?ticket=…`).
        cloud.artemify.mobile.ui.AuthLinkBus.offer(intent?.data)
        // Cold start from domain / app deep links (`https://artemify.cloud/...`).
        cloud.artemify.mobile.ui.DeepLinkBus.offer(intent?.data)
        // Cold start from a notification tap (chat thread or inbox).
        intent?.let { offerNotificationTarget(it) }
        setContent {
            AppShell()
        }
    }

    /** Warm start: the Custom Tab redirects back into the running app. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        cloud.artemify.mobile.ui.AuthLinkBus.offer(intent.data)
        cloud.artemify.mobile.ui.DeepLinkBus.offer(intent.data)
        offerNotificationTarget(intent)
    }

    override fun onResume() {
        super.onResume()
        AppPresence.foreground = true
        cloud.artemify.mobile.ui.PasscodeManager.checkAndLockOnResume(this)
    }

    override fun onPause() {
        AppPresence.foreground = false
        cloud.artemify.mobile.ui.PasscodeManager.recordBackground()
        super.onPause()
    }

    private fun offerNotificationTarget(intent: Intent) {
        val chat = intent.getStringExtra(NotificationCenter.EXTRA_OPEN_CHAT)
        val inbox = intent.getBooleanExtra(NotificationCenter.EXTRA_OPEN_INBOX, false)
        if (chat == null && !inbox) return
        NavBus.offerIntent(chat, inbox)
        intent.removeExtra(NotificationCenter.EXTRA_OPEN_CHAT)
        intent.removeExtra(NotificationCenter.EXTRA_OPEN_INBOX)
    }
}

/**
 * MIUI strips app logcat, so park any uncaught exception on disk for later
 * review before letting the default handler run the normal crash flow.
 */
private fun Context.installCrashLogger() {
    val previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, err ->
        runCatching {
            val dir = getExternalFilesDir(null) ?: filesDir
            java.io.File(dir, "crash.log").writeText(
                "thread=" + thread.name + "\nandroid=" + android.os.Build.VERSION.SDK_INT + " device=" + android.os.Build.MODEL + "\n\n" +
                    android.util.Log.getStackTraceString(err),
            )
        }
        previous?.uncaughtException(thread, err)
    }
}
