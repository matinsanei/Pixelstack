package cloud.artemify.mobile.ui

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialConversation
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.parseIso

/**
 * Direct messages view pane in MessagesScreen.
 * Includes header with search toggle, create action, active friend cards,
 * and the pull-to-refresh conversation list with Saved Messages pinned.
 */
@Composable
@OptIn(ExperimentalMaterial3Api::class)
internal fun MessagesDirectList(
    conversations: List<SocialConversation>?,
    onConversationsChange: (List<SocialConversation>) -> Unit,
    searchQuery: String,
    onSearchQueryChange: (String) -> Unit,
    isSearching: Boolean,
    onToggleSearching: () -> Unit,
    onCreateActionClick: () -> Unit,
    onOpenChat: (roomId: String, meta: ChatRowView) -> Unit,
    openStoryViewer: (String) -> Unit,
    refreshing: Boolean,
    onRefresh: () -> Unit,
    refreshState: PullToRefreshState,
    pinnedKeys: Set<String>,
    mutedUsernames: Set<String>,
    myProfile: SocialProfile?,
    meName: String?,
    chatListState: LazyListState,
    onActionTargetChat: (ChatRowView) -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(top = 8.dp),
    ) {
        // Header Row: "Messages" + Action buttons
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp),
        ) {
            Text(
                text = "Messages",
                style = ArtaTypography.titleLarge.copy(
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                ),
                color = theme.ink,
                modifier = Modifier.weight(1f),
            )

            IconButton(
                onClick = onToggleSearching,
                modifier = Modifier.size(36.dp),
            ) {
                Icon(
                    imageVector = ArtaIcons.search,
                    contentDescription = "Search",
                    tint = theme.inkSoft,
                    modifier = Modifier.size(20.dp),
                )
            }

            Spacer(Modifier.width(4.dp))

            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(arta.accent)
                    .clickable { onCreateActionClick() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.plus,
                    contentDescription = "Create New",
                    tint = Color.White,
                    modifier = Modifier.size(18.dp),
                )
            }
        }

        // Search field (if searching)
        if (isSearching) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchQueryChange,
                placeholder = { Text("Find or start a conversation...", color = theme.inkSoft, fontSize = 13.sp) },
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = arta.accent,
                    unfocusedBorderColor = if (theme.dark) Color(0xFF383A40) else Color(0xFFE0E0E0),
                    focusedTextColor = theme.ink,
                    unfocusedTextColor = theme.ink,
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 4.dp),
            )
        }

        // Horizontal Active Friends / Story Cards Row
        val topDmCards = remember(conversations) { conversations.orEmpty().take(10) }
        if (topDmCards.isNotEmpty() && !isSearching) {
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                items(topDmCards, key = { it.partnerUsername }) { dm ->
                    val rowView = ChatRow.Dm(dm).view()
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = if (theme.dark) Color(0xFF2B2D31) else Color(0xFFF2F3F5),
                        border = BorderStroke(1.dp, if (theme.dark) Color(0xFF383A40) else Color(0xFFE2E4E8)),
                        modifier = Modifier
                            .width(112.dp)
                            .height(96.dp)
                            .clickable { onOpenChat(rowView.roomId, rowView) },
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                            modifier = Modifier.padding(8.dp),
                        ) {
                            RowAvatar(
                                rowView = rowView,
                                theme = theme,
                                onOpenStory = { openStoryViewer(it) },
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = dm.partnerDisplayName.ifBlank { "@" + dm.partnerUsername },
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = theme.ink,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = dm.lastMessage.ifBlank { "@" + dm.partnerUsername },
                                style = ArtaTypography.labelSmall.copy(fontSize = 10.sp),
                                color = theme.inkSoft,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }

        // DM Conversation List
        PullToRefreshBox(
            isRefreshing = refreshing,
            onRefresh = onRefresh,
            state = refreshState,
            modifier = Modifier.weight(1f),
        ) {
            val dmsList = remember(conversations, searchQuery, pinnedKeys) {
                val list = conversations.orEmpty().map { ChatRow.Dm(it).view() }
                val filteredList = if (searchQuery.isNotBlank()) {
                    list.filter {
                        it.name.contains(searchQuery, ignoreCase = true) ||
                        it.roomId.contains(searchQuery, ignoreCase = true)
                    }
                } else list
                filteredList.sortedWith(
                    compareByDescending<ChatRowView> { pinnedKeys.contains(it.key) }
                        .thenByDescending { parseIso(it.lastAt) ?: 0L }
                )
            }

            LazyColumn(
                state = chatListState,
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(top = 4.dp, bottom = 16.dp),
            ) {
                if (searchQuery.isBlank() || "saved messages".contains(searchQuery, ignoreCase = true)) {
                    item(key = "core:saved-messages") {
                        val selfUser = myProfile?.username ?: meName ?: "me"
                        val savedRowView = remember(selfUser) {
                            ChatRowView(
                                key = "core:saved-messages",
                                roomId = "core:saved-messages",
                                name = "Saved Messages",
                                avatarUrl = myProfile?.avatarUrl.orEmpty(),
                                verified = false,
                                isRoom = false,
                                lastBody = "Personal notes & bookmarks",
                                lastAt = "",
                                lastMine = false,
                                lastReadAt = null,
                                unreadCount = 0,
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (theme.dark) Color(0xFF232428) else Color(0xFFF7F8FA),
                            border = BorderStroke(1.dp, if (theme.dark) Color(0xFF2E3036) else Color(0xFFE5E7EB)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 3.dp)
                                .clickable { onOpenChat(savedRowView.roomId, savedRowView) },
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(CircleShape)
                                        .background(arta.accent),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = Lucide.bookmark,
                                        contentDescription = "Saved Messages",
                                        tint = Color.White,
                                        modifier = Modifier.size(19.dp),
                                    )
                                }
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(
                                        text = "Saved Messages",
                                        style = ArtaTypography.bodyMedium.copy(
                                            fontSize = 15.sp,
                                            fontWeight = FontWeight.SemiBold,
                                        ),
                                        color = theme.ink,
                                    )
                                    Text(
                                        text = "Personal notes & bookmarks",
                                        style = ArtaTypography.labelSmall,
                                        color = theme.inkSoft,
                                        fontSize = 12.sp,
                                    )
                                }
                            }
                        }
                    }
                }

                if (dmsList.isEmpty()) {
                    item {
                        Text(
                            "No direct messages yet.",
                            style = ArtaTypography.labelLarge,
                            color = theme.inkSoft,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 24.dp),
                        )
                    }
                } else {
                    items(dmsList, key = { it.key }) { rowView ->
                        ConversationRowView(
                            rowView = rowView,
                            theme = theme,
                            artaAccent = arta.accent,
                            muted = mutedUsernames.contains(rowView.key),
                            draft = ChatDrafts.get(context, rowView.key),
                            isPinned = pinnedKeys.contains(rowView.key),
                            onClick = {
                                onOpenChat(rowView.roomId, rowView)
                                onConversationsChange(
                                    conversations.orEmpty().map { c ->
                                        if (c.partnerUsername == rowView.key) c.copy(unreadCount = 0) else c
                                    }
                                )
                            },
                            onLongClick = { onActionTargetChat(rowView) },
                        )
                    }
                }
            }
        }
    }
}
