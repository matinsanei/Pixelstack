package cloud.artemify.mobile.ui

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.webkit.WebView
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Brush
import cloud.artemify.mobile.data.StorefrontRepository
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import androidx.core.view.WindowCompat
import cloud.artemify.mobile.R
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.FeedSort
import cloud.artemify.mobile.ui.AppShell
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.LocalPluginViewer
import cloud.artemify.mobile.ui.MediaViewerOpener
import cloud.artemify.mobile.ui.PluginRequest
import cloud.artemify.mobile.ui.PluginViewerOpener
import cloud.artemify.mobile.ui.PluginViewerScreen
import cloud.artemify.mobile.ui.ExploreScreen
import cloud.artemify.mobile.ui.FeedScreen
import cloud.artemify.mobile.ui.LoginScreen
import cloud.artemify.mobile.ui.MessagesScreen
import cloud.artemify.mobile.ui.ProfileScreen
import cloud.artemify.mobile.ui.SearchScreen
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.HazeStyle
import dev.chrisbanes.haze.HazeTint
import dev.chrisbanes.haze.haze
import dev.chrisbanes.haze.hazeChild
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * AppShell — native top bar + floating bottom nav pill + tab content.
 * Dark default theme (web parity); the toggle persists across cold starts.
 */

val LocalReelActive = androidx.compose.runtime.compositionLocalOf {
    androidx.compose.runtime.mutableStateOf(false)
}

enum class Tab { FEED, EXPLORE, SEARCH, MESSAGES, PROFILE, LOGIN }

