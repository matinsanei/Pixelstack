package cloud.artemify.mobile.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialPost
import kotlinx.coroutines.launch

/**
 * ExploreScreen — visual Instagram-style 3x3 explore grid with shoppable
 * neon cloud interludes, plus People, Groups, and Channels discovery tabs.
 */
@Composable
fun ExploreScreen(
    contentPadding: PaddingValues,
    onOpenProfile: (String) -> Unit,
    onOpenChat: (String) -> Unit = {},
) {
    val arta = LocalArta.current
    val context = LocalContext.current
    var tab by rememberSaveable { mutableStateOf("Discover") }
    // Create-group/channel scrim (fixed dialog, Native parity) + list refresh.
    var createKind by remember { mutableStateOf<String?>(null) } // "groups" | "channels"
    var refreshKey by remember { mutableStateOf(0) }
    var selectedPostIndex by rememberSaveable { mutableStateOf<Int?>(null) }
    var explorePosts by remember { mutableStateOf<List<SocialPost>>(emptyList()) }

    fun refresh() = refreshKey.inc().let { refreshKey = it }

    val reelActiveState = cloud.artemify.mobile.ui.LocalReelActive.current
    androidx.compose.runtime.LaunchedEffect(selectedPostIndex) {
        reelActiveState.value = (selectedPostIndex != null)
    }

    if (selectedPostIndex != null && explorePosts.isNotEmpty()) {
        cloud.artemify.mobile.ui.screens.ExploreReelsViewer(
            posts = explorePosts,
            initialIndex = selectedPostIndex!!.coerceIn(0, explorePosts.lastIndex),
            onBack = {
                selectedPostIndex = null
                reelActiveState.value = false
            },
            onOpenProfile = onOpenProfile,
        )
    } else {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(
                top = contentPadding.calculateTopPadding(),
                bottom = contentPadding.calculateBottomPadding() + 40.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item {
                TabPill(
                    tabs = listOf("Discover", "People", "Groups", "Channels"),
                    active = tab,
                    onSelect = { tab = it },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp),
                )
            }
            if (tab == "Groups" || tab == "Channels") {
                item {
                    Text(
                        text = "+ Create " + tab.dropLast(1).lowercase(),
                        style = ArtaTypography.labelLarge,
                        color = arta.accent,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(arta.accent.copy(alpha = 0.10f))
                            .clickable { createKind = if (tab == "Groups") "groups" else "channels" }
                            .padding(vertical = 10.dp),
                    )
                }
            }
            item {
                when (tab) {
                    "Discover" -> ExploreDiscoverTab(
                        onOpenProfile = onOpenProfile,
                        onPostsLoaded = { explorePosts = it },
                        onOpenPostIndex = { idx -> selectedPostIndex = idx },
                        onProductClick = { product ->
                            android.widget.Toast.makeText(
                                context,
                                "Selected ${product.title} (${product.priceFormatted})",
                                android.widget.Toast.LENGTH_SHORT,
                            ).show()
                        },
                    )
                    "People" -> PeopleTab(onOpenProfile)
                    "Groups" -> GroupsTab(onOpenChat, refreshKey)
                    else -> ChannelsTab(onOpenChat, refreshKey)
                }
            }
        }
    }

    createKind?.let { kind ->
        CreateSpaceDialog(
            kind = kind,
            onDismiss = { createKind = null },
            onCreated = { ref ->
                createKind = null
                refresh()
                android.widget.Toast.makeText(context, "Created", android.widget.Toast.LENGTH_SHORT).show()
                onOpenChat(ref)
            },
        )
    }
}
