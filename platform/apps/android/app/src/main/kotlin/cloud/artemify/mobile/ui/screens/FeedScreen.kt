package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthException
import cloud.artemify.mobile.data.FeedSort
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.SpaceStory
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.Entrance
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.PostCard
import cloud.artemify.mobile.ui.TabPill
import cloud.artemify.mobile.ui.FeedScreen
import cloud.artemify.mobile.ui.GestureTrace
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * FeedScreen — web FeedList parity: composer dock on top (collapsed pill →
 * full editor), sliding TabPill Hot/New + push bell row, post cards, dashed
 * empty state, cursor pagination. Pull-to-refresh and optimistic vote/save
 * stay native-owned for responsiveness.
 */

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedScreen(
    sort: FeedSort,
    onSortChange: (FeedSort) -> Unit,
    contentPadding: PaddingValues,
    onOpenProfile: (String) -> Unit,
    onSignIn: () -> Unit,
    isActive: Boolean = true,
) {
    val arta = LocalArta.current
    val context = LocalContext.current

    var posts by remember(sort) { mutableStateOf<List<SocialPost>>(emptyList()) }
    var cursor by remember(sort) { mutableStateOf("") }
    var loading by remember(sort) { mutableStateOf(true) }
    var loadingMore by remember(sort) { mutableStateOf(false) }
    var refreshing by remember { mutableStateOf(false) }
    var error by remember(sort) { mutableStateOf<String?>(null) }
    var savedIds by remember { mutableStateOf(setOf<String>()) }
    var me by remember { mutableStateOf<SocialProfile?>(null) }
    var composerOpen by rememberSaveable { mutableStateOf(false) }
    var fabComposerOpen by rememberSaveable { mutableStateOf(false) }
    var draft by rememberSaveable { mutableStateOf("") }
    val deletingPostIds = remember { mutableStateListOf<String>() }
    var publishSuccessBanner by remember { mutableStateOf<String?>(null) }
    val globalStories by StoriesStore.storiesState
    var localStories by remember { mutableStateOf<List<SpaceStory>>(emptyList()) }
    val displayStories = remember(localStories, globalStories) {
        if (localStories.isNotEmpty()) localStories else globalStories
    }
    var activeStoryAuthor by remember { mutableStateOf<String?>(null) }
    var showStoryComposer by remember { mutableStateOf(false) }

    suspend fun loadStories() {
        try {
            // Feed tray: try followed users first (all = false), fallback to all if empty
            var list = AppGraph.api.getStoriesFeed(all = false).orEmpty()
            if (list.isEmpty()) {
                list = AppGraph.api.getStoriesFeed(all = true).orEmpty()
            }
            if (list.isNotEmpty()) {
                localStories = list
                StoriesStore.setStories(list)
            }
            // Background: also update global store with all stories so chat rings are ready
            kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.IO).launch {
                runCatching { StoriesStore.refreshAll(AppGraph.api) }
            }
        } catch (_: Exception) {}
    }

    LaunchedEffect(publishSuccessBanner) {
        if (publishSuccessBanner != null) {
            kotlinx.coroutines.delay(2800)
            publishSuccessBanner = null
        }
    }

    // Viewer profile: anonymous → null (composer becomes the sign-in pill).
    LaunchedEffect(Unit) {
        try {
            me = AppGraph.api.ownProfile()
            savedIds = AppGraph.api.savedIds().toSet()
        } catch (err: Exception) {
            me = null
            savedIds = emptySet()
        }
        loadStories()
    }

    suspend fun reload() {
        val freshPage = AppGraph.api.feedPage(sort, "", 20)
        posts = freshPage.posts
        cursor = freshPage.nextCursor
        error = null
        cloud.artemify.mobile.data.FeedCache.put(sort, posts, cursor)
        loadStories()
    }

    LaunchedEffect(sort) {
        // Telegram-style instant resume: paint the cached page on frame 1
        // (no skeleton flash), then silently refresh from the network.
        val cached = cloud.artemify.mobile.data.FeedCache.get(sort)
        if (cached != null) {
            posts = cached
            cursor = cloud.artemify.mobile.data.FeedCache.getCursor(sort)
            error = null
            loading = false
            try {
                reload()
                GestureTrace.log("feed warm reload posts=" + posts.size + " cursor=" + cursor.take(24))
            } catch (err: Exception) {
                // Offline / failure: keep showing the cached page as-is.
                GestureTrace.log("feed warm reload FAIL (cached kept) " + (err.message ?: "?"))
            } finally {
                loading = false
            }
            return@LaunchedEffect
        }
        loading = true
        posts = emptyList()
        cursor = ""
        error = null
        try {
            reload()
            GestureTrace.log("feed reload posts=" + posts.size + " cursor=" + cursor.take(24))
        } catch (err: Exception) {
            GestureTrace.log("feed reload FAIL " + (err.message ?: "?"))
            error = if (err is java.net.SocketTimeoutException || err is java.net.UnknownHostException || err is java.io.IOException) {
                "Unable to connect to the network. Please check your internet connection."
            } else {
                err.message ?: "Failed to load feed"
            }
        } finally {
            loading = false
        }
    }

    val refreshState = rememberPullToRefreshState()
    val scope = rememberCoroutineScope()

    val listState = rememberLazyListState()
    val nearEnd by remember {
        derivedStateOf {
            val info = listState.layoutInfo
            val total = info.totalItemsCount
            if (total == 0) false else {
                val last = info.visibleItemsInfo.lastOrNull()?.index ?: 0
                last >= total - 2
            }
        }
    }

    val activePostId by remember {
        derivedStateOf {
            val layoutInfo = listState.layoutInfo
            val viewportStart = layoutInfo.viewportStartOffset
            val viewportEnd = layoutInfo.viewportEndOffset
            val viewportHeight = viewportEnd - viewportStart
            if (viewportHeight <= 0) return@derivedStateOf null
            val viewportCenter = viewportStart + viewportHeight / 2
            val centerItem = layoutInfo.visibleItemsInfo
                .filter { (it.key as? String)?.isNotEmpty() == true && it.key != "feed_pagination_loader" }
                .minByOrNull { item ->
                    val itemCenter = item.offset + item.size / 2
                    kotlin.math.abs(itemCenter - viewportCenter)
                }
            centerItem?.let { item ->
                if (viewportCenter in item.offset..(item.offset + item.size)) {
                    item.key as? String
                } else {
                    null
                }
            }
        }
    }

    LaunchedEffect(nearEnd, cursor, loading) {
        // Signal-only trigger: the fetch runs in the ambient scope so a
        // fast nearEnd flip cannot cancel the in-flight page (the effect
        // scope left mid-flight and dropped pages before).
        if (loading || loadingMore || cursor.isEmpty() || !nearEnd) return@LaunchedEffect
        loadingMore = true
        scope.launch(Dispatchers.IO) {
            try {
                val page = AppGraph.api.feedPage(sort, cursor, 20)
                GestureTrace.log("feed page posts=" + page.posts.size + " cursor=" + page.nextCursor.take(24))
                withContext(Dispatchers.Main) {
                    val combined = (posts + page.posts).distinctBy { it.id }
                    posts = combined
                    cursor = page.nextCursor
                    cloud.artemify.mobile.data.FeedCache.put(sort, combined, page.nextCursor)
                }
            } catch (err: Exception) {
                GestureTrace.log("feed page FAIL " + (err.message ?: err::class.simpleName ?: "?"))
                withContext(Dispatchers.Main) {
                    Toast.makeText(context, "Next page failed — scroll to retry", Toast.LENGTH_SHORT).show()
                }
            } finally {
                withContext(Dispatchers.Main) {
                    loadingMore = false
                }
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
        cloud.artemify.mobile.data.FeedCache.updateVote(
            postId, !wasVoted, if (wasVoted) -1 else 1,
        )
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
                cloud.artemify.mobile.data.FeedCache.updateVote(
                    postId, wasVoted, if (wasVoted) 1 else -1,
                )
                if (err is AuthException) {
                    Toast.makeText(context, "Sign in to vote", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    fun applySave(postId: String) {
        val wasSaved = postId in savedIds
        savedIds = if (wasSaved) savedIds - postId else savedIds + postId
        CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate).launch {
            try {
                AppGraph.api.toggleSave(postId)
            } catch (err: Exception) {
                savedIds = if (wasSaved) savedIds + postId else savedIds - postId
                if (err is AuthException) {
                    Toast.makeText(context, "Sign in to save posts", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    Box(Modifier.fillMaxSize()) {
        PullToRefreshBox(
            isRefreshing = refreshing,
            onRefresh = {
                scope.launch {
                    refreshing = true
                    try {
                        reload()
                    } catch (err: Exception) {
                        // Keep the current page on refresh failure.
                    } finally {
                        refreshing = false
                    }
                }
            },
            state = refreshState,
            modifier = Modifier.fillMaxSize(),
        ) {
            val effectiveActivePostId = if (isActive) activePostId else null
            CompositionLocalProvider(LocalActivePostId provides effectiveActivePostId) {
                LazyColumn(
                    state = listState,
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(bottom = contentPadding.calculateBottomPadding()),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    // Unified Header: Stories Tray + Composer dock + Tab bar (Hot/New)
                    item {
                        FeedScreenHeader(
                            contentPadding = contentPadding,
                            stories = displayStories,
                            me = me,
                            composerOpen = composerOpen,
                            draft = draft,
                            sort = sort,
                            onSortChange = onSortChange,
                            onAddStory = { showStoryComposer = true },
                            onOpenStory = { author -> activeStoryAuthor = author },
                            onExpandComposer = { composerOpen = true },
                            onCollapseComposer = { composerOpen = false },
                            onDraftChange = { draft = it },
                            onSignIn = onSignIn,
                            onPosted = { created ->
                                posts = listOf(created) + posts
                                publishSuccessBanner = "Post published successfully!"
                            },
                        )
                    }
                    if (loading) {
                        items(4) { idx -> SkeletonCard(idx) }
                    } else {
                        if (posts.isEmpty()) {
                            item {
                                Box(
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 16.dp),
                                ) {
                                    Text(
                                        error ?: "No posts yet. Be the first to start a debate.",
                                        style = ArtaTypography.bodyMedium,
                                        color = Color(0xFF71717A),
                                        textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(if (arta.isDark) Color(0x05FFFFFF) else Color(0xFFFAFAFA))
                                            .border(
                                                1.dp,
                                                if (arta.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7),
                                                RoundedCornerShape(12.dp),
                                            )
                                            .padding(horizontal = 16.dp, vertical = 32.dp),
                                    )
                                }
                            }
                        }
                        // contentType lets LazyColumn recycle post item
                        // compositions instead of building fresh ones.
                        items(posts, key = { it.id }, contentType = { "post" }) { post ->
                            if (post.id !in deletingPostIds) {
                                PostCard(
                                    post = post,
                                    saved = post.id in savedIds,
                                    onVote = { postId -> applyVote(postId) },
                                    onSave = { postId -> applySave(postId) },
                                    onAuthorClick = { onOpenProfile(post.authorUsername) },
                                    onDelete = {
                                        deletingPostIds.add(post.id)
                                        CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate).launch {
                                            posts = posts.filter { it.id != post.id }
                                            cloud.artemify.mobile.data.FeedCache.remove(post.id)
                                            deletingPostIds.remove(post.id)
                                            try {
                                                AppGraph.api.deletePost(post.id)
                                            } catch (err: Exception) {
                                                posts = (listOf(post) + posts).sortedByDescending { it.createdAt }
                                                Toast.makeText(context, "Delete failed — try again", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    },
                                    onOpenProfile = onOpenProfile,
                                    ownUsername = me?.username.orEmpty(),
                                )
                            }
                        }
                        if (cursor.isNotEmpty() || loadingMore) {
                            item(key = "feed_pagination_loader") {
                                Box(
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(vertical = 16.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    if (loadingMore) {
                                        CircularProgressIndicator(
                                            strokeWidth = 2.dp,
                                            modifier = Modifier.size(20.dp),
                                            color = arta.textHandle,
                                        )
                                    } else {
                                        Spacer(Modifier.height(20.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Floating Action Button for Compose: only appears when top composer is scrolled away
        val showFab by remember {
            derivedStateOf {
                listState.firstVisibleItemIndex > 0 || listState.firstVisibleItemScrollOffset > 240
            }
        }
        AnimatedVisibility(
            visible = showFab,
            enter = scaleIn(spring(stiffness = 450f, dampingRatio = 0.75f)) + fadeIn(tween(180)),
            exit = scaleOut(spring(stiffness = 500f, dampingRatio = 0.85f)) + fadeOut(tween(140)),
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(end = 16.dp, bottom = contentPadding.calculateBottomPadding() + 16.dp),
        ) {
            FeedComposeFab(
                onClick = {
                    if (me == null) {
                        onSignIn()
                    } else {
                        fabComposerOpen = true
                    }
                }
            )
        }

        // Enterprise floating success banner
        FeedSuccessBanner(
            banner = publishSuccessBanner,
            contentPadding = contentPadding,
            modifier = Modifier.align(Alignment.TopCenter),
        )
    }

    if (fabComposerOpen) {
        me?.let { profile ->
            FeedComposeSheet(
                me = profile,
                onDismiss = { fabComposerOpen = false },
                onPosted = { created ->
                    posts = listOf(created) + posts
                    publishSuccessBanner = "Post published successfully!"
                    scope.launch { listState.animateScrollToItem(0) }
                },
            )
        }
    }

    // Story Viewer Dialog
    activeStoryAuthor?.let { author ->
        StoryViewerDialog(
            stories = displayStories,
            initialAuthor = author,
            myUsername = me?.username,
            onDismiss = { activeStoryAuthor = null },
            onDeleteStory = { deletedId ->
                localStories = localStories.filter { it.id != deletedId }
                StoriesStore.storiesState.value = StoriesStore.storiesState.value.filter { it.id != deletedId }
            },
            onAddStory = {
                activeStoryAuthor = null
                showStoryComposer = true
            },
        )
    }

    // Story Composer Sheet
    if (showStoryComposer) {
        StoryComposerSheet(
            onStoryPosted = {
                showStoryComposer = false
                scope.launch { reload() }
            },
            onDismiss = { showStoryComposer = false },
        )
    }
}


