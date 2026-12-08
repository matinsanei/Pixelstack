package cloud.artemify.mobile.ui

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * DeepLinkBus — manages inbound deep links from external apps, browsers, and shares
 * for artemify.cloud URLs (e.g. `https://artemify.cloud/m664b7xkn5`, `https://artemify.cloud/groups/:slug`,
 * `artemify://...`).
 */
object DeepLinkBus {
    /** Raw incoming URI awaiting processing */
    var pendingUri: String? by mutableStateOf(null)
        private set

    /** Guard to prevent duplicate re-processing */
    private var lastHandled: String? = null

    fun offer(uri: Uri?) {
        val safe = uri ?: return
        val scheme = safe.scheme?.lowercase() ?: return

        // Skip auth tickets (handled by AuthLinkBus)
        if (scheme == "artemify" && safe.host.equals("auth", ignoreCase = true)) {
            return
        }

        // Only accept artemify.cloud or artemify scheme
        if (scheme == "https" || scheme == "http") {
            val host = safe.host?.lowercase().orEmpty()
            if (host != "artemify.cloud" && !host.endsWith(".artemify.cloud")) {
                return
            }
        } else if (scheme != "artemify") {
            return
        }

        val uriString = safe.toString()
        if (uriString != lastHandled) {
            pendingUri = uriString
        }
    }

    @Synchronized
    fun consume(): Uri? {
        val uriStr = pendingUri ?: return null
        lastHandled = uriStr
        pendingUri = null
        return Uri.parse(uriStr)
    }

    fun clear() {
        pendingUri = null
    }
}
