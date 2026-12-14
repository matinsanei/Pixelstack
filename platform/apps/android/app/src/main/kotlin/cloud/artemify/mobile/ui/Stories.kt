package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SpaceStory

/**
 * Soft, elegant story gradient ring with subtle, low-delta harmonic hues.
 */
val StoryRingGradient = Brush.sweepGradient(
    listOf(
        Color(0xFFFF8552),
        Color(0xFFFF6575),
        Color(0xFFFF7A8A),
        Color(0xFFFF6575),
        Color(0xFFFF8552),
    ),
)

data class StoryAuthorGroup(
    val authorUsername: String,
    val authorDisplayName: String,
    val authorAvatarUrl: String?,
    val authorVerified: Boolean = false,
    val stories: List<SpaceStory>,
)

/**
 * In-memory global store for real-time stories & viewed states across the entire app.
 */
object StoriesStore {
    val storiesState = androidx.compose.runtime.mutableStateOf<List<SpaceStory>>(emptyList())
    val viewedStoryIds = androidx.compose.runtime.mutableStateListOf<String>()

    private val isoTimestampRegex = Regex(
        """^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(?:([Zz])|([+-])(\d{2}):?(\d{2})?)?$""",
    )

    private fun parseIsoTimestampMs(raw: String): Long? {
        val match = isoTimestampRegex.matchEntire(raw) ?: return null
        return runCatching {
            val year = match.groupValues[1].toInt()
            val month = match.groupValues[2].toInt()
            val day = match.groupValues[3].toInt()
            val hour = match.groupValues[4].toInt()
            val minute = match.groupValues[5].toInt()
            val second = match.groupValues[6].toInt()
            val fracRaw = match.groupValues[7]
            val millis = if (fracRaw.isEmpty()) {
                0
            } else {
                fracRaw.padEnd(3, '0').take(3).toInt()
            }
            val offsetMs = if (match.groupValues[8].isNotEmpty() || match.groupValues[9].isEmpty()) {
                0L
            } else {
                val sign = if (match.groupValues[9] == "-") -1L else 1L
                val tzHours = match.groupValues[10].toInt()
                val tzMinutes = match.groupValues[11].ifEmpty { "0" }.toInt()
                sign * (tzHours * 3_600_000L + tzMinutes * 60_000L)
            }
            val cal = java.util.Calendar.getInstance(
                java.util.TimeZone.getTimeZone("UTC"),
                java.util.Locale.US,
            )
            cal.isLenient = false
            cal.clear()
            cal.set(year, month - 1, day, hour, minute, second)
            cal.set(java.util.Calendar.MILLISECOND, millis)
            cal.timeInMillis - offsetMs
        }.getOrNull()
    }

    private fun isExpired(story: SpaceStory, nowMs: Long = System.currentTimeMillis()): Boolean {
        val raw = story.expiresAt.trim()
        if (raw.isEmpty()) return false
        val expiresMs = parseIsoTimestampMs(raw) ?: return false
        return expiresMs <= nowMs
    }

    fun setStories(list: List<SpaceStory>) {
        val nowMs = System.currentTimeMillis()
        val existing = storiesState.value.associateBy { it.id }.toMutableMap()
        list.forEach { existing[it.id] = it }
        storiesState.value = existing.values.filterNot { isExpired(it, nowMs) }
    }

    suspend fun refreshAll(api: cloud.artemify.mobile.data.SocialApi) {
        runCatching {
            val list = api.getStoriesFeed(all = true).orEmpty()
            if (list.isNotEmpty()) {
                setStories(list)
            }
        }
    }

    suspend fun refresh(api: cloud.artemify.mobile.data.SocialApi) {
        refreshAll(api)
    }

    fun markViewed(id: String) {
        if (!viewedStoryIds.contains(id)) {
            viewedStoryIds.add(id)
        }
        // Reactively update storiesState so all screens (feed & chat list) observe the seen change immediately
        storiesState.value = storiesState.value.map {
            if (it.id == id) it.copy(seen = true) else it
        }
    }

    fun isFullyViewed(username: String): Boolean {
        if (username.isBlank()) return false
        val clean = username.removePrefix("@").lowercase()
        val nowMs = System.currentTimeMillis()
        val userStories = storiesState.value.filter {
            !isExpired(it, nowMs) && it.authorUsername.removePrefix("@").equals(clean, ignoreCase = true)
        }
        if (userStories.isEmpty()) return false
        return userStories.all { it.seen || viewedStoryIds.contains(it.id) }
    }

    fun hasActiveStories(username: String): Boolean {
        if (username.isBlank()) return false
        val clean = username.removePrefix("@").lowercase()
        val nowMs = System.currentTimeMillis()
        return storiesState.value.any {
            !isExpired(it, nowMs) && it.authorUsername.removePrefix("@").equals(clean, ignoreCase = true)
        }
    }

    fun hasUnseenStories(username: String): Boolean {
        if (username.isBlank()) return false
        val clean = username.removePrefix("@").lowercase()
        val nowMs = System.currentTimeMillis()
        val userStories = storiesState.value.filter {
            !isExpired(it, nowMs) && it.authorUsername.removePrefix("@").equals(clean, ignoreCase = true)
        }
        if (userStories.isEmpty()) return false
        return userStories.any { !isExpired(it, nowMs) && !it.seen && !viewedStoryIds.contains(it.id) }
    }

