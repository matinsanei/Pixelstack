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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsBlockType
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CmsAddBlockModalSheet(
    onDismiss: () -> Unit,
    onSelectBlock: (CmsBlockType) -> Unit,
) {
    val colors = rememberShopColors()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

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
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column {
                    Text(
                        text = "ADD STOREFRONT BLOCK",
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
                        text = "Choose Block Archetype",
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

            Spacer(Modifier.height(16.dp))

            // Blocks List with Visual Skeleton Previews
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(480.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(CmsBlockType.values()) { type ->
                    BlockArchetypeCard(
                        type = type,
                        colors = colors,
                        onClick = {
                            onSelectBlock(type)
                            onDismiss()
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun BlockArchetypeCard(
    type: CmsBlockType,
    colors: ShopThemeColors,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(14.dp))
            .clickable { onClick() }
            .padding(14.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // Visual Skeleton Wireframe Box
            Box(
                modifier = Modifier
                    .size(90.dp, 64.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                    .padding(6.dp),
            ) {
                BlockWireframeSkeleton(type = type, colors = colors)
            }

            Spacer(Modifier.width(14.dp))

            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = type.label,
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                    color = colors.textPrimary,
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    text = type.description,
                    style = ArtaTypography.bodySmall.copy(fontSize = 11.sp, lineHeight = 15.sp),
                    color = colors.textSecondary,
                )
            }

            Spacer(Modifier.width(8.dp))

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .background(colors.accent)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            ) {
                Text("Add", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = colors.onAccent)
            }
        }
    }
}

@Composable
private fun BlockWireframeSkeleton(type: CmsBlockType, colors: ShopThemeColors) {
    val barColor = colors.border
    val activeColor = colors.accent

    when (type) {
        CmsBlockType.HERO_SLIDER -> {
            Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
                Box(modifier = Modifier.size(40.dp, 6.dp).clip(RoundedCornerShape(3.dp)).background(barColor))
                Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                    Box(modifier = Modifier.size(10.dp, 3.dp).clip(RoundedCornerShape(1.5.dp)).background(activeColor))
                    Box(modifier = Modifier.size(4.dp, 3.dp).clip(RoundedCornerShape(1.5.dp)).background(barColor))
                    Box(modifier = Modifier.size(4.dp, 3.dp).clip(RoundedCornerShape(1.5.dp)).background(barColor))
                }
            }
        }
        CmsBlockType.ANNOUNCEMENT_TICKER -> {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Row(
                    modifier = Modifier.fillMaxWidth().height(16.dp).clip(RoundedCornerShape(4.dp)).background(colors.surface).padding(3.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(modifier = Modifier.size(14.dp, 8.dp).clip(RoundedCornerShape(2.dp)).background(activeColor))
                    Spacer(Modifier.width(4.dp))
                    Box(modifier = Modifier.weight(1f).height(4.dp).clip(RoundedCornerShape(2.dp)).background(barColor))
                }
            }
        }
        CmsBlockType.FEATURED_PRODUCTS -> {
            Row(modifier = Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                repeat(3) {
                    Column(modifier = Modifier.weight(1f)) {
                        Box(modifier = Modifier.fillMaxWidth().height(36.dp).clip(RoundedCornerShape(4.dp)).background(barColor))
                        Spacer(Modifier.height(3.dp))
                        Box(modifier = Modifier.size(16.dp, 4.dp).clip(RoundedCornerShape(2.dp)).background(activeColor))
                    }
                }
            }
        }
        CmsBlockType.CATEGORY_GRID -> {
            Row(modifier = Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Box(modifier = Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(barColor))
                Box(modifier = Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(4.dp)).background(barColor))
            }
        }
        CmsBlockType.VIDEO_REEL -> {
            Box(modifier = Modifier.fillMaxSize().clip(RoundedCornerShape(4.dp)).background(barColor), contentAlignment = Alignment.Center) {
                Box(modifier = Modifier.size(18.dp).clip(CircleShape).background(activeColor), contentAlignment = Alignment.Center) {
                    Text("▶", fontSize = 7.sp, color = colors.onAccent)
                }
            }
        }
        else -> {
            Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Box(modifier = Modifier.size(50.dp, 6.dp).clip(RoundedCornerShape(3.dp)).background(activeColor))
                Box(modifier = Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(2.dp)).background(barColor))
                Box(modifier = Modifier.fillMaxWidth(0.7f).height(4.dp).clip(RoundedCornerShape(2.dp)).background(barColor))
            }
        }
    }
}
