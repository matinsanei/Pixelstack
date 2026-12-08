package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Lucide Icons Registry (https://lucide.dev/icons/)
 * Rendered with exact stroke vector paths (24x24 viewBox, 2px stroke, round cap & join).
 * Completely replaces emojis with crisp vector icons.
 */
internal fun lucideVector(name: String, pathStr: String): ImageVector {
    return ImageVector.Builder(
        name = name,
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f,
    ).addPath(
        pathData = PathParser().parsePathString(pathStr).toNodes(),
        pathFillType = PathFillType.NonZero,
        fill = null,
        stroke = SolidColor(Color.Black),
        strokeLineWidth = 2f,
        strokeLineCap = StrokeCap.Round,
        strokeLineJoin = StrokeJoin.Round,
    ).build()
}

data class LucideIconDefinition(
    val id: String,
    val title: String,
    val vector: ImageVector,
)

object Lucide {
    // ── Message Menu Actions ──
    val reply: ImageVector by lazy {
        lucideVector("reply", "M9 14L4 9l5-5 M20 20v-7a4 4 0 0 0-4-4H4")
    }
    val copy: ImageVector by lazy {
        lucideVector("copy", "M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1")
    }
    val pencil: ImageVector by lazy {
        lucideVector("pencil", "M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z M15 5l4 4")
    }
    val pin: ImageVector by lazy {
        lucideVector("pin", "M12 17v5 M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z")
    }
    val share2: ImageVector by lazy {
        lucideVector("share-2", "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M8.59 13.51l6.83 3.98 M15.41 6.51l-6.82 3.98")
    }
    val bookmark: ImageVector by lazy {
        lucideVector("bookmark", "M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z")
    }
    val checkSquare: ImageVector by lazy {
        lucideVector("check-square", "m9 11 3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11")
    }
    val trash2: ImageVector by lazy {
        lucideVector("trash-2", "M3 6h18 M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6 M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2 M10 11v6 M14 11v6")
    }
    val chevronDown: ImageVector by lazy {
        lucideVector("chevron-down", "m6 9 6 6 6-6")
    }
    val chevronUp: ImageVector by lazy {
        lucideVector("chevron-up", "m18 15-6-6-6 6")
    }

    // ── Channels & Spaces ──
    val hash: ImageVector by lazy {
        lucideVector("hash", "M4 9h16 M4 15h16 M10 3L8 21 M16 3l-2 18")
    }
    val volume2: ImageVector by lazy {
        lucideVector("volume-2", "M11 5L6 9H2v6h4l5 4V5z M19.07 4.93a10 10 0 0 1 0 14.14 M15.54 8.46a5 5 0 0 1 0 7.07")
    }
    val clapperboard: ImageVector by lazy {
        lucideVector("clapperboard", "m12.296 3.464 3.02 3.956 M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z m6.18 5.276 3.1 3.899")
    }
    val film: ImageVector by lazy {
        lucideVector("film", "M19.82 2H4.18C2.97 2 2 2.97 2 4.18v15.64C2 21.03 2.97 22 4.18 22h15.64c1.21 0 2.18-.97 2.18-2.18V4.18C22 2.97 21.03 2 19.82 2z M7 2v20 M17 2v20 M2 12h20 M2 7h5 M2 17h5 M17 17h5 M17 7h5")
    }
    val folder: ImageVector by lazy {
        lucideVector("folder", "M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z")
    }
    val messageSquare: ImageVector by lazy {
        lucideVector("message-square", "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z")
    }
    val users: ImageVector by lazy {
        lucideVector("users", "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75")
    }
    val radio: ImageVector by lazy {
        lucideVector("radio", "M4.9 19.1C1 15.2 1 8.8 4.9 4.9 M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5 M12 12a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5 M19.1 4.9C23 8.8 23 15.2 19.1 19.1")
    }
    val activity: ImageVector by lazy {
        lucideVector("activity", "M22 12h-4l-3 9L9 3l-3 9H2")
    }
    val wifi: ImageVector by lazy {
        lucideVector("wifi", "M5 12.55a11 11 0 0 1 14.08 0 M1.42 9a16 16 0 0 1 21.16 0 M8.53 16.11a6 6 0 0 1 6.95 0 M12 20h.01")
    }

    // ── Rich Catalogue for Space & Channel Customization ──
    val gamepad2: ImageVector by lazy {
        lucideVector("gamepad-2", "M6 12h4 M8 10v4 M15 13h.01 M18 11h.01 M2 6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6z")
    }
    val flame: ImageVector by lazy {
        lucideVector("flame", "M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z")
    }
    val sparkles: ImageVector by lazy {
        lucideVector("sparkles", "m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z M5 3v4 M3 5h4 M19 17v4 M17 19h4")
    }
    val shield: ImageVector by lazy {
        lucideVector("shield", "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z")
    }
    val code: ImageVector by lazy {
        lucideVector("code", "m16 18 6-6-6-6 M8 6l-6 6 6 6")
    }
    val terminal: ImageVector by lazy {
        lucideVector("terminal", "m4 17 6-6-6-6 M12 19h8")
    }
    val globe: ImageVector by lazy {
        lucideVector("globe", "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M2 12h20 M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z")
    }
    val zap: ImageVector by lazy {
        lucideVector("zap", "M13 2 3 14h9l-1 8 10-12h-9l1-8z")
    }
    val star: ImageVector by lazy {
        lucideVector("star", "m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z")
    }
    val bot: ImageVector by lazy {
        lucideVector("bot", "M12 8V4H8 M2 14h2 M20 14h2 M15 13v2 M9 13v2 M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z")
    }
    val crown: ImageVector by lazy {
        lucideVector("crown", "m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7z")
    }
    val music: ImageVector by lazy {
        lucideVector("music", "M9 18V5l12-2v13 M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z")
    }
    val tv: ImageVector by lazy {
        lucideVector("tv", "M17 2l-5 5-5-5 M2 7h20v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7z")
    }
    val cpu: ImageVector by lazy {
        lucideVector("cpu", "M4 4h16v16H4z M9 4V2 M15 4V2 M9 22v-2 M15 22v-2 M20 9h2 M20 15h2 M2 9h2 M2 15h2")
    }
    val heart: ImageVector by lazy {
        lucideVector("heart", "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z")
    }

    /**
     * Complete catalogue available for users to select for their Space, Group, or Channel.
     */
    val catalogue: List<LucideIconDefinition> by lazy {
        listOf(
            LucideIconDefinition("hash", "General Chat", hash),
            LucideIconDefinition("volume-2", "Voice Room", volume2),
            LucideIconDefinition("clapperboard", "Cinema", clapperboard),
            LucideIconDefinition("gamepad-2", "Gaming", gamepad2),
            LucideIconDefinition("code", "Code / Dev", code),
            LucideIconDefinition("terminal", "Terminal", terminal),
            LucideIconDefinition("sparkles", "Highlights", sparkles),
            LucideIconDefinition("flame", "Popular", flame),
            LucideIconDefinition("shield", "Moderation", shield),
            LucideIconDefinition("globe", "Community", globe),
            LucideIconDefinition("zap", "Fast Chat", zap),
            LucideIconDefinition("star", "VIP / Special", star),
            LucideIconDefinition("bot", "Bots & AI", bot),
            LucideIconDefinition("crown", "Leader Room", crown),
            LucideIconDefinition("music", "Music", music),
            LucideIconDefinition("tv", "Streaming", tv),
            LucideIconDefinition("cpu", "Hardware / Tech", cpu),
            LucideIconDefinition("heart", "Chill & Relax", heart),
            LucideIconDefinition("message-square", "Discussion", messageSquare),
            LucideIconDefinition("users", "Members Hub", users),
            LucideIconDefinition("radio", "Broadcast", radio),
            LucideIconDefinition("folder", "Category", folder),
        )
    }

    fun getIconById(id: String?): ImageVector {
        return catalogue.firstOrNull { it.id == id }?.vector ?: hash
    }
}

/**
 * Lucide Icon Picker Dialog
 * Lets users browse and pick a Lucide icon for spaces, channels, and groups.
 */
@Composable
fun LucideIconPickerDialog(
    selectedId: String,
    onSelect: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val theme = chatTheme(LocalArta.current.isDark)
    var search by remember { mutableStateOf("") }
    val filtered = remember(search) {
        if (search.isBlank()) Lucide.catalogue
        else Lucide.catalogue.filter { it.title.contains(search, ignoreCase = true) || it.id.contains(search, ignoreCase = true) }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "Select Lucide Icon",
                style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = theme.ink,
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(340.dp),
            ) {
                OutlinedTextField(
                    value = search,
                    onValueChange = { search = it },
                    placeholder = { Text("Search icon (e.g. game, dev, voice)...", fontSize = 12.sp, color = theme.inkSoft) },
                    singleLine = true,
                    shape = RoundedCornerShape(10.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = LocalArta.current.accent,
                        unfocusedBorderColor = theme.hairline,
                        focusedTextColor = theme.ink,
                        unfocusedTextColor = theme.ink,
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 8.dp),
                )

                LazyVerticalGrid(
                    columns = GridCells.Fixed(4),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    modifier = Modifier.fillMaxWidth().weight(1f),
                ) {
                    items(filtered, key = { it.id }) { item ->
                        val isPicked = item.id == selectedId
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = if (isPicked) LocalArta.current.accent.copy(alpha = 0.2f) else theme.panel,
                            border = androidx.compose.foundation.BorderStroke(
                                width = if (isPicked) 1.5.dp else 1.dp,
                                color = if (isPicked) LocalArta.current.accent else theme.hairline,
                            ),
                            modifier = Modifier
                                .clickable {
                                    onSelect(item.id)
                                    onDismiss()
                                },
                        ) {
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Center,
                                modifier = Modifier.padding(vertical = 12.dp, horizontal = 4.dp),
                            ) {
                                Icon(
                                    imageVector = item.vector,
                                    contentDescription = item.title,
                                    tint = if (isPicked) LocalArta.current.accent else theme.ink,
                                    modifier = Modifier.size(24.dp),
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = item.title,
                                    style = ArtaTypography.labelSmall.copy(fontSize = 10.sp),
                                    color = if (isPicked) LocalArta.current.accent else theme.inkSoft,
                                    textAlign = TextAlign.Center,
                                    maxLines = 1,
                                )
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = theme.inkSoft)
            }
        },
    )
}
