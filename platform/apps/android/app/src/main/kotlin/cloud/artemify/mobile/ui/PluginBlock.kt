package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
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
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject

/**
 * PluginBlock — native peek card for server-driven plugin posts.
 *
 * The old in-feed WebView was laggy inside the LazyColumn, mis-measured its
 * height (posts cut in half) and missed the dark/light helper classes. It is
 * replaced by a themed native card; the real Artemis artifact runs in the
 * full-screen PluginViewerScreen (via LocalPluginViewer) when the user opens
 * it, mirroring web parity where plugins are peek cards with a full view.
 */

private val KNOWN_PLUGIN_LABELS = mapOf(
    "poll" to "Poll",
    "quiz" to "Quiz",
    "mini-shop" to "Mini Shop",
    "product-launch" to "Product Launch",
    "discount-quiz" to "Discount Quiz",
)

private fun pluginPeekLabel(slug: String): String {
    val spaced = KNOWN_PLUGIN_LABELS[slug]
        ?: slug.split('-', '_').filter { it.isNotEmpty() }.joinToString(" ").trim()
    return if (spaced.isEmpty()) "Plugin" else spaced.substring(0, 1).uppercase() + spaced.substring(1)
}

/** First present hex-color prop — plugin-authored accents recolor the peek. */
private fun peekColor(obj: JsonObject?, keys: List<String>): Color? {
    if (obj == null) return null
    for (key in keys) {
        val element = obj[key] as? JsonPrimitive ?: continue
        val raw = element.content
        val hex = raw.removePrefix("#")
        if (Regex("^[0-9a-fA-F]{6}$").matches(hex)) {
            return Color(android.graphics.Color.parseColor("#" + hex))
        }
    }
    return null
}

/** First present string prop among the given keys. */
private fun peek(obj: JsonObject?, keys: List<String>): String {
    if (obj == null) return ""
    keys.forEach { key ->
        val element = obj[key]
        if (element is JsonPrimitive && element.isString) return element.content
        if (element is JsonPrimitive) return element.toString()
    }
    return ""
}

@Composable
fun PluginBlock(
    slug: String,
    props: Map<String, JsonElement>?,
    modifier: Modifier = Modifier,
    componentIdHint: String? = null,
) {
    val arta = LocalArta.current
    val openPlugin by rememberUpdatedState(LocalPluginViewer.current)
    // Morph origin: the peek card's on-screen rect feeds the container
    // transform into the full-screen viewer (GitHub-style peek parity).
    var cardRect by remember { mutableStateOf(Rect.Zero) }

    // Unified payload for the full-screen viewer.
    val propsJson: JsonObject? = props?.let { map ->
        buildJsonObject { map.forEach { (key, value) -> put(key, value) } }
    }
    val propObject = propsJson
    val title = peek(
        propObject,
        listOf("title", "board_title", "university_name", "question", "headline", "product"),
    ).ifEmpty { pluginPeekLabel(slug) }
    val subtitle = peek(
        propObject,
        listOf("tagline", "subtitle", "intro", "description", "body", "footer_text", "headline"),
    )
    val cover = peek(propObject, listOf("cover", "image", "coverImage"))
    val reward = peek(propObject, listOf("reward"))
    // Plugin-authored accent recolors the peek tile (web parity).
    val tileAccent = peekColor(propObject, listOf("accent_color", "accent", "physics_color")) ?: arta.accent
    // Numeric stat props surface as compact chips (board/lecture packs).
    val statChips = propObject?.entries
        ?.filter { it.key.startsWith("stat_") && it.value is JsonPrimitive }
        ?.take(3)
        ?.map { (it.key.removePrefix("stat_").replace('_', ' ') to it.value.toString().trim('"')) }
        ?: emptyList()
    // Poll tease: option chips preview the ballot (voting lives fullscreen).
    val pollOptions = if (slug == "poll") {
        peek(propObject, listOf("options"))
            .split(',').map { it.trim() }.filter { it.isNotEmpty() }.take(3)
    } else emptyList()

    val open: () -> Unit = {
        // componentIdHint carries a component id on single-plugin posts;
        // otherwise the viewer resolves the slug through the plugin catalog.
        openPlugin.invoke(
            PluginRequest(
                componentId = componentIdHint ?: slug,
                title = title,
                subtitle = pluginPeekLabel(slug),
                props = propsJson,
                origin = cardRect,
                cover = cover,
            ),
        )
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(arta.surfaceMuted, RoundedCornerShape(12.dp))
            .onGloballyPositioned { cardRect = it.boundsInRoot() }
            .clickable(onClick = open),
    ) {
        if (cover.isNotEmpty()) {
            AsyncImage(
                model = cover,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(132.dp),
            )
        }
        if (pollOptions.isNotEmpty()) {
            Column(
                verticalArrangement = Arrangement.spacedBy(4.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp),
            ) {
                pollOptions.forEach { option ->
                    Text(
                        option,
                        color = arta.textPrimary,
                        fontSize = 12.sp,
                        maxLines = 1,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(arta.tertiary, RoundedCornerShape(8.dp))
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }
            Spacer(Modifier.height(10.dp))
        }
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(tileAccent.copy(alpha = 0.16f)),
            ) {
                Icon(ArtaIcons.compass, null, tint = tileAccent, modifier = Modifier.size(17.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(0.dp)) {
                Text(title, color = arta.textPrimary, fontSize = 14.sp, maxLines = 1)
                if (subtitle.isNotEmpty() && subtitle != title) {
                    Text(subtitle, color = arta.textHandle, fontSize = 12.sp, maxLines = 2)
                }
                if (statChips.isNotEmpty()) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        statChips.forEach { (label, value) ->
                            Text(
                                value + " " + label,
                                style = ArtaTypography.labelSmall,
                                color = arta.textHandle,
                            )
                        }
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        pluginPeekLabel(slug),
                        style = ArtaTypography.labelSmall,
                        color = tileAccent,
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(tileAccent.copy(alpha = 0.12f))
                            .padding(horizontal = 7.dp, vertical = 1.dp),
                    )
                    if (reward.isNotEmpty()) {
                        Spacer(Modifier.width(6.dp))
                        Text(reward, style = ArtaTypography.labelSmall, color = arta.textHandle)
                    }
                }
            }
            Text(
                "Open",
                style = ArtaTypography.labelMedium,
                color = tileAccent,
            )
            Spacer(Modifier.width(2.dp))
            Icon(ArtaIcons.chevronRight, null, tint = tileAccent, modifier = Modifier.size(13.dp))
        }
    }
}
