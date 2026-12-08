package cloud.artemify.mobile.ui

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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta

/**
 * SearchScreen — debounced public profile search. The query itself lives in
 * the shell's navbar field (single search surface); this screen only renders
 * results and opens the native profile deep-link on tap.
 */

@Composable
fun SearchScreen(
    query: String,
    contentPadding: PaddingValues,
    onOpenProfile: (String) -> Unit,
) {
    val arta = LocalArta.current
    var results by remember { mutableStateOf<List<SocialProfile>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var initial by remember { mutableStateOf(true) }

    LaunchedEffect(query) {
        initial = false
        if (query.isBlank()) {
            results = emptyList()
            loading = false
            return@LaunchedEffect
        }
        loading = true
        kotlinx.coroutines.delay(250)
        try {
            results = AppGraph.api.searchProfiles(query)
        } catch (err: Exception) {
            results = emptyList()
        } finally {
            loading = false
        }
    }

    LazyColumn(
        Modifier
            .fillMaxSize()
            .background(arta.background)
            .padding(top = contentPadding.calculateTopPadding()),
        contentPadding = PaddingValues(bottom = contentPadding.calculateBottomPadding()),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (loading) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 40.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator(
                        strokeWidth = 2.5.dp,
                        modifier = Modifier.height(28.dp).width(28.dp),
                        color = arta.accent,
                    )
                }
            }
        } else if (!initial && query.isBlank()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 40.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        "Start typing to search people",
                        style = ArtaTypography.bodyMedium,
                        color = arta.textHandle,
                    )
                }
            }
        } else if (!initial && !loading && results.isEmpty() && query.isNotBlank()) {
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 40.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        "No people found for \"$query\"",
                        style = ArtaTypography.bodyMedium,
                        color = arta.textHandle,
                    )
                }
            }
        } else {
            items(results, key = { it.id }) { person ->
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(arta.surfaceMuted)
                        .clickable { onOpenProfile(person.username) }
                        .padding(10.dp),
                ) {
                    if (person.avatarUrl.isNotEmpty()) {
                        AsyncImage(
                            model = person.avatarUrl,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .height(36.dp)
                                .width(36.dp)
                                .clip(CircleShape)
                                .background(arta.border),
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .height(36.dp)
                                .width(36.dp)
                                .clip(CircleShape)
                                .background(ambientChip(arta)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                person.displayName.ifEmpty { person.username }.take(1).uppercase(),
                                color = androidx.compose.ui.graphics.Color(0xFFFFFFFF),
                                style = ArtaTypography.labelLarge,
                            )
                        }
                    }
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text(person.displayName, style = ArtaTypography.titleSmall, color = arta.textPrimary)
                        Text("@" + person.username, style = ArtaTypography.labelMedium, color = arta.textHandle)
                    }
                }
            }
        }
    }
}

private fun ambientChip(arta: cloud.artemify.mobile.ui.ArtaColors): androidx.compose.ui.graphics.Color =
    if (arta.isDark) androidx.compose.ui.graphics.Color(0xFF000000) else androidx.compose.ui.graphics.Color(0xFF18181B)
