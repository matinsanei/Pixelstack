package cloud.artemify.mobile.ui.cms

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.data.CmsRepository
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CmsBlockActionSheet(
    block: CmsBlock,
    index: Int,
    totalBlocks: Int,
    onDismiss: () -> Unit,
    onEdit: () -> Unit,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
    onToggleVisibility: () -> Unit,
    onDuplicate: () -> Unit,
    onDelete: () -> Unit,
    onCopyToPage: (String) -> Unit = {},
) {
    val colors = rememberShopColors()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var showCopyPagePicker by remember { mutableStateOf(false) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = colors.surfaceElevated,
        dragHandle = null,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp),
        ) {
            // ── Top Header ──────────────────────────────────────────
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column {
                    Text(
                        text = block.type.label.uppercase(),
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            fontFamily = FontFamily.Monospace,
                        ),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = "What would you like to do?",
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = colors.textPrimary,
                    )
                }

                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                        .clickable { onDismiss() },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("✕", fontSize = 14.sp, color = colors.textSecondary)
                }
            }

            Spacer(Modifier.height(14.dp))

            // ── Mini Live Preview Card ──────────────────────────────
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(100.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(12.dp)),
            ) {
                if (block.mediaUrl.isNotBlank()) {
                    AsyncImage(
                        model = block.mediaUrl,
                        contentDescription = null,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                    Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(0.45f)))
                }
                Column(
                    modifier = Modifier.padding(12.dp).align(Alignment.BottomStart),
                ) {
                    Text(
                        text = block.title.ifBlank { block.type.label },
                        style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                        color = if (block.mediaUrl.isNotBlank()) Color.White else colors.textPrimary,
                    )
                    if (block.subtitle.isNotBlank()) {
                        Text(
                            text = block.subtitle,
                            style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                            color = if (block.mediaUrl.isNotBlank()) Color(0xFFC0C0C8) else colors.textSecondary,
                            maxLines = 1,
                        )
                    }
                }
            }

            Spacer(Modifier.height(16.dp))

            // ── Action Buttons List ─────────────────────────────────
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                ActionRowItem(
                    title = "Edit Content & Media",
                    subtitle = "Modify text, cover image, video link, and button target",
                    icon = ArtaIcons.edit3,
                    iconTint = colors.textPrimary,
                    colors = colors,
                    onClick = {
                        onDismiss()
                        onEdit()
                    },
                )

                if (index > 0) {
                    ActionRowItem(
                        title = "Move Up in Page",
                        subtitle = "Position before the previous block",
                        icon = ArtaIcons.check,
                        iconTint = colors.textPrimary,
                        colors = colors,
                        onClick = {
                            onMoveUp()
                            onDismiss()
                        },
                    )
                }

                if (index < totalBlocks - 1) {
                    ActionRowItem(
                        title = "Move Down in Page",
                        subtitle = "Position after the following block",
                        icon = ArtaIcons.check,
                        iconTint = colors.textPrimary,
                        colors = colors,
                        onClick = {
                            onMoveDown()
                            onDismiss()
                        },
                    )
                }

                ActionRowItem(
                    title = if (block.isVisible) "Hide Block" else "Make Visible",
                    subtitle = if (block.isVisible) "Hide from storefront without deleting" else "Show on live storefront",
                    icon = ArtaIcons.copy,
                    iconTint = colors.textPrimary,
                    colors = colors,
                    onClick = {
                        onToggleVisibility()
                        onDismiss()
                    },
                )

                if (!showCopyPagePicker) {
                    ActionRowItem(
                        title = "Copy to Another Page",
                        subtitle = "Reuse this block layout in another custom page",
                        icon = ArtaIcons.copy,
                        iconTint = colors.textPrimary,
                        colors = colors,
                        onClick = { showCopyPagePicker = true },
                    )
                } else {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = "SELECT DESTINATION PAGE",
                            style = ArtaTypography.labelSmall.copy(
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace,
                            ),
                            color = colors.textSecondary,
                        )
                        val otherPages = CmsRepository.pages.filter { it.id != CmsRepository.activePageId }
                        if (otherPages.isEmpty()) {
                            Text(
                                text = "No other pages found. Create a page in the Pages tab first.",
                                style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                                color = colors.textSecondary,
                            )
                        } else {
                            otherPages.forEach { destPage ->
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(colors.surfaceElevated)
                                        .clickable {
                                            onCopyToPage(destPage.id)
                                            onDismiss()
                                        }
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                ) {
                                    Text(
                                        text = "${destPage.title} (/${destPage.slug})",
                                        style = ArtaTypography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                                        color = colors.textPrimary,
                                    )
                                }
                            }
                        }
                    }
                }

                ActionRowItem(
                    title = "Duplicate Block",
                    subtitle = "Create an exact clone directly below",
                    icon = ArtaIcons.plus,
                    iconTint = colors.textPrimary,
                    colors = colors,
                    onClick = {
                        onDuplicate()
                        onDismiss()
                    },
                )

                ActionRowItem(
                    title = "Delete Block",
                    subtitle = "Permanently remove this block from the page",
                    icon = ArtaIcons.link,
                    iconTint = Color(0xFFE57373),
                    titleColor = Color(0xFFE57373),
                    colors = colors,
                    onClick = {
                        onDelete()
                        onDismiss()
                    },
                )
            }
        }
    }
}

@Composable
private fun ActionRowItem(
    title: String,
    subtitle: String,
    icon: ImageVector,
    iconTint: Color,
    colors: ShopThemeColors,
    titleColor: Color = colors.textPrimary,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(10.dp))
            .clickable { onClick() }
            .padding(horizontal = 14.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = iconTint,
            modifier = Modifier.size(16.dp),
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(text = title, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = titleColor)
            Text(text = subtitle, fontSize = 11.sp, color = colors.textSecondary)
        }
    }
}
