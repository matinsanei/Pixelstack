package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialChannel
import cloud.artemify.mobile.data.SocialGroup
import cloud.artemify.mobile.data.SocialProfile
import kotlinx.coroutines.delay

internal val dirShape = RoundedCornerShape(12.dp)

internal val webBorder: Color
    @Composable get() = if (LocalArta.current.isDark) Color(0xFF27272A) else Color(0xFFE4E4E7)

@Composable
internal fun PeopleTab(onOpenProfile: (String) -> Unit) {
    val arta = LocalArta.current
    var query by rememberSaveable { mutableStateOf("") }
    var results by remember(query) { mutableStateOf<List<SocialProfile>?>(null) }
    var searching by remember { mutableStateOf(false) }

    // Debounced search like the web PeopleTab (300ms).
    LaunchedEffect(query) {
        val trimmed = query.trim()
        if (trimmed.isEmpty()) {
            searching = false
            results = null
            return@LaunchedEffect
        }
        delay(300)
        searching = true
        try {
            results = AppGraph.api.searchProfiles(trimmed)
        } catch (err: Exception) {
            results = emptyList()
        } finally {
            searching = false
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Search field — rounded-full, search glyph left, web parity.
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp)
                .height(40.dp)
                .clip(RoundedCornerShape(50))
                .background(arta.surfaceMuted)
                .border(1.dp, webBorder, RoundedCornerShape(50)),
        ) {
            Spacer(Modifier.width(12.dp))
            Icon(ArtaIcons.search, null, tint = Color(0xFFA1A1AA), modifier = Modifier.size(16.dp))
            BasicTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary, fontSize = 14.sp),
                cursorBrush = SolidColor(arta.accent),
                decorationBox = { inner ->
                    if (query.isEmpty()) {
                        Text(
                            "Search people...",
                            style = ArtaTypography.bodyMedium.copy(fontSize = 14.sp),
                            color = Color(0xFFA1A1AA),
                        )
                    }
                    inner()
                },
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 10.dp),
            )
            Spacer(Modifier.width(12.dp))
        }

        when {
            query.trim().isEmpty() -> EmptyCard("Search by name or username to find people.")
            searching || results == null -> SkeletonColumn(2)
            results.orEmpty().isEmpty() ->
                EmptyCard("No people match \u201c" + query.trim() + "\u201d.")
            else -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                results.orEmpty().forEach { person ->
                    PersonRow(
                        avatarUrl = person.avatarUrl,
                        username = person.username,
                        name = person.displayName.ifBlank { person.username },
                        meta = "@" + person.username + " · " + person.followers.toString() + " followers",
                        onClick = { onOpenProfile(person.username) },
                    )
                }
            }
        }
    }
}

@Composable
internal fun GroupsTab(onOpenChat: (String) -> Unit, refreshKey: Int = 0) {
    var groups by remember { mutableStateOf<List<SocialGroup>?>(null) }

    LaunchedEffect(refreshKey) {
        try {
            groups = AppGraph.api.groups()
        } catch (err: Exception) {
            groups = emptyList()
        }
    }

    when {
        groups == null -> SkeletonColumn(3)
        groups.orEmpty().isEmpty() -> EmptyCard("No groups yet. Create the first one from a group page.")
        else -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            groups.orEmpty().forEach { group ->
                PersonRow(
                    avatarUrl = group.avatarUrl,
                    username = group.slug,
                    name = group.name,
                    meta = group.memberCount.toString() + " members",
                    onClick = { onOpenChat("g:" + group.slug) },
                )
            }
        }
    }
}

@Composable
internal fun ChannelsTab(onOpenChat: (String) -> Unit, refreshKey: Int = 0) {
    var channels by remember { mutableStateOf<List<SocialChannel>?>(null) }

    LaunchedEffect(refreshKey) {
        try {
            channels = AppGraph.api.channels()
        } catch (err: Exception) {
            channels = emptyList()
        }
    }

    when {
        channels == null -> SkeletonColumn(3)
        channels.orEmpty().isEmpty() -> EmptyCard("No channels yet. Create the first one from a channel page.")
        else -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            channels.orEmpty().forEach { channel ->
                PersonRow(
                    avatarUrl = channel.avatarUrl,
                    username = channel.slug,
                    name = channel.name,
                    meta = channel.subscriberCount.toString() + " subscribers",
                    onClick = { onOpenChat("c:" + channel.slug) },
                )
            }
        }
    }
}

/** Directory row — SocialAvatar 44 + name/meta + chevron, exact web layout. */
@Composable
internal fun PersonRow(
    avatarUrl: String,
    username: String,
    name: String,
    meta: String,
    onClick: () -> Unit,
) {
    val arta = LocalArta.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .clip(dirShape)
            .background(arta.surfaceMuted)
            .border(1.dp, webBorder, dirShape)
            .clickable(onClick = onClick)
            .padding(12.dp),
    ) {
        SocialAvatar(
            url = avatarUrl,
            username = username,
            displayName = name,
            sizeDp = 44,
        )
        Column(Modifier.weight(1f)) {
            Text(
                text = name,
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 14.sp),
                color = arta.textPrimary,
                maxLines = 1,
            )
            Text(
                text = meta,
                style = ArtaTypography.labelMedium,
                color = arta.textHandle,
                maxLines = 1,
            )
        }
        Icon(
            ArtaIcons.chevronRight,
            null,
            tint = Color(0xFFD4D4D8),
            modifier = Modifier.size(16.dp),
        )
    }
}

/** Dashed empty state — web "rounded-xl border-dashed p-6 zinc-400" panel. */
@Composable
internal fun EmptyCard(text: String) {
    val arta = LocalArta.current
    Text(
        text = text,
        style = ArtaTypography.bodyMedium,
        color = Color(0xFFA1A1AA),
        textAlign = TextAlign.Center,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .clip(dirShape)
            .background(if (arta.isDark) Color(0x05FFFFFF) else Color(0xFFFAFAFA))
            .border(1.dp, webBorder, dirShape)
            .padding(24.dp),
    )
}

/** Premium shimmer skeleton rows for Explore tabs. */
@Composable
internal fun SkeletonColumn(rows: Int) {
    val arta = LocalArta.current
    val shimmer = rememberShimmerBrush()
    Column(
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.padding(horizontal = 12.dp),
    ) {
        repeat(rows) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(68.dp)
                    .clip(dirShape)
                    .background(arta.surfaceMuted)
                    .border(1.dp, webBorder, dirShape)
                    .padding(horizontal = 12.dp),
            ) {
                Box(
                    Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(shimmer),
                )
                Column(
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.weight(1f),
                ) {
                    Box(
                        Modifier
                            .width(130.dp)
                            .height(14.dp)
                            .clip(RoundedCornerShape(4.dp))
                            .background(shimmer),
                    )
                    Box(
                        Modifier
                            .width(85.dp)
                            .height(11.dp)
                            .clip(RoundedCornerShape(4.dp))
                            .background(shimmer),
                    )
                }
                Box(
                    Modifier
                        .size(24.dp)
                        .clip(CircleShape)
                        .background(shimmer),
                )
            }
        }
    }
}
