package cloud.artemify.mobile.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography

@Composable
internal fun MediaEditCropPanel(
    fineRotation: Float,
    onFineRotationChange: (Float) -> Unit,
    selectedCrop: CropRatio,
    onCropRatioChange: (CropRatio) -> Unit,
    onRotate90: () -> Unit,
    onCancelCrop: () -> Unit,
    onResetCrop: () -> Unit,
    onApplyCrop: () -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxSize(),
        verticalArrangement = Arrangement.SpaceBetween,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // 1. Angle Readout
        Text(
            text = String.format(java.util.Locale.US, "%.1f°", fineRotation),
            style = ArtaTypography.titleSmall.copy(
                color = if (arta.isDark) Color.White else Color.Black,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
            ),
        )

        // 2. Controls row: Aspect ratio cycle | Rotation Ruler | 90° rotate
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            // Aspect ratio cycle button
            IconButton(
                onClick = {
                    val next = when (selectedCrop) {
                        CropRatio.Original -> CropRatio.Square
                        CropRatio.Square -> CropRatio.Portrait
                        CropRatio.Portrait -> CropRatio.Landscape
                        CropRatio.Landscape -> CropRatio.Story
                        CropRatio.Story -> CropRatio.Original
                        else -> CropRatio.Original
                    }
                    onCropRatioChange(next)
                },
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(if (selectedCrop != CropRatio.Original) arta.accent.copy(alpha = 0.2f) else arta.surfaceMuted),
            ) {
                Icon(
                    ArtaIcons.crop,
                    contentDescription = "Aspect: ${selectedCrop.label}",
                    tint = if (selectedCrop != CropRatio.Original) arta.accent else arta.textPrimary,
                    modifier = Modifier.size(19.dp),
                )
            }

            // Ruler Slider
            RotationRuler(
                fineRotation = fineRotation,
                onRotationChange = onFineRotationChange,
                accentColor = arta.accent,
                modifier = Modifier
                    .weight(1f)
                    .height(40.dp)
                    .padding(horizontal = 10.dp),
            )

            // 90 deg rotate button
            IconButton(
                onClick = onRotate90,
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(arta.surfaceMuted),
            ) {
                Icon(
                    ArtaIcons.rotateCw,
                    contentDescription = "Rotate 90°",
                    tint = arta.textPrimary,
                    modifier = Modifier.size(19.dp),
                )
            }
        }

        // 3. Bottom Action Row: Cancel / Reset / Crop Done
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton(onClick = onCancelCrop) {
                Text(
                    "CANCEL",
                    style = ArtaTypography.labelLarge.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.5.sp,
                        color = arta.textHandle,
                    ),
                )
            }

            TextButton(onClick = onResetCrop) {
                Text(
                    "RESET",
                    style = ArtaTypography.labelLarge.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.5.sp,
                        color = arta.textHandle,
                    ),
                )
            }

            TextButton(onClick = onApplyCrop) {
                Text(
                    "CROP",
                    style = ArtaTypography.labelLarge.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = 14.5.sp,
                        color = arta.accent,
                    ),
                )
            }
        }
    }
}

@Composable
internal fun MediaEditFilterPanel(
    selectedFilter: ColorPreset,
    onFilterChange: (ColorPreset) -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Column(modifier.fillMaxSize(), verticalArrangement = Arrangement.Center) {
        Text(
            "Select Color Tone",
            style = ArtaTypography.labelSmall,
            color = arta.textHandle,
            modifier = Modifier.padding(bottom = 8.dp),
        )
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            ColorPreset.values().forEach { filter ->
                val sel = selectedFilter == filter
                FilterChip(
                    selected = sel,
                    onClick = { onFilterChange(filter) },
                    label = { Text(filter.label, fontSize = 12.5.sp, fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal) },
                    shape = RoundedCornerShape(14.dp),
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = arta.accent,
                        selectedLabelColor = Color.White,
                        containerColor = arta.surfaceMuted,
                        labelColor = arta.textPrimary,
                    ),
                )
            }
        }
    }
}

