package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * FeedComposeToolbar — Horizontal scrollable Markdown helper toolbar with quick formatting chips.
 */
@Composable
internal fun FeedComposeToolbar(
    onInsertMarkdown: (prefix: String, suffix: String, placeholder: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp)
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        MarkdownChip("B", onClick = { onInsertMarkdown("**", "**", "bold") }, isBold = true)
        MarkdownChip("I", onClick = { onInsertMarkdown("*", "*", "italic") }, isItalic = true)
        MarkdownChip("S", onClick = { onInsertMarkdown("~~", "~~", "strikethrough") })
        MarkdownChip("H1", onClick = { onInsertMarkdown("# ", "", "Heading 1") }, isBold = true)
        MarkdownChip("H2", onClick = { onInsertMarkdown("## ", "", "Heading 2") }, isBold = true)
        MarkdownChip("Quote", onClick = { onInsertMarkdown("> ", "", "quote") })
        MarkdownChip("Code", onClick = { onInsertMarkdown("`", "`", "code") })
        MarkdownChip("Block", onClick = { onInsertMarkdown("```\n", "\n```", "code") })
        MarkdownChip("List", onClick = { onInsertMarkdown("- ", "", "item") })
        MarkdownChip("1. List", onClick = { onInsertMarkdown("1. ", "", "item") })
        MarkdownChip("Link", icon = ArtaIcons.link, onClick = { onInsertMarkdown("[", "](https://)", "link text") })
        MarkdownChip("Spoiler", icon = ArtaIcons.sparklesFill, onClick = { onInsertMarkdown("||", "||", "spoiler") })
    }
}

@Composable
internal fun MarkdownChip(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    isBold: Boolean = false,
    isItalic: Boolean = false,
) {
    val arta = LocalArta.current
    Box(
        modifier = modifier
            .height(32.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (arta.isDark) Color(0xFF1E1E23) else Color(0xFFEFEFF2))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = label,
                    tint = arta.textPrimary,
                    modifier = Modifier.size(13.dp),
                )
            }
            Text(
                text = label,
                style = ArtaTypography.labelMedium.copy(
                    fontWeight = if (isBold) FontWeight.Bold else FontWeight.Medium,
                    fontStyle = if (isItalic) FontStyle.Italic else FontStyle.Normal,
                    fontSize = 12.sp,
                ),
                color = arta.textPrimary,
            )
        }
    }
}
