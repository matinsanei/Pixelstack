package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthException
import cloud.artemify.mobile.data.ProfileCache
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.data.parseIso
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.PostCard
import cloud.artemify.mobile.ui.SignInPrompt
import cloud.artemify.mobile.ui.VerifiedBadge
import cloud.artemify.mobile.ui.ProfileScreen
import coil.compose.AsyncImage
import java.io.File
import java.io.IOException
import java.util.Locale
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
    viewUsername: String?,
    contentPadding: PaddingValues,
    onSignIn: () -> Unit = {},
    onSignOut: () -> Unit = {},
    onMessage: () -> Unit = {},
    onOpenChat: (String) -> Unit = {},
    onOpenProfile: (String) -> Unit = {},
    onOpenSettings: () -> Unit = {},
    onBack: () -> Unit = {},
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    // Session cache: render instantly from the last visit, refresh silently.
    val cached = remember(viewUsername) { ProfileCache.read(viewUsername) }
    var profile by remember(viewUsername) { mutableStateOf(cached?.profile) }
    var posts by remember(viewUsername) { mutableStateOf(cached?.posts.orEmpty()) }
    var signedOut by remember(viewUsername) { mutableStateOf(false) }
    var failed by remember(viewUsername) { mutableStateOf(false) }
    var followView by rememberSaveable { mutableStateOf<String?>(null) }
    var profileTab by rememberSaveable { mutableStateOf("posts") }
    var savedPostsList by remember { mutableStateOf<List<SocialPost>>(emptyList()) }
    var loadingSavedPosts by remember { mutableStateOf(false) }
    var showMarketplaceTicket by remember { mutableStateOf(false) }
    // Follow state mirrors profile.isFollowing off the wire, optimistic flip.
    var isFollowing by remember(viewUsername) { mutableStateOf(false) }
    var followBusy by remember(viewUsername) { mutableStateOf(false) }
    val signedIn = AppGraph.api.bearerToken != null
    val selfUsername = remember(context) { loadSelfUsername(context) }
    val isSelf = viewUsername == null ||
        (selfUsername != null && selfUsername.equals(viewUsername, ignoreCase = true)) ||
        (profile != null && selfUsername != null && selfUsername.equals(profile?.username, ignoreCase = true)) ||
        (profile != null && NotificationCenter.selfUsername.isNotEmpty() && profile?.username.equals(NotificationCenter.selfUsername, ignoreCase = true))

    // Preload storefront layout when entering store tab
    LaunchedEffect(profileTab, viewUsername, profile?.username) {
        if (profileTab == "store") {
            val handle = (profile?.username ?: viewUsername)?.lowercase()?.trim()
            if (!handle.isNullOrBlank()) {
                StorefrontRepository.loadStore(handle)
            }
        }
    }

    // ── Self editing (web panel parity) ─────────────────────────────────
    // Row taps open inline dialogs; avatar/cover go through the image
    // picker + multipart uploads. State mirrors the server profile object.
    var showEditSheet by remember { mutableStateOf(false) }
    var editField by remember { mutableStateOf<String?>(null) }
    var editBusy by remember { mutableStateOf(false) }
    var pickTarget by remember { mutableStateOf<String?>(null) }
    var uploadBusy by remember { mutableStateOf(false) }
    val scope = remember { CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        val target = pickTarget
        if (uri == null || target == null || uploadBusy || isSelf.not()) {
            pickTarget = null
            return@rememberLauncherForActivityResult
        }
        scope.launch {
            val sessionGen = ProfileCache.currentSession()
            val staged = File(context.cacheDir, "arta-stage-" + System.currentTimeMillis() + ".img")
            try {
                uploadBusy = true
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read the picked image")
                when (target) {
                    "avatar" -> profile = mergeProfile(profile, AppGraph.api.uploadProfileAvatar(staged))
                    "cover" -> {
                        val url = AppGraph.api.uploadProfileCover(staged).second
                        profile = profile?.copy(coverUrl = url)
                    }
                }
                profile?.let { person -> ProfileCache.storeProfile(viewUsername, person, expectedSession = sessionGen) }
                Toast.makeText(context, "Updated", Toast.LENGTH_SHORT).show()
            } catch (err: Exception) {
                Toast.makeText(context, err.message ?: "Upload failed", Toast.LENGTH_LONG).show()
            } finally {
                staged.delete()
                uploadBusy = false
                pickTarget = null
            }
        }
    }
    fun clearCoverQuietly() {
        scope.launch {
            try {
                uploadBusy = true
                AppGraph.api.clearProfileCover()
                profile = profile?.copy(coverUrl = null)
                profile?.let { person -> ProfileCache.storeProfile(viewUsername, person) }
            } catch (err: Exception) {
                Toast.makeText(context, err.message ?: "Remove failed", Toast.LENGTH_LONG).show()
            } finally {
                uploadBusy = false
            }
        }
    }
    val saveEdit: (String, String) -> Unit = { field, raw ->
        scope.launch {
            try {
                editBusy = true
                when (field) {
                    "name" -> profile = mergeProfile(profile, AppGraph.api.updateMyProfile(displayName = raw))
                    "bio" -> profile = mergeProfile(profile, AppGraph.api.updateMyProfile(bio = raw))
                    "birthday" -> {
                        val iso = raw.trim()
                        if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(iso)) {
                            Toast.makeText(context, "Use YYYY-MM-DD", Toast.LENGTH_SHORT).show()
                            return@launch
                        }
                        profile = mergeProfile(profile, AppGraph.api.updateMyProfile(birthDate = iso))
                    }
                    "username" -> {
                        AppGraph.api.changeUsername(raw)
                        profile = profile?.copy(username = raw.trim())
                    }
                }
                profile?.let { person -> ProfileCache.storeProfile(viewUsername, person) }
                editField = null
                Toast.makeText(context, "Saved", Toast.LENGTH_SHORT).show()
            } catch (err: Exception) {
                Toast.makeText(context, err.message ?: "Save failed", Toast.LENGTH_LONG).show()
            } finally {
                editBusy = false
            }
        }
    }

    LaunchedEffect(viewUsername) {
        signedOut = false
        failed = false
        isFollowing = false
        val currentSelf = loadSelfUsername(context)
        val matchesSelf = viewUsername == null || (currentSelf != null && currentSelf.equals(viewUsername, ignoreCase = true))

        if (matchesSelf) {
            try {
                val me = AppGraph.api.ownProfile()
                if (me == null) {
                    if (viewUsername == null && AppGraph.api.bearerToken == null) {
                        signedOut = true
                    } else {
                        val person = if (viewUsername != null) runCatching { AppGraph.api.profile(viewUsername) }.getOrNull() else null
                        if (person != null) {
                            profile = person
                            isFollowing = false
                            posts = runCatching { AppGraph.api.userFeed(person.username) }.getOrDefault(emptyList())
                            ProfileCache.store(viewUsername, person, posts)
                        } else if (profile == null) {
                            profile = ProfileCache.read(viewUsername)?.profile
                        }
                    }
                } else {
                    saveSelfUsername(context, me.username)
                    NotificationCenter.selfUsername = me.username
                    profile = runCatching { AppGraph.api.profile(me.username) }.getOrNull()
                        ?.let { full -> mergeProfile(full, me) } ?: me
                    isFollowing = false
                    posts = AppGraph.api.userFeed(me.username)
                    ProfileCache.store(null, profile ?: me, posts)
                }
            } catch (err: Exception) {
                if (viewUsername != null) {
                    runCatching {
                        val person = AppGraph.api.profile(viewUsername)
                        profile = person
                        isFollowing = false
                        posts = AppGraph.api.userFeed(viewUsername)
                    }.onFailure { failed = true }
                } else {
                    failed = true
                }
            }
        } else {
            try {
                val person = AppGraph.api.profile(viewUsername)
                profile = person
                if (currentSelf != null && currentSelf.equals(person.username, ignoreCase = true)) {
                    isFollowing = false
                } else {
                    isFollowing = person.isFollowing
                }
                posts = AppGraph.api.userFeed(viewUsername)
                profile?.let { p -> ProfileCache.store(viewUsername, p, posts) }
            } catch (err: Exception) {
                failed = true
            }
        }
    }

    fun applyVote(postId: String) {
        val wasVoted = posts.firstOrNull { it.id == postId }?.hasVoted ?: return
        posts = posts.map { post ->
            if (post.id == postId) {
                post.copy(hasVoted = !wasVoted, voteCount = post.voteCount + (if (wasVoted) -1 else 1))
            } else {
                post
            }
        }
        CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate).launch {
            try {
                AppGraph.api.toggleVote(postId)
            } catch (err: Exception) {
                posts = posts.map { post ->
                    if (post.id == postId) {
                        post.copy(hasVoted = wasVoted, voteCount = post.voteCount + (if (wasVoted) 1 else -1))
                    } else {
                        post
                    }
                }
                if (err is AuthException) {
                    Toast.makeText(context, "Sign in to vote", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    LaunchedEffect(profileTab, isSelf) {
        if (profileTab == "saved" && isSelf && savedPostsList.isEmpty()) {
            loadingSavedPosts = true
            try {
                savedPostsList = AppGraph.api.savedPosts()
            } catch (_: Exception) {}
            finally {
                loadingSavedPosts = false
            }
        }
    }

    fun onFollowTap(username: String) {
        when {
            !signedIn -> {
                Toast.makeText(context, "Sign in to follow people", Toast.LENGTH_SHORT).show()
                onSignIn()
            }
            followBusy -> Unit
            else -> {
                val target = isFollowing
                isFollowing = !target
                followBusy = true
                CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate).launch {
                    try {
                        if (target) AppGraph.api.unfollowUser(username) else AppGraph.api.followUser(username)
                    } catch (err: Exception) {
                        isFollowing = target
                        val message = when (err) {
                            is AuthException -> "Sign in to follow people"
                            else -> "Follow failed."
                        }
                        Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
                    } finally {
                        followBusy = false
                    }
                }
            }
        }
    }

    if (signedOut) {
        SignInPrompt(
            contentPadding = contentPadding,
            message = "Your profile and bookmarks live behind a sign in.",
            onSignIn = onSignIn,
        )
        return
    }

    if (profile == null && !failed) {
        ProfileSkeleton(
            contentPadding = contentPadding,
            showBack = viewUsername != null,
            onBack = onBack,
        )
        return
    }

    val person = profile
    Box(modifier = Modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = contentPadding,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // ── The profile HEADER CARD ────────
            item {
                ProfileHeaderCard(
                    person = person,
                    isSelf = isSelf,
                    viewUsername = viewUsername,
                    uploadBusy = uploadBusy,
                    pickTarget = pickTarget,
                    onPickCover = {
                        pickTarget = "cover"
                        picker.launch("image/*")
                    },
                    onClearCover = { clearCoverQuietly() },
                    onPickAvatar = {
                        pickTarget = "avatar"
                        picker.launch("image/*")
                    },
                    onBack = onBack,
                    onOpenEditSheet = { showEditSheet = true },
                    onOpenSettings = onOpenSettings,
                    onMessage = { onMessage() },
                    onOpenStore = {
                        val targetHandle = (person?.username ?: profile?.username ?: viewUsername)?.lowercase()?.trim()
                        if (targetHandle.isNullOrBlank()) return@ProfileHeaderCard

                        if (isSelf) {
                            val savedHandle = cloud.artemify.mobile.ui.loadActiveStoreHandle(context) ?: targetHandle
                            val isApproved = person?.vendorStatus == "approved" || profile?.vendorStatus == "approved"

                            if (StorefrontRepository.currentStore?.storeHandle?.equals(savedHandle, ignoreCase = true) == true) {
                                StorefrontRepository.openStore(StorefrontRepository.currentStore, isOwner = true)
                            } else {
                                StorefrontRepository.loadStore(savedHandle) { loadedStore ->
                                    if (loadedStore != null) {
                                        StorefrontRepository.openStore(loadedStore, isOwner = true)
                                    } else if (isApproved) {
                                        StorefrontRepository.openOnboarding()
                                    } else {
                                        showMarketplaceTicket = true
                                    }
                                }
                            }
                        } else {
                            // Visitor / another user viewing storefront
                            if (StorefrontRepository.currentStore?.storeHandle?.equals(targetHandle, ignoreCase = true) == true) {
                                StorefrontRepository.openStore(StorefrontRepository.currentStore, isOwner = false)
                            } else {
                                StorefrontRepository.loadStore(targetHandle) { loadedStore ->
                                    if (loadedStore != null) {
                                        StorefrontRepository.openStore(loadedStore, isOwner = false)
                                    } else {
                                        Toast.makeText(
                                            context,
                                            "This user has not launched their storefront yet.",
                                            Toast.LENGTH_SHORT
                                        ).show()
                                    }
                                }
                            }
                        }
                    },
                    onOpenMarketplaceTicket = { showMarketplaceTicket = true },
                    signedIn = signedIn,
                    isFollowing = isFollowing,
                    followBusy = followBusy,
                    onFollowTap = { onFollowTap(it) },
                    arta = arta,
                )
            }

            // ── Card 2: Dedicated Distinct Info/About Card ──
            item {
                ProfileInfoCard(
                    person = person,
                    isSelf = isSelf,
                    failed = failed,
                    editBusy = editBusy,
                    onFollowersClick = { followView = "followers" },
                    onFollowingClick = { followView = "following" },
                    onEditUsername = { editField = "username" },
                    onEditBio = { editField = "bio" },
                    onEditBirthday = { editField = "birthday" },
                    arta = arta,
                )
            }

        if (failed) {
            item {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("No such user.", style = ArtaTypography.titleMedium, color = arta.textPrimary)
                }
            }
        }

        // ── Posts / About / Saved segmented switcher & content ────────
        profileContentTabs(
            profileTab = profileTab,
            onTabSelected = { profileTab = it },
            isSelf = isSelf,
            failed = failed,
            person = person,
            posts = posts,
            savedPostsList = savedPostsList,
            loadingSavedPosts = loadingSavedPosts,
            onVote = { postId -> applyVote(postId) },
            onRemoveSaved = { postId ->
                savedPostsList = savedPostsList.filter { it.id != postId }
                scope.launch { runCatching { AppGraph.api.toggleSave(postId) } }
            },
            onOpenProfile = { username -> onOpenProfile(username) },
            onOpenStoreStage = { StorefrontRepository.openStage() },
            onOpenStoreOnboarding = { StorefrontRepository.openOnboarding() },
            onOpenStudio = { StorefrontRepository.openStudio() },
            arta = arta,
        )
    }
    // ── Edit profile bottom sheet & dialogs ───────────────────────────
    ProfileEditModals(
        showEditSheet = showEditSheet,
        onDismissEditSheet = { showEditSheet = false },
        person = person,
        onPickAvatar = {
            showEditSheet = false
            pickTarget = "avatar"
            picker.launch("image/*")
        },
        onPickCover = {
            showEditSheet = false
            pickTarget = "cover"
            picker.launch("image/*")
        },
        onSelectEditField = { field ->
            showEditSheet = false
            editField = field
        },
        editField = editField,
        onDismissEditField = { if (!editBusy) editField = null },
        editBusy = editBusy,
        onSaveEdit = { field, value -> saveEdit(field, value) },
        arta = arta,
    )

    // Follow-list overlay (followers / following).
    androidx.compose.animation.AnimatedVisibility(
        visible = followView != null,
        enter = androidx.compose.animation.fadeIn(androidx.compose.animation.core.tween(150)),
        exit = androidx.compose.animation.fadeOut(androidx.compose.animation.core.tween(150)),
        modifier = Modifier.fillMaxSize().zIndex(100f),
    ) {
        FollowListScreen(
            username = (profile?.username ?: viewUsername).orEmpty(),
            mode = followView ?: "followers",
            onBack = { followView = null },
            onOpenProfile = { targetUser ->
                followView = null
                onOpenProfile(targetUser)
            },
        )
    }

    if (showMarketplaceTicket) {
        MarketplaceTicketDialog(
            onDismiss = { showMarketplaceTicket = false },
            onOpenSupportChat = {
                showMarketplaceTicket = false
                onOpenChat("support")
            },
            arta = arta,
        )
    }
    }
}

