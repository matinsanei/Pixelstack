package cloud.artemify.mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaTypography

@Composable
internal fun MenuRow(
    label: String,
    theme: ChatUiTheme,
    enabled: Boolean = true,
    muted: Boolean = false,
    danger: Boolean = false,
    kind: MenuGlyph? = null,
    onClick: () -> Unit,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .then(if (enabled && !muted) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        if (kind != null) {
            Box(modifier = Modifier.width(28.dp), contentAlignment = Alignment.CenterStart) {
                GlyphIcon(
                    kind,
                    when {
                        muted -> theme.inkSoft
                        danger -> Color(0xFFEF4444)
                        else -> theme.ink
                    },
                    modifier = Modifier.size(20.dp),
                )
            }
        }
        Text(
            label,
            style = ArtaTypography.bodyMedium.copy(
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
            ),
            color = when {
                muted -> theme.inkSoft
                danger -> Color(0xFFEF4444)
                else -> theme.ink
            },
        )
    }
}

/** Lucide vector glyphs ported 1:1 from lucide.dev/icons */
internal enum class MenuGlyph {
    Reply, Copy, MapPin, Forward, Bookmark, Select, Edit, Image, Doc, Poll, Checklist, Article, Music, Trash, ChevronDown, ChevronUp, Camera,
}

@Composable
internal fun GlyphIcon(kind: MenuGlyph, tint: Color, modifier: Modifier = Modifier) {
    val vector: ImageVector = when (kind) {
        MenuGlyph.Reply -> Lucide.reply
        MenuGlyph.Copy -> Lucide.copy
        MenuGlyph.MapPin -> ArtaIcons.locationPin
        MenuGlyph.Forward -> Lucide.share2
        MenuGlyph.Bookmark -> Lucide.bookmark
        MenuGlyph.Select -> Lucide.checkSquare
        MenuGlyph.Edit -> Lucide.pencil
        MenuGlyph.Image -> Lucide.film
        MenuGlyph.Doc -> Lucide.folder
        MenuGlyph.Poll -> ArtaIcons.poll
        MenuGlyph.Checklist -> ArtaIcons.checklist
        MenuGlyph.Article -> ArtaIcons.article
        MenuGlyph.Music -> Lucide.music
        MenuGlyph.Trash -> Lucide.trash2
        MenuGlyph.ChevronDown -> Lucide.chevronDown
        MenuGlyph.ChevronUp -> Lucide.chevronUp
        MenuGlyph.Camera -> ArtaIcons.camera
    }
    Icon(
        imageVector = vector,
        contentDescription = null,
        tint = tint,
        modifier = modifier.size(18.dp),
    )
}


/** Ticks — exact web Ticks geometry (24-grid, stroke 1.7, round caps). */
















