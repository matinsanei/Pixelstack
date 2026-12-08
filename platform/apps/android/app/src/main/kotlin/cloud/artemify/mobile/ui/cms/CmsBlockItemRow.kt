package cloud.artemify.mobile.ui.cms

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors

@Composable
fun CmsBlockItemRow(
    block: CmsBlock,
    index: Int,
    totalBlocks: Int,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
    onToggleVisibility: () -> Unit,
    onTap: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (block.isVisible) colors.surfaceElevated else colors.surfaceElevated.copy(alpha = 0.5f))
            .border(
                1.dp,
                if (block.isVisible) colors.border else colors.border.copy(alpha = 0.5f),
                RoundedCornerShape(12.dp),
            )
            .clickable { onTap() }
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // ── Up / Down Reorder Buttons ───────────────────────────────
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(26.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                    .clickable(enabled = index > 0) { onMoveUp() },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "▲",
                    fontSize = 11.sp,
                    color = if (index > 0) colors.textPrimary else colors.textSecondary.copy(alpha = 0.35f),
                )
            }
            Box(
                modifier = Modifier
                    .size(26.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                    .clickable(enabled = index < totalBlocks - 1) { onMoveDown() },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "▼",
                    fontSize = 11.sp,
                    color = if (index < totalBlocks - 1) colors.textPrimary else colors.textSecondary.copy(alpha = 0.35f),
                )
            }
        }

        Spacer(Modifier.width(12.dp))

        // ── Block Info & Type Badge ─────────────────────────────────
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(4.dp))
                        .padding(horizontal = 7.dp, vertical = 2.dp),
                ) {
                    Text(
                        text = block.type.label,
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                        ),
                        color = colors.textPrimary,
                    )
                }

                if (block.targetSlug.isNotBlank()) {
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = "→ /${block.targetSlug}",
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontFamily = FontFamily.Monospace),
                        color = colors.textSecondary,
                    )
                }
            }

            Spacer(Modifier.height(5.dp))

            Text(
                text = block.title.ifBlank { block.type.label },
                style = ArtaTypography.bodyMedium.copy(
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                ),
                color = if (block.isVisible) colors.textPrimary else colors.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )

            if (block.subtitle.isNotBlank() && block.subtitle != "null") {
                Text(
                    text = block.subtitle,
                    style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                    color = colors.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        Spacer(Modifier.width(10.dp))

        // ── Quick Visibility Toggle & Chevron ───────────────────────
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                    .clickable { onToggleVisibility() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (block.isVisible) ArtaIcons.check else ArtaIcons.copy,
                    contentDescription = "Toggle",
                    tint = if (block.isVisible) colors.textPrimary else colors.textSecondary.copy(alpha = 0.4f),
                    modifier = Modifier.size(14.dp),
                )
            }

            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                    .clickable { onTap() },
                contentAlignment = Alignment.Center,
            ) {
                Text("›", fontSize = 18.sp, color = colors.textSecondary, fontWeight = FontWeight.Bold)
            }
        }
    }
}
