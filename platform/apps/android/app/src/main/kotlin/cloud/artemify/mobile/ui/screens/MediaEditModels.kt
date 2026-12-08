package cloud.artemify.mobile.ui.screens

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import cloud.artemify.mobile.ui.ArtaIcons

enum class CropRatio(val label: String, val ratio: Float?) {
    Original("Original", null),
    Custom("Custom", null),
    Square("1:1", 1f),
    Portrait("4:5", 4f / 5f),
    Standard("3:4", 3f / 4f),
    Wide("4:3", 4f / 3f),
    Story("9:16", 9f / 16f),
    Landscape("16:9", 16f / 9f),
    Cinematic("21:9", 21f / 9f),
}

enum class ColorPreset(val label: String) {
    Normal("Normal"),
    Vivid("Vivid"),
    Warm("Warm"),
    Mono("B&W"),
    Vintage("Vintage"),
    Cool("Cool"),
}

enum class ResizeQuality(val label: String, val maxDimension: Int, val quality: Int) {
    High("1080p · HQ", 1920, 92),
    Medium("720p · Balanced", 1280, 82),
    Small("480p · Fast", 854, 70),
}

enum class BrushKind(val label: String) {
    Pen("Pen"),
    Marker("Marker"),
    BlurCensor("Blur / Censor"),
}

enum class EditorTab(val label: String, val icon: ImageVector) {
    Crop("Crop", ArtaIcons.crop),
    Filter("Filter", ArtaIcons.sparklesFill),
    Draw("Draw", ArtaIcons.pencil),
    Spoiler("Spoiler", ArtaIcons.eye),
    Size("Quality", ArtaIcons.sliders),
}

data class StrokeLine(
    val points: List<Offset>,
    val color: Color,
    val strokeWidth: Float,
    val kind: BrushKind,
)
