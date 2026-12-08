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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.FollowPerson
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import coil.compose.AsyncImage

@Composable
fun FollowListScreen(
    username: String,
    mode: String,
    onBack: () -> Unit,
    onOpenProfile: (String) -> Unit = {},
) {
    androidx.activity.compose.BackHandler(onBack = onBack)

    val arta = LocalArta.current
    val scope = rememberCoroutineScope()

    var users by remember(username, mode) { mutableStateOf<List<FollowPerson>?>(null) }
    var unavailable by remember(username, mode) { mutableStateOf(false) }

    LaunchedEffect(username, mode) {
        users = null
        unavailable = false
        val list = AppGraph.api.fetchFollowList(username, mode)
        if (list == null) {
            unavailable = true
        } else {
            users = list
        }
    }

    Column(
        Modifier
            .fillMaxSize()
            .background(arta.background)
            .statusBarsPadding(),
    ) {
        // Top Header
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 10.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .clickable(onClick = onBack),
                contentAlignment = Alignment.Center,
            ) {
                androidx.compose.material3.Icon(
                    imageVector = ArtaIcons.arrowLeft,
                    contentDescription = "Back",
                    tint = arta.textPrimary,
                    modifier = Modifier.size(20.dp),
                )
            }
            Spacer(Modifier.width(8.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (mode.contains("following", ignoreCase = true)) "Following" else "Followers",
                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                )
                Text(
                    text = "@$username" + if (users != null) " · ${users!!.size} people" else "",
                    style = ArtaTypography.labelSmall,
                    color = arta.textHandle,
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(0.8.dp)
                .background(arta.border),
        )

        val snapshot: List<FollowPerson>? = users
        when {
            unavailable -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 24.dp, vertical = 48.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        if (AppGraph.api.bearerToken == null) "Sign in to view ${if (mode.contains("following", ignoreCase = true)) "following" else "followers"}." else "Unable to load ${if (mode.contains("following", ignoreCase = true)) "following" else "followers"} list.",
                        style = ArtaTypography.bodyMedium,
                        color = arta.textPrimary,
                        textAlign = TextAlign.Center,
                    )
                    Spacer(Modifier.height(12.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(arta.surfaceMuted)
                            .clickable {
                                unavailable = false
                                users = null
                                scope.launch {
                                    val list = AppGraph.api.fetchFollowList(username, mode)
                                    if (list == null) unavailable = true else users = list
                                }
                            }
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                    ) {
                        Text("Retry", style = ArtaTypography.labelMedium, color = arta.accent)
                    }
                }
            }
            snapshot == null -> {
                repeat(7) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                    ) {
                        Box(
                            Modifier
                                .size(44.dp)
                                .clip(CircleShape)
                                .background(arta.surfaceMuted),
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Box(
                                Modifier
                                    .size(width = 130.dp, height = 12.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(arta.surfaceMuted),
                            )
                            Box(
                                Modifier
                                    .size(width = 80.dp, height = 10.dp)
                                    .clip(RoundedCornerShape(50))
                                    .background(arta.surfaceMuted),
                            )
                        }
                    }
                }
            }
            snapshot.isEmpty() -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 60.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        "No ${if (mode.contains("following", ignoreCase = true)) "following" else "followers"} yet.",
                        style = ArtaTypography.titleSmall,
                        color = arta.textHandle,
                    )
                }
            }
            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(bottom = 100.dp),
            ) {
                items(snapshot) { user ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                onOpenProfile(user.username)
                                onBack()
                            }
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                    ) {
                        if (user.avatarUrl.isNotEmpty()) {
                            AsyncImage(
                                model = user.avatarUrl,
                                contentDescription = null,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(CircleShape),
                            )
                        } else {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFF27272A)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = user.displayName.ifEmpty { user.username }
                                        .take(1).uppercase(),
                                    color = Color.White,
                                    style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                )
                            }
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = user.displayName.ifEmpty { user.username },
                                style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold, fontSize = 14.5.sp),
                                color = arta.textPrimary,
                                maxLines = 1,
                                overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                            )
                            Text(
                                text = "@" + user.username,
                                style = ArtaTypography.labelMedium,
                                color = arta.textHandle,
                                fontSize = 12.5.sp,
                            )
                        }
                        androidx.compose.material3.Icon(
                            imageVector = ArtaIcons.chevronRight,
                            contentDescription = "View",
                            tint = arta.textHandle.copy(alpha = 0.6f),
                            modifier = Modifier.size(16.dp),
                        )
                    }
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 72.dp)
                            .height(0.5.dp)
                            .background(arta.border.copy(alpha = 0.5f)),
                    )
                }
            }
        }
    }
}

/**
 * Layer a fresh self-profile (PATCH /me, avatar upload) over the current
 * display card: mutable identity fields take the new values, counters and
 * badges that the thin envelope omits stay from the current snapshot.
 */








