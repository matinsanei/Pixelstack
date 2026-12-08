package cloud.artemify.mobile

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import cloud.artemify.mobile.ui.InboxCache
import cloud.artemify.mobile.ui.NotificationCenter
import cloud.artemify.mobile.ui.loadSelfUsername
import cloud.artemify.mobile.ui.restoreSession
import cloud.artemify.mobile.ui.saveSelfUsername
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * RtService — the always-on delivery channel for devices without Play
 * services. It owns the shared rt.v1 socket (RtClient), renders per-chat
 * notifications and surfaces a silent, minimal foreground row so the OS keeps
 * the process alive.
 *
 * Resource discipline:
 * - ONE socket per device, shared with any open chat screen via the
 *   ref-counted RtClient.want(source, …).
 * - The heartbeat is 45s (server idles at 90s) and no REST polling runs while
 *   the socket is healthy; the mute/room cache refreshes every 10 minutes.
 * - When the user signs out or turns background delivery off, the service and
 *   the socket both stop — nothing is left dialing.
 */
class RtService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var cacheJob: Job? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private var rooms: List<cloud.artemify.mobile.data.RoomEntry> = emptyList()
    private var muted: Set<String> = emptySet()

    override fun onCreate() {
        super.onCreate()
        // Immediately satisfy Android foreground service requirement before any disk/network I/O
        try {
            NotificationCenter.ensureChannels(this)
            startForegroundCompat()
        } catch (e: Throwable) {
            Log.e(TAG, "Early startForegroundCompat failed in onCreate", e)
        }

        restoreSession(this)
        NotificationCenter.selfUsername = loadSelfUsername(this).orEmpty()
        RtClient.init(this)

        RtClient.want("service", true)

        scope.launch {
            RtClient.frames.collect { frame ->
                if (frame is RtFrame.Msg) {
                    if (frame.msg.body.startsWith("[CinemaSync:")) return@collect
                    runCatching {
                        NotificationCenter.onMessage(this@RtService, frame.msg, muted, rooms)
                    }
                }
            }
        }
        cacheJob = scope.launch {
            while (isActive) {
                refreshCache()
                delay(CACHE_MS)
            }
        }
        registerNetwork()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Enforce foreground state upon every start command
        try {
            startForegroundCompat()
        } catch (e: Throwable) {
            Log.e(TAG, "startForegroundCompat failed in onStartCommand", e)
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        cacheJob?.cancel()
        networkCallback?.let { runCatching { network().unregisterNetworkCallback(it) } }
        RtClient.want("service", false)
        scope.cancel()
        super.onDestroy()
    }

    private fun startForegroundCompat(connected: Boolean = RtClient.isLive()) {
        try {
            NotificationCenter.ensureChannels(this)
            val notification = NotificationCenter.serviceNotification(this, connected)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                try {
                    ServiceCompat.startForeground(
                        this,
                        NotificationCenter.SERVICE_NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
                    )
                } catch (e: Throwable) {
                    Log.w(TAG, "ServiceCompat specialUse failed, trying direct startForeground: ${e.message}")
                    startForeground(
                        NotificationCenter.SERVICE_NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE,
                    )
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ServiceCompat.startForeground(
                    this,
                    NotificationCenter.SERVICE_NOTIFICATION_ID,
                    notification,
                    0,
                )
            } else {
                startForeground(
                    NotificationCenter.SERVICE_NOTIFICATION_ID,
                    notification,
                )
            }
        } catch (e: Throwable) {
            Log.e(TAG, "startForegroundCompat fatal error", e)
        }
    }

    private suspend fun refreshCache() {
        runCatching {
            if (NotificationCenter.selfUsername.isBlank()) {
                AppGraph.api.ownProfile()?.username?.takeIf { it.isNotBlank() }?.let { name ->
                    NotificationCenter.selfUsername = name
                    InboxCache.meName = name
                    saveSelfUsername(this@RtService, name)
                }
            }
        }
        runCatching { AppGraph.api.rooms() }.onSuccess { list ->
            if (list != null) {
                rooms = list
                InboxCache.rooms = list
            }
        }
        runCatching { AppGraph.api.mutedUsernames() }.onSuccess { list ->
            if (list != null) {
                muted = list.toSet()
                InboxCache.muted = muted
            }
        }
    }

    private fun registerNetwork() {
        runCatching {
            networkCallback = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    RtClient.knock()
                }
            }.also { network().registerDefaultNetworkCallback(it) }
        }
    }

    private fun network(): ConnectivityManager =
        getSystemService(ConnectivityManager::class.java)

    companion object {
        private const val TAG = "rt-service"
        private const val CACHE_MS = 10 * 60 * 1000L

        fun start(context: Context) {
            if (cloud.artemify.mobile.ui.loadSessionToken(context).isNullOrBlank()) return
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    try {
                        ContextCompat.startForegroundService(
                            context,
                            Intent(context, RtService::class.java),
                        )
                    } catch (e: Throwable) {
                        Log.w(TAG, "startForegroundService failed, falling back to startService: ${e.message}")
                        context.startService(Intent(context, RtService::class.java))
                    }
                } else {
                    context.startService(Intent(context, RtService::class.java))
                }
            } catch (e: Throwable) {
                Log.w(TAG, "start refused: ${e.message}")
            }
        }

        fun stop(context: Context) {
            runCatching { context.stopService(Intent(context, RtService::class.java)) }
        }
    }
}