@Composable
fun AppShell() {
    val context = androidx.compose.ui.platform.LocalContext.current
    var dark by rememberSaveable { mutableStateOf(loadTheme(context)) }
    var tab by rememberSaveable {
        // First app run (no captured session yet) lands directly on login.
        mutableStateOf(if (loadSessionToken(context) == null) Tab.LOGIN else Tab.FEED)
    }
    var sort by rememberSaveable { mutableStateOf(FeedSort.NEW) }
    // Search tab query lives in the SHELL so the navbar field stays the
    // single input while the results list streams underneath.
    var searchQuery by rememberSaveable { mutableStateOf("") }
    // Profile deep-link payload: set from search/explore; consumed on arrival.
    var pendingProfile by rememberSaveable { mutableStateOf<String?>(null) }
    // Direct-chat hand-off payload — set ONLY by navigations whose target is
    // the messages tab. Kept separate from pendingProfile so the always-on
    // messages page never auto-opens a thread for a profile deep-link.
    var pendingDirectChat by rememberSaveable { mutableStateOf<String?>(null) }
    // Open DM thread — a SHELL-level overlay (ChatOverlay rides above every
    // tab and the chrome); opening one hides top bar + bottom nav while up.
    var dmRoom by rememberSaveable { mutableStateOf<String?>(null) }
    var dmMeta by remember { mutableStateOf(ChatRowView("", "", "", "", false, false, "", "", false, null, 0)) }
    val openDm: (String, ChatRowView) -> Unit = { room, meta ->
        dmRoom = room.ifEmpty { null }
        dmMeta = meta
        Unit
    }
    val closeDm = {
        dmRoom = null
        pendingProfile = null
        pendingDirectChat = null
        Unit
    }
    // Account settings is a shell-level full-screen overlay for the self
    // profile (security status, contacts, password, active devices).
    // Plain remember (not saveable): signing out recreates the activity and a
    // restored "true" would drop the panel on top of the login screen.
    var settingsOpen by remember { mutableStateOf(false) }
    // Native complete-profile hand-off: an accessToken (session claim) or a
    // completion token (brand-new OTP account) — never the WebView, whose
    // `?token=` path only accepts completion tokens and bounced new users
    // straight back to the login screen.
    var claimToken by remember { mutableStateOf<String?>(null) }
    var claimUseSession by remember { mutableStateOf(false) }
    var pendingSpaceInvite by remember { mutableStateOf<IncomingSpaceInvite?>(null) }
    val bgNotifications by NotifSettings.enabled.collectAsState()
    val signOut: () -> Unit = {
        cloud.artemify.mobile.RtService.stop(context)
        NotificationCenter.reset(context)
        AppPresence.activeChat = null
        cloud.artemify.mobile.ui.AuthLinkBus.reset() // Clear auth state
        saveSessionToken(context, null)
        saveRefreshCookie(context, null)
        saveSelfUsername(context, null)
        AppGraph.api.bearerToken = null
        AppGraph.api.clearCookies()
        android.webkit.CookieManager.getInstance().apply {
            removeAllCookies(null)
            flush()
        }
        cloud.artemify.mobile.data.ChatCache.clear(context)
        cloud.artemify.mobile.data.FeedCache.clear()
        cloud.artemify.mobile.data.ProfileCache.clear()
        (context as? android.app.Activity)?.recreate()
    }
    // DM thread overlay is up → shell chrome (top bar + bottom nav) hides.
    val chatOpen = dmRoom != null
    // Brand splash only when a real tab follows it. First-run users land on
    // the login screen, which runs its own seamless entrance (animated
    // backdrop → logo halo → staggered fields) — no cut, no double logo.
    var showSplash by remember { mutableStateOf(loadSessionToken(context) != null) }

    // Restore a captured session (in-app WebView login writes it).
    LaunchedEffect(Unit) {
        PasscodeManager.checkAndLockOnResume(context)
        restoreSession(context)
        NotifSettings.init(context)
        NotificationCenter.selfUsername = loadSelfUsername(context).orEmpty()
        if (loadSessionToken(context) != null && backgroundNotificationsEnabled(context)) {
            cloud.artemify.mobile.RtService.start(context)
        }
        runCatching { cloud.artemify.mobile.ui.StoriesStore.refresh(AppGraph.api) }
    }

    // Notification permission (Android 13+): the foreground row and per-chat
    // notifications are invisible without it. Asked once, only when signed in.
    val notificationPermission = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.RequestPermission(),
    ) { }
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            loadSessionToken(context) != null &&
            androidx.core.content.ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    // Notifications tap-through: cold-start intents are parked in NavBus,
    // warm ones arrive on the flow. Both land on a shell-level thread.
    LaunchedEffect(Unit) {
        fun openTarget(target: String) {
            val isRoom = target.startsWith("g:") || target.startsWith("c:") || target.startsWith("r:")
            val short = target.removePrefix("g:").removePrefix("c:")
            tab = Tab.MESSAGES
            dmRoom = target
            dmMeta = ChatRowView(
                key = target,
                roomId = target,
                name = if (isRoom) short else target,
                avatarUrl = "",
                verified = false,
                isRoom = isRoom,
                lastBody = "",
                lastAt = "",
                lastMine = false,
                lastReadAt = null,
                unreadCount = 0,
            )
            AppPresence.activeChat = target
            NotificationCenter.dismiss(context, target)
        }
        NavBus.consume()?.let { target ->
            when (target) {
                is NavBus.Target.Chat -> openTarget(target.room)
                NavBus.Target.Inbox -> tab = Tab.MESSAGES
            }
        }
        NavBus.open.collect { target ->
            when (target) {
                is NavBus.Target.Chat -> openTarget(target.room)
                NavBus.Target.Inbox -> tab = Tab.MESSAGES
            }
            NavBus.consume()
        }
    }

    // The relay must stay quiet for the thread the user is reading.
    LaunchedEffect(dmRoom) {
        AppPresence.activeChat = dmRoom
    }

    // ── Back navigation: tabs (and their targets) go on a stack ───────────
    data class NavEntry(val tab: Tab, val profile: String?)
    val backStack = remember { androidx.compose.runtime.mutableStateListOf<NavEntry>() }
    fun navTo(next: Tab, profile: String?) {
        val selfName = loadSelfUsername(context)
        val normalizedProfile = if (next == Tab.PROFILE && profile != null && profile.equals(selfName, ignoreCase = true)) null else profile
        if (tab == next && pendingProfile == normalizedProfile && pendingDirectChat == normalizedProfile) return
        backStack.add(NavEntry(tab, pendingProfile))
        tab = next
        pendingProfile = normalizedProfile
        // Only a navigation INTO messages opens the direct-chat pane.
        // pendingProfile must never leak there: with the pager every page is
        // always composed, so a profile deep-link would otherwise open a chat
        // for that username instead of showing their profile.
        pendingDirectChat = if (next == Tab.MESSAGES) normalizedProfile else null
        Unit
    }
    fun popNav() {
        if (backStack.isNotEmpty()) {
            val prev = backStack.removeAt(backStack.lastIndex)
            tab = prev.tab
            pendingProfile = prev.profile
        }
    }
    // System back: unwind search or the tab stack first; only then leave the app.
    BackHandler(enabled = tab == Tab.SEARCH || backStack.isNotEmpty()) {
        if (tab == Tab.SEARCH) {
            searchQuery = ""
            if (backStack.isNotEmpty()) popNav() else tab = Tab.FEED
        } else {
            popNav()
        }
    }

    // ── Root tabs live on a horizontal pager ────────────────────────────────
    // Feed → Explore → Messages → Profile swipe like a slider; the nav pill
    // slides to match. Root-level swipes never touch the back stack. Search
    // and Login stay outside the pager (they are destinations, not stops).
    val mainTabs = listOf(Tab.FEED, Tab.EXPLORE, Tab.MESSAGES, Tab.PROFILE)
    val pagerState = androidx.compose.foundation.pager.rememberPagerState(
        initialPage = mainTabs.indexOf(tab).coerceAtLeast(0),
        pageCount = { mainTabs.size },
    )
    // True while an explicit navigation (pill click, deep-link, back) drives
    // the pager — its settle must not wipe the deep-link profile target it
    // just set.
    var navDriven by remember { mutableStateOf(false) }
    // Sync on TARGET page, not currentPage: a multi-page slide passes
    // through intermediate pages whose currentPage flips mid-flight —
    // reacting to those would set the tab to Explore/Messages on the way
    // and re-trigger the animation against itself (stuck-midway droplet).
    // targetPage only moves when the real destination changes.
    LaunchedEffect(pagerState) {
        androidx.compose.runtime.snapshotFlow { pagerState.targetPage }
            .collect { idx ->
                val next = mainTabs[idx]
                if (tab != next) {
                    // A gesture-driven arrival on Profile shows the
                    // signed-in user, never a stale deep-link target.
                    if (!navDriven && next == Tab.PROFILE) pendingProfile = null
                    if (next != Tab.MESSAGES) pendingDirectChat = null
                    navDriven = false
                    tab = next
                } else navDriven = false
            }
    }
    LaunchedEffect(tab) {
        val idx = mainTabs.indexOf(tab)
        if (idx >= 0 && pagerState.targetPage != idx) {
            pagerState.animateScrollToPage(idx)
        }
        navDriven = false
    }

    val launchLogin = {
        // Native magic-code login (Native-style). The web surface is
        // reserved for the rare complete-profile + Google SSO fallbacks.
        tab = Tab.LOGIN
        Unit
    }
    // Sign-in methods in admin-defined priority order (Google → email → OTP
    // → username/password by default). The screen re-renders once it arrives.
    var authMethods by remember {
        androidx.compose.runtime.mutableStateOf(cloud.artemify.mobile.data.DEFAULT_AUTH_METHODS)
    }
    LaunchedEffect(Unit) {
        authMethods = AppGraph.api.fetchAuthMethods()
    }
    // Message from an OAuth deep link we could not complete (expired ticket,
    // user cancelled, API error) — handed to the login screen once.
    var authNotice by remember { androidx.compose.runtime.mutableStateOf<String?>(null) }
    val finishLogin = {
        android.util.Log.d("AuthFlow", "finishLogin: Saving token and recreating activity")
        saveSessionToken(context, AppGraph.api.bearerToken)
        android.util.Log.d("AuthFlow", "Token saved, about to recreate()")
        // Screens cached from the anonymous state must reload with the session.
        (context as? android.app.Activity)?.recreate()
        android.util.Log.d("AuthFlow", "recreate() called")
        Unit
    }
    // OAuth + complete-profile run in their own Activity window (the in-tree
    // WebView never painted on WebView 155 — live DOM, zero frames).
    val loginWebResult = androidx.activity.compose.rememberLauncherForActivityResult(
        androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult(),
    ) { result ->
        android.util.Log.d("AuthFlow", "LoginWeb returned, resultCode=${result.resultCode}")
        val token = result.data?.getStringExtra(
            cloud.artemify.mobile.ui.LoginWebActivity.EXTRA_TOKEN,
        )
        android.util.Log.d("AuthFlow", "Token from WebView: ${if (token != null) "present" else "null"}")
        
        if (result.resultCode == android.app.Activity.RESULT_OK) {
            if (!token.isNullOrBlank()) {
                android.util.Log.d("AuthFlow", "Setting token from WebView")
                AppGraph.api.bearerToken = token
            }
            finishLogin()
        } else if (result.resultCode == android.app.Activity.RESULT_CANCELED) {
            // User cancelled - already have token, just finish login
            android.util.Log.d("AuthFlow", "User cancelled, but we have token, finishing login anyway")
            if (AppGraph.api.bearerToken != null) {
                finishLogin()
            }
        }
    }
    val openLoginWeb: (String?) -> Unit = { url ->
        val token = AppGraph.api.bearerToken
        if (!token.isNullOrBlank()) {
            // Set accessToken cookie before opening WebView so web can read it
            android.webkit.CookieManager.getInstance().apply {
                setAcceptCookie(true)
                val cookieAttr = "accessToken=$token; path=/; domain=.artemify.cloud; Secure; SameSite=Lax"
                setCookie("https://artemify.cloud", cookieAttr)
                setCookie("https://www.artemify.cloud", cookieAttr)
                setCookie("https://api.artemify.cloud", cookieAttr)
                flush()
            }
            android.util.Log.d("AuthFlow", "Set accessToken cookie for WebView")
        }
        
        val intent = android.content.Intent(
            context,
            cloud.artemify.mobile.ui.LoginWebActivity::class.java,
        )
        if (url != null) {
            intent.putExtra(cloud.artemify.mobile.ui.LoginWebActivity.EXTRA_URL, url)
        }
        loginWebResult.launch(intent)
    }
    // Google runs in the user's own browser (Chrome), not an in-app WebView:
    // their existing Google accounts and 2FA work there. The API then
    // redirects to `artemify://auth?ticket=…`, handled below.
    val launchGoogleLogin = {
        // Nonce bound to this install: a deep link minted for another device
        // cannot be replayed into this app (login-CSRF). Persisted so the app
        // can be killed by the browser without losing it.
        val prefs = context.getSharedPreferences("arta_prefs", android.content.Context.MODE_PRIVATE)
        val bytes = ByteArray(16)
        java.security.SecureRandom().nextBytes(bytes)
        val nonce = bytes.joinToString("") { "%02x".format(it) }
        prefs.edit().putString("auth_nonce", nonce).apply()
        val url = AppGraph.api.googleSignInUrl(nonce)
        runCatching {
            context.startActivity(
                android.content.Intent(
                    android.content.Intent.ACTION_VIEW,
                    android.net.Uri.parse(url),
                ).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK),
            )
        }
        Unit
    }

    // Deep-link return from the browser: exchange the one-time ticket for
    // real session cookies, then finish the login exactly like a native one.
    LaunchedEffect(Unit) {
        androidx.compose.runtime.snapshotFlow {
            cloud.artemify.mobile.ui.AuthLinkBus.pending
        }.collect { pending ->
            if (pending == null) return@collect
            
            // CRITICAL: Guard against concurrent exchange attempts
            if (cloud.artemify.mobile.ui.AuthLinkBus.exchanging) {
                android.util.Log.d("AuthFlow", "Already exchanging, skipping duplicate")
                return@collect
            }
            
            val uri = cloud.artemify.mobile.ui.AuthLinkBus.take() ?: return@collect
            val ticket = uri.getQueryParameter("ticket")
            val error = uri.getQueryParameter("error")
            when {
                !ticket.isNullOrBlank() -> {
                    cloud.artemify.mobile.ui.AuthLinkBus.exchanging = true
                    val nonce = context
                        .getSharedPreferences("arta_prefs", android.content.Context.MODE_PRIVATE)
                        .getString("auth_nonce", null)
                        .orEmpty()
                    val result = runCatching {
                        AppGraph.api.exchangeMobileTicket(ticket, nonce)
                    }.getOrNull()
                    cloud.artemify.mobile.ui.AuthLinkBus.exchanging = false
                    
                    when {
                        // Existing user - check if profile is complete
                        !result?.accessToken.isNullOrBlank() -> {
                            cloud.artemify.mobile.ui.AuthLinkBus.exchanging = true
                            android.util.Log.d("AuthFlow", "Login successful, checking profile...")
                            saveSessionToken(context, result!!.accessToken!!)
                            AppGraph.api.bearerToken = result.accessToken
                            
                            // Check if username exists
                            val profile = runCatching {
                                AppGraph.api.ownProfile()
                            }.getOrNull()
                            
                            cloud.artemify.mobile.ui.AuthLinkBus.exchanging = false
                            tab = Tab.LOGIN
                            
                            android.util.Log.d("AuthFlow", "Username: ${profile?.username}")
                            
                            if (profile?.username.isNullOrBlank()) {
                                // Session-authenticated but handle-less (new
                                // Google account): claim natively.
                                android.util.Log.d("AuthFlow", "No username, opening native claim")
                                claimToken = result.accessToken
                                claimUseSession = true
                            } else {
                                // Complete - finish login
                                android.util.Log.d("AuthFlow", "Profile complete, finishing login")
                                finishLogin()
                            }
                        }
                        // New user - complete profile via WebView
                        result?.nextStep == "complete-profile" && !result.token.isNullOrBlank() -> {
                            cloud.artemify.mobile.ui.AuthLinkBus.exchanging = false
                            tab = Tab.LOGIN
                            android.util.Log.d("AuthFlow", "New user, opening native claim")
                            claimToken = result.token
                            claimUseSession = false
                        }
                        else -> {
                            cloud.artemify.mobile.ui.AuthLinkBus.exchanging = false
                            tab = Tab.LOGIN
                            android.util.Log.e("AuthFlow", "Login failed: ${result?.message}")
                            authNotice = result?.message
                                ?: "Google sign-in failed. Please try again."
                        }
                    }
                }
                error != null -> {
                    tab = Tab.LOGIN
                    authNotice = if (error.contains("state") || error.contains("code")) {
                        "Google sign-in expired. Please try again."
                    } else {
                        "Google sign-in failed. Please try again."
                    }
                }
            }
        }
    }

    // Deep-link invite resolver: intercepts artemify.cloud URLs (e.g. https://artemify.cloud/m664b7xkn5)
    // or artemify:// scheme, checks if the group/channel exists, and opens JoinSpaceDialog.
    LaunchedEffect(Unit) {
        androidx.compose.runtime.snapshotFlow {
            cloud.artemify.mobile.ui.DeepLinkBus.pendingUri
        }.collect { pending ->
            if (pending == null) return@collect
            val uri = cloud.artemify.mobile.ui.DeepLinkBus.consume() ?: return@collect
            val path = uri.path?.trim('/').orEmpty()
            val queryCode = uri.getQueryParameter("code") ?: uri.getQueryParameter("invite")

            val token = when {
                !queryCode.isNullOrBlank() -> queryCode.trim()
                path.startsWith("join/") -> path.removePrefix("join/").trim()
                path.startsWith("groups/") -> path.removePrefix("groups/").trim()
                path.startsWith("channels/") -> path.removePrefix("channels/").trim()
                path.startsWith("g/") -> path.removePrefix("g/").trim()
                path.startsWith("c/") -> path.removePrefix("c/").trim()
                else -> path.substringAfterLast('/').trim()
            }

            if (token.isBlank()) return@collect

            var foundTarget: IncomingSpaceInvite? = null

            // Case A: Stateless invite code format (si.{kind}.{slug}.{exp}.{sig})
            if (token.startsWith("si.g.") || token.startsWith("si.c.")) {
                val parts = token.split(".")
                if (parts.size >= 3) {
                    val kind = if (parts[1] == "g") "groups" else "channels"
                    val slug = parts[2]
                    val spaceInfo = runCatching { AppGraph.api.spaceInfo(kind, slug) }.getOrNull()
                    if (spaceInfo != null) {
                        foundTarget = IncomingSpaceInvite(
                            kind = kind,
                            slug = slug,
                            info = spaceInfo,
                            inviteCode = token,
                        )
                    }
                }
            } else {
                // Case B: Direct slug (e.g. /m664b7xkn5 or /groups/m664b7xkn5)
                // Check if it is a group first
                val groupInfo = runCatching { AppGraph.api.spaceInfo("groups", token) }.getOrNull()
                if (groupInfo != null) {
                    foundTarget = IncomingSpaceInvite(
                        kind = "groups",
                        slug = token,
                        info = groupInfo,
                    )
                } else {
                    // Check if it is a channel
                    val channelInfo = runCatching { AppGraph.api.spaceInfo("channels", token) }.getOrNull()
                    if (channelInfo != null) {
                        foundTarget = IncomingSpaceInvite(
                            kind = "channels",
                            slug = token,
                            info = channelInfo,
                        )
                    }
                }
            }

            if (foundTarget != null) {
                pendingSpaceInvite = foundTarget
            } else {
                android.widget.Toast.makeText(
                    context,
                    "Space not found or link has expired",
                    android.widget.Toast.LENGTH_SHORT,
                ).show()
            }
        }
    }

    // Status bar icon color follows the theme (dark theme → light icons).
    val view = LocalView.current
    LaunchedEffect(dark) {
        (view.context as? Activity)?.window?.let { window ->
            WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = !dark
        }
    }

    // Brand splash: brief logo beat, then auto-fade (web shell parity).
    val splashAlpha = remember { Animatable(1f) }
    val splashScale = remember { Animatable(0.88f) }
    val logoFillAlpha = remember { Animatable(0.25f) }
    LaunchedEffect(Unit) {
        if (showSplash) {
            coroutineScope {
                launch {
                    splashScale.animateTo(1.0f, tween(durationMillis = 650, easing = FastOutSlowInEasing))
                }
                launch {
                    logoFillAlpha.animateTo(1.0f, tween(durationMillis = 650, easing = FastOutSlowInEasing))
                }
            }
            delay(100)
            splashAlpha.animateTo(0f, tween(durationMillis = 300, easing = FastOutSlowInEasing))
            showSplash = false
        }
    }

    ArtaTheme(dark = dark) {
        val arta = LocalArta.current

        // Full-screen media viewer state (fed by LocalMediaViewer).
        var mediaView by remember { mutableStateOf<Pair<List<String>, Int>?>(null) }
        val openMediaViewer: MediaViewerOpener = { images, startAt ->
            if (images.isNotEmpty()) mediaView = images to startAt
        }

        // Full-screen plugin viewer state (fed by the native plugin peek cards).
        var pluginView by remember { mutableStateOf<PluginRequest?>(null) }
        val openPluginViewer: PluginViewerOpener = { request -> pluginView = request }

        // Full-screen global story viewer state (fed by LocalStoryViewer).
        var activeStoryAuthor by remember { mutableStateOf<String?>(null) }
        val openStoryViewer: StoryViewerOpener = { author ->
            activeStoryAuthor = author
        }

        val statusBar = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
        val navBar = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()

        val isCinemaDocked = CinemaSessionManager.mode == CinemaPlayerMode.DOCKED_TOP &&
            !CinemaSessionManager.isDismissed &&
            CinemaSessionManager.state != null

        val effectiveStatusBar = if (isCinemaDocked) 0.dp else statusBar
        val contentPadding = PaddingValues(
            top = effectiveStatusBar + 56.dp,
            bottom = navBar + 76.dp,
        )

        val config = LocalConfiguration.current
        val screenWidth = config.screenWidthDp.dp
        val dockedVideoHeight = screenWidth * (9f / 16f)
        val dockedTopOffset = if (isCinemaDocked) statusBar + 4.dp + dockedVideoHeight else 0.dp

        val reelActiveState = remember { mutableStateOf(false) }
        val isStoreActive = StorefrontRepository.isStoreActive
        val chromeVisible = tab != Tab.LOGIN && !settingsOpen && !showSplash && !chatOpen && !reelActiveState.value && !isStoreActive

        androidx.compose.runtime.CompositionLocalProvider(
            LocalMediaViewer provides openMediaViewer,
            LocalPluginViewer provides openPluginViewer,
            LocalStoryViewer provides openStoryViewer,
            LocalReelActive provides reelActiveState,
        ) {
        // Backdrop blur: every screen is the blur source under the glass nav.
        val hazeState = remember { HazeState() }
        Box(
            Modifier
                .fillMaxSize()
                .background(arta.background),
        ) {
            Box(
                Modifier
                    .fillMaxSize()
                    .padding(top = dockedTopOffset)
                    .haze(state = hazeState),
            ) {
            // ── Root tab content: pager for the four slider tabs; Search and
            //    Login swap in as full-screen destinations outside it ────────
            if (tab == Tab.LOGIN) {
                LoginScreen(
                    // Full-screen login: no top bar / bottom nav padding.
                    contentPadding = PaddingValues(top = effectiveStatusBar, bottom = navBar),
                    onBrowse = { tab = Tab.FEED },
                    authMethods = authMethods,
                    externalError = authNotice,
                    onExternalErrorShown = { authNotice = null },
                    onGoogleSignIn = launchGoogleLogin,
                    onCompleteProfile = { token ->
                        // New OTP account: finish natively with the one-time
                        // completion token (the web `?token=` flow rejects
                        // every other token type).
                        claimToken = token
                        claimUseSession = false
                    },
                    onAuthenticated = { token ->
                        claimToken = null
                        saveSessionToken(context, token)
                        AppGraph.api.bearerToken = token
                        finishLogin()
                    },
                    claimToken = claimToken,
                    claimUseSession = claimUseSession,
                    onClaimCancel = {
                        claimToken = null
                        claimUseSession = false
                    },
                )
            } else {
                AppShellTabsPager(
                    mainTabs = mainTabs,
                    pagerState = pagerState,
                    tab = tab,
                    sort = sort,
                    onSortChange = { sort = it },
                    contentPadding = contentPadding,
                    onNavTo = { nextTab, profile -> navTo(nextTab, profile) },
                    onSignIn = launchLogin,
                    onSignOut = signOut,
                    pendingDirectChat = pendingDirectChat,
                    onOpenDm = openDm,
                    pendingProfile = pendingProfile,
                    onOpenSettings = { settingsOpen = true },
                    onPopNav = { popNav() },
                    searchQuery = searchQuery,
                    arta = arta,
                )
            }

            // ── Account settings overlay (chrome hides under it) ─────────
            BackHandler(enabled = settingsOpen) { settingsOpen = false }
            if (settingsOpen) {
                SettingsScreen(
                    contentPadding = PaddingValues(top = effectiveStatusBar, bottom = navBar),
                    onBack = { settingsOpen = false },
                    onSignOut = {
                        settingsOpen = false
                        signOut()
                    },
                    backgroundNotifications = bgNotifications,
                    onBackgroundNotificationsChange = { enabled ->
                        NotifSettings.set(context, enabled)
                    },
                )
            }

            // ── Top bar (translucent, floats over content): logo + wide
            //    search field + theme toggle (web topbar parity) ────────────
            // Chrome stays firmly anchored in place across chat navigations
            // to eliminate frame drops and visual pops.

            // Autofocus the navbar search the moment the search tab opens.
            // Hidden on the full-screen login tab.
            val searchFocus = remember { androidx.compose.ui.focus.FocusRequester() }
            LaunchedEffect(tab) {
                if (tab == Tab.SEARCH) {
                    kotlinx.coroutines.delay(140)
                    runCatching { searchFocus.requestFocus() }
                }
            }
            AnimatedVisibility(
                visible = chromeVisible,
                modifier = Modifier.align(Alignment.TopCenter).zIndex(10f),
                enter = fadeIn(tween(150, easing = FastOutSlowInEasing), initialAlpha = 0.5f) + slideInVertically(
                    animationSpec = tween(150, easing = FastOutSlowInEasing),
                    initialOffsetY = { -it / 3 },
                ),
                exit = fadeOut(tween(100)),
            ) {
                AppShellTopBar(
                    tab = tab,
                    dark = dark,
                    onToggleTheme = {
                        dark = !dark
                        saveTheme(context, dark)
                    },
                    searchQuery = searchQuery,
                    onSearchQueryChange = { searchQuery = it },
                    onOpenSearch = { navTo(Tab.SEARCH, null) },
                    onCloseSearch = { tab = Tab.FEED },
                    searchFocus = searchFocus,
                    effectiveStatusBar = effectiveStatusBar,
                    arta = arta,
                )
            }

            // ── Brand splash overlay ────────────────────────────────────────
            AppShellSplashScreen(
                showSplash = showSplash,
                splashAlpha = splashAlpha,
                splashScale = splashScale,
                logoFillAlpha = logoFillAlpha,
                dark = dark,
                arta = arta,
            )
            } // ── padded content Box (haze source) closes here: the glass nav
              //    must be its SIBLING — a hazeChild inside a haze node crashes.

            // ── Bottom nav — compact floating pill with real edge margins,
            //    equal slots, and ONE active droplet that covers the WHOLE
            //    key (icon + label) and glides between slots ────────────────
            val navBlur by androidx.compose.animation.core.animateDpAsState(
                targetValue = if (chromeVisible) 0.dp else 12.dp,
                animationSpec = tween(150, easing = FastOutSlowInEasing),
                label = "navBlur",
            )
            AnimatedVisibility(
                visible = chromeVisible,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .zIndex(10f)
                    .blur(navBlur),
                enter = fadeIn(tween(150, easing = FastOutSlowInEasing), initialAlpha = 0.5f) + slideInVertically(
                    animationSpec = tween(150, easing = FastOutSlowInEasing),
                    initialOffsetY = { (it * 0.35f).toInt() },
                ),
                exit = fadeOut(tween(100)),
            ) {
                AppShellBottomBar(
                    tab = tab,
                    pagerState = pagerState,
                    hazeState = hazeState,
                    navBar = navBar,
                    arta = arta,
                    onNavTo = { item, profile -> navTo(item, profile) },
                )
            }

            // ── Overlays: DM Chat, Media, Plugin, Story, Cinema, Passcode ──
            AppShellOverlays(
                context = context,
                dmRoom = dmRoom,
                dmMeta = dmMeta,
                dockedTopOffset = dockedTopOffset,
                contentPadding = contentPadding,
                onCloseDm = closeDm,
                mediaView = mediaView,
                onDismissMedia = { mediaView = null },
                pluginView = pluginView,
                onDismissPlugin = { pluginView = null },
                activeStoryAuthor = activeStoryAuthor,
                onDismissStory = { activeStoryAuthor = null },
                onAddStory = {
                    activeStoryAuthor = null
                    tab = Tab.FEED
                },
                myUsername = loadSelfUsername(context),
            )

            // Direct space invite modal (triggered from https://artemify.cloud/... deep links)
            pendingSpaceInvite?.let { target ->
                JoinSpaceDialog(
                    target = target,
                    onDismiss = { pendingSpaceInvite = null },
                    onJoined = { roomRef ->
                        pendingSpaceInvite = null
                        val isRoom = roomRef.startsWith("g:") || roomRef.startsWith("c:") || roomRef.startsWith("r:")
                        val short = roomRef.removePrefix("g:").removePrefix("c:")
                        tab = Tab.MESSAGES
                        dmRoom = roomRef
                        dmMeta = ChatRowView(
                            key = roomRef,
                            roomId = roomRef,
                            name = if (isRoom) target.info.name.ifBlank { short } else target.info.name,
                            avatarUrl = target.info.avatarUrl,
                            verified = false,
                            isRoom = isRoom,
                            lastBody = "",
                            lastAt = "",
                            lastMine = false,
                            lastReadAt = null,
                            unreadCount = 0,
                        )
                    },
                )
            }
        }
        }
    }
}