    fun getStoriesFor(username: String): List<SpaceStory> {
        val clean = username.removePrefix("@").lowercase()
        val nowMs = System.currentTimeMillis()
        return storiesState.value.filter {
            !isExpired(it, nowMs) && it.authorUsername.removePrefix("@").equals(clean, ignoreCase = true)
        }
    }
}

/**
 * Horizontal Stories Tray displayed at the top of the feed.
 */
@Composable
fun StoriesTray(
    stories: List<SpaceStory>,
    myUsername: String?,
    myAvatarUrl: String?,
    onAddStory: () -> Unit,
    onOpenStory: (authorUsername: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current
    val cleanMyUname = myUsername.orEmpty().removePrefix("@").lowercase()

    // Deduplicate stories and aggregate by author username
    val groupedByAuthor = remember(stories) {
        val map = linkedMapOf<String, MutableList<SpaceStory>>()
        for (story in stories) {
            val key = story.authorUsername.removePrefix("@").lowercase()
            map.getOrPut(key) { mutableListOf() }.add(story)
        }
        map.map { (key, userStories) ->
            val first = userStories.first()
            StoryAuthorGroup(
                authorUsername = first.authorUsername,
                authorDisplayName = first.authorDisplayName.orEmpty().ifBlank { "@${first.authorUsername}" },
                authorAvatarUrl = first.authorAvatarUrl,
                authorVerified = first.authorVerified,
                stories = userStories,
            )
        }.sortedWith(
            compareBy<StoryAuthorGroup> { group ->
                // My story always first
                if (group.authorUsername.removePrefix("@").equals(cleanMyUname, ignoreCase = true)) 0 else 1
            }.thenBy { group ->
                // Unseen stories come before fully viewed ones
                val allSeen = group.stories.all { it.seen || StoriesStore.viewedStoryIds.contains(it.id) }
                if (allSeen) 1 else 0
            },
        )
    }

    val myGroup = groupedByAuthor.firstOrNull { it.authorUsername.removePrefix("@").equals(cleanMyUname, ignoreCase = true) }
    val otherGroups = groupedByAuthor.filterNot { it.authorUsername.removePrefix("@").equals(cleanMyUname, ignoreCase = true) }

    LazyRow(
        modifier = modifier,
        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // "My Story" slot: Add or View
        item(key = "my_story_slot") {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .width(68.dp)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) {
                        if (myGroup != null && myGroup.stories.isNotEmpty()) {
                            onOpenStory(myGroup.authorUsername)
                        } else {
                            onAddStory()
                        }
                    },
            ) {
                Box(contentAlignment = Alignment.Center) {
                    val hasStories = myGroup != null && myGroup.stories.isNotEmpty()
                    val allSeen = hasStories && myGroup!!.stories.all { it.seen || StoriesStore.viewedStoryIds.contains(it.id) }

                    // Avatar with ring if active stories exist
                    Box(
                        modifier = Modifier
                            .size(62.dp)
                            .then(
                                if (hasStories) {
                                    Modifier
                                        .clip(CircleShape)
                                        .border(
                                            width = 2.dp,
                                            brush = if (allSeen) Brush.linearGradient(listOf(arta.textHandle.copy(alpha = 0.4f), arta.textHandle.copy(alpha = 0.4f))) else StoryRingGradient,
                                            shape = CircleShape,
                                        )
                                } else Modifier,
                            )
                            .padding(if (hasStories) 3.dp else 0.dp)
                            .clip(CircleShape)
                            .background(arta.background),
                        contentAlignment = Alignment.Center,
                    ) {
                        SocialAvatar(
                            url = myAvatarUrl.orEmpty(),
                            username = myUsername.orEmpty().ifBlank { "me" },
                            displayName = "You",
                            sizeDp = 56,
                        )
                    }

                    // Add button badge (+ badge)
                    Box(
                        modifier = Modifier
                            .size(20.dp)
                            .align(Alignment.BottomEnd)
                            .clip(CircleShape)
                            .background(arta.accent)
                            .border(2.dp, arta.background, CircleShape)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) { onAddStory() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.plus,
                            contentDescription = "Add Story",
                            tint = Color.White,
                            modifier = Modifier.size(12.dp),
                        )
                    }
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "Your Story",
                    style = ArtaTypography.labelSmall.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                    color = arta.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center,
                )
            }
        }

        // Friends & Followings Stories
        items(otherGroups, key = { it.authorUsername }) { group ->
            val allSeen = group.stories.all { it.seen || StoriesStore.viewedStoryIds.contains(it.id) }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .width(68.dp)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) {
                        onOpenStory(group.authorUsername)
                    },
            ) {
                Box(
                    modifier = Modifier
                        .size(62.dp)
                        .clip(CircleShape)
                        .border(
                            width = 2.dp,
                            brush = if (allSeen) {
                                Brush.linearGradient(listOf(arta.textHandle.copy(alpha = 0.35f), arta.textHandle.copy(alpha = 0.35f)))
                            } else {
                                StoryRingGradient
                            },
                            shape = CircleShape,
                        )
                        .padding(3.dp)
                        .clip(CircleShape)
                        .background(arta.background),
                    contentAlignment = Alignment.Center,
                ) {
                    SocialAvatar(
                        url = group.authorAvatarUrl.orEmpty(),
                        username = group.authorUsername,
                        displayName = group.authorDisplayName,
                        sizeDp = 54,
                    )
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    text = group.authorDisplayName.removePrefix("@"),
                    style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                    color = arta.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center,
                )
            }
        }
    }
}
