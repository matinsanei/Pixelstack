package cloud.artemify.mobile.ui

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * Bridge between an OAuth deep link (`artemify://auth?ticket=…`) delivered to
 * MainActivity and the Compose shell, which owns the session.
 *
 * Google sign-in runs in a Chrome Custom Tab: the API parks a one-time ticket
 * and redirects to this scheme. MainActivity hands the URI over here, the
 * shell exchanges the ticket for real cookies and finishes the login.
 */
object AuthLinkBus {
    const val SCHEME = "artemify"
    const val HOST = "auth"

    /** Full deep-link URI awaiting consumption, or null. */
    var pending: String? by mutableStateOf(null)
        private set

    /** True while the ticket exchange round-trip is in flight. */
    var exchanging: Boolean by mutableStateOf(false)
    
    /** Guard to prevent duplicate processing */
    private var lastTaken: String? = null

    fun offer(uri: Uri?) {
        val safe = uri ?: return
        if (!safe.scheme.equals(SCHEME, ignoreCase = true)) return
        if (!safe.host.equals(HOST, ignoreCase = true)) return
        pending = safe.toString()
    }

    @Synchronized
    fun take(): Uri? {
        val value = pending ?: return null
        // Prevent duplicate take() on same URL
        if (value == lastTaken) {
            android.util.Log.d("AuthLinkBus", "Duplicate take() prevented for: ${value.take(50)}...")
            return null
        }
        lastTaken = value
        pending = null
        return Uri.parse(value)
    }
    
    /** Clear state on logout */
    fun reset() {
        lastTaken = null
        pending = null
        exchanging = false
    }
}
