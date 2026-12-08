package cloud.artemify.mobile.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.PagerState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import cloud.artemify.mobile.data.FeedSort
import cloud.artemify.mobile.data.StorefrontRepository

@Composable
internal fun AppShellTabsPager(
    mainTabs: List<Tab>,
    pagerState: PagerState,
    tab: Tab,
    sort: FeedSort,
    onSortChange: (FeedSort) -> Unit,
    contentPadding: PaddingValues,
    onNavTo: (Tab, String?) -> Unit,
    onSignIn: () -> Unit,
    onSignOut: () -> Unit,
    pendingDirectChat: String?,
    onOpenDm: (String, ChatRowView) -> Unit,
    pendingProfile: String?,
    onOpenSettings: () -> Unit,
    onPopNav: () -> Unit,
    searchQuery: String,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    val isStoreOpen = StorefrontRepository.isStoreActive
    Box(modifier = modifier.fillMaxSize()) {
        HorizontalPager(
            state = pagerState,
            beyondViewportPageCount = 1,
            key = { mainTabs[it] },
            userScrollEnabled = !isStoreOpen,
            modifier = Modifier.fillMaxSize(),
        ) { page ->
            when (mainTabs[page]) {
                Tab.FEED -> {
                    val reelActive = LocalReelActive.current.value
                    val isFeedActive = (tab == Tab.FEED && pagerState.currentPage == page && !reelActive)
                    FeedScreen(
                        sort = sort,
                        onSortChange = onSortChange,
                        contentPadding = contentPadding,
                        onOpenProfile = { onNavTo(Tab.PROFILE, it) },
                        onSignIn = onSignIn,
                        isActive = isFeedActive,
                    )
                }
                Tab.EXPLORE -> ExploreScreen(
                    contentPadding = contentPadding,
                    onOpenProfile = { onNavTo(Tab.PROFILE, it) },
                    onOpenChat = { onNavTo(Tab.MESSAGES, it) },
                )
                Tab.MESSAGES -> MessagesScreen(
                    contentPadding = contentPadding,
                    onSignIn = onSignIn,
                    // Chat hand-off arrives ONLY via pendingDirectChat
                    // (set by a navigation targeting messages).
                    directChat = pendingDirectChat,
                    onOpenChat = onOpenDm,
                )
                else -> ProfileScreen(
                    viewUsername = pendingProfile,
                    contentPadding = contentPadding,
                    onSignIn = onSignIn,
                    onSignOut = onSignOut,
                    onMessage = { onNavTo(Tab.MESSAGES, pendingProfile) },
                    onOpenChat = { target -> onNavTo(Tab.MESSAGES, target) },
                    onOpenProfile = { username -> onNavTo(Tab.PROFILE, username) },
                    onOpenSettings = onOpenSettings,
                    onBack = onPopNav,
                )
            }
        }

        // Smooth search overlay transition — avoids destroying pager / dropping frames
        AnimatedVisibility(
            visible = tab == Tab.SEARCH,
            enter = fadeIn(tween(180)),
            exit = fadeOut(tween(140)),
            modifier = Modifier.fillMaxSize(),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(arta.background),
            ) {
                SearchScreen(
                    query = searchQuery,
                    contentPadding = contentPadding,
                    onOpenProfile = { onNavTo(Tab.PROFILE, it) },
                )
            }
        }
    }
}