@Composable
internal fun MediaEditDrawPanel(
    brushKind: BrushKind,
    onBrushKindChange: (BrushKind) -> Unit,
    brushColor: Color,
    onBrushColorChange: (Color) -> Unit,
    palette: List<Color>,
    brushWidthDp: Float,
    onBrushWidthChange: (Float) -> Unit,
    canUndo: Boolean,
    onUndo: () -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Column(modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
        // Tool mode & Undo row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                BrushKind.values().forEach { kind ->
                    val sel = brushKind == kind
                    FilterChip(
                        selected = sel,
                        onClick = { onBrushKindChange(kind) },
                        label = { Text(kind.label, fontSize = 11.5.sp, fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal) },
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = arta.accent,
                            selectedLabelColor = Color.White,
                            containerColor = arta.surfaceMuted,
                            labelColor = arta.textPrimary,
                        ),
                    )
                }
            }
            if (canUndo) {
                TextButton(onClick = onUndo) {
                    Text("Undo", color = arta.accent, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                }
            }
        }

        // Color Palette
        if (brushKind != BrushKind.BlurCensor) {
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                palette.forEach { c ->
                    val sel = brushColor == c
                    Box(
                        modifier = Modifier
                            .size(26.dp)
                            .clip(CircleShape)
                            .background(c)
                            .then(if (c == Color.Black) Modifier.border(1.dp, Color.White, CircleShape) else Modifier)
                            .clickable { onBrushColorChange(c) },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (sel) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(if (c == Color.White) Color.Black else Color.White),
                            )
                        }
                    }
                }
            }
        } else {
            Text(
                "Swipe across faces, text, or sensitive parts to blur-censor them.",
                style = ArtaTypography.labelSmall,
                color = arta.textHandle,
            )
        }

        // Width select
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            listOf("Thin" to 4f, "Medium" to 10f, "Thick" to 22f).forEach { (lbl, w) ->
                val sel = brushWidthDp == w
                FilterChip(
                    selected = sel,
                    onClick = { onBrushWidthChange(w) },
                    label = { Text(lbl, fontSize = 11.sp) },
                    shape = RoundedCornerShape(10.dp),
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = arta.accent.copy(alpha = 0.25f),
                        selectedLabelColor = arta.accent,
                        containerColor = arta.surfaceMuted,
                        labelColor = arta.textPrimary,
                    ),
                )
            }
        }
    }
}

@Composable
internal fun MediaEditSpoilerPanel(
    isWholeSpoiler: Boolean,
    onSpoilerChange: (Boolean) -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Column(modifier.fillMaxSize(), verticalArrangement = Arrangement.Center) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(arta.surfaceMuted)
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    "Lock with Shimmering Spoiler Veil",
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.5.sp),
                    color = arta.textPrimary,
                )
                Text(
                    "Conceals photo with shimmering dust particles until tapped by viewer.",
                    style = ArtaTypography.labelSmall,
                    color = arta.textHandle,
                    fontSize = 11.5.sp,
                )
            }
            Switch(
                checked = isWholeSpoiler,
                onCheckedChange = onSpoilerChange,
                colors = SwitchDefaults.colors(
                    checkedThumbColor = Color.White,
                    checkedTrackColor = arta.accent,
                ),
            )
        }
    }
}

@Composable
internal fun MediaEditSizePanel(
    selectedQuality: ResizeQuality,
    onQualityChange: (ResizeQuality) -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Column(modifier.fillMaxSize(), verticalArrangement = Arrangement.Center) {
        Text(
            "Output Quality & Dimensions",
            style = ArtaTypography.labelSmall,
            color = arta.textHandle,
            modifier = Modifier.padding(bottom = 8.dp),
        )
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            ResizeQuality.values().forEach { q ->
                val sel = selectedQuality == q
                FilterChip(
                    selected = sel,
                    onClick = { onQualityChange(q) },
                    label = { Text(q.label, fontSize = 12.sp, fontWeight = if (sel) FontWeight.Bold else FontWeight.Normal) },
                    shape = RoundedCornerShape(14.dp),
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = arta.accent,
                        selectedLabelColor = Color.White,
                        containerColor = arta.surfaceMuted,
                        labelColor = arta.textPrimary,
                    ),
                )
            }
        }
    }
}

@Composable
internal fun MediaEditTabBar(
    activeTab: EditorTab,
    onSelectTab: (EditorTab) -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 8.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(24.dp))
            .background(arta.surfaceMuted)
            .border(1.dp, arta.border, RoundedCornerShape(24.dp))
            .padding(4.dp),
        horizontalArrangement = Arrangement.SpaceAround,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        EditorTab.values().forEach { tab ->
            val sel = activeTab == tab
            Row(
                modifier = Modifier
                    .weight(1f)
                    .height(40.dp)
                    .clip(RoundedCornerShape(20.dp))
                    .background(if (sel) arta.accent else Color.Transparent)
                    .clickable { onSelectTab(tab) },
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
            ) {
                Icon(
                    tab.icon,
                    contentDescription = tab.label,
                    tint = if (sel) Color.White else arta.textHandle,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(Modifier.width(4.dp))
                Text(
                    tab.label,
                    style = ArtaTypography.labelSmall.copy(fontWeight = if (sel) FontWeight.Bold else FontWeight.Medium),
                    color = if (sel) Color.White else arta.textHandle,
                    fontSize = 11.5.sp,
                )
            }
        }
    }
}
