package cloud.artemify.mobile.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.FeedSort
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.SpaceStory

/**
 * FeedScreenHeader — Ephemeral Stories tray + Composer dock + Tab bar (Hot/New) + Push notification bell.
 */
@Composable
internal fun FeedScreenHeader(
    contentPadding: PaddingValues,
    stories: List<SpaceStory>,
    me: SocialProfile?,
    composerOpen: Boolean,
    draft: String,
    sort: FeedSort,
    onSortChange: (FeedSort) -> Unit,
    onAddStory: () -> Unit,
    onOpenStory: (String) -> Unit,
    onExpandComposer: () -> Unit,
    onCollapseComposer: () -> Unit,
    onDraftChange: (String) -> Unit,
    onSignIn: () -> Unit,
    onPosted: (SocialPost) -> Unit,
) {
    val arta = LocalArta.current

    Column(
        Modifier
            .fillMaxWidth()
            .padding(top = contentPadding.calculateTopPadding()),
    ) {
        // Ephemeral Stories Tray
        StoriesTray(
            stories = stories,
            myUsername = me?.username,
            myAvatarUrl = me?.avatarUrl,
            onAddStory = onAddStory,
            onOpenStory = onOpenStory,
        )
        Spacer(Modifier.height(8.dp))
        Box(Modifier.padding(horizontal = 12.dp)) {
            ComposerRow(
                me = me,
                expanded = composerOpen,
                draft = draft,
                onExpand = onExpandComposer,
                onCollapse = onCollapseComposer,
                onDraftChange = onDraftChange,
                onSignIn = onSignIn,
                onPosted = onPosted,
            )
        }
        Spacer(Modifier.height(8.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(Modifier.weight(1f)) {
                TabPill(
                    tabs = listOf("New", "Hot"),
                    active = if (sort == FeedSort.NEW) "New" else "Hot",
                    onSelect = { label ->
                        onSortChange(if (label == "New") FeedSort.NEW else FeedSort.HOT)
                    },
                    modifier = Modifier.fillMaxWidth(),
                    leadingIcon = { tab, active ->
                        if (tab == "Hot") {
                            Icon(
                                imageVector = if (active) ArtaIcons.flameFill else ArtaIcons.flame,
                                contentDescription = null,
                                tint = if (active) Color.White else arta.textHandle,
                                modifier = Modifier.size(15.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                        } else if (tab == "New") {
                            Icon(
                                imageVector = ArtaIcons.sparklesFill,
                                contentDescription = null,
                                tint = if (active) Color.White else arta.textHandle,
                                modifier = Modifier.size(14.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                        }
                    },
                )
            }
            PushBell()
        }
    }
}
