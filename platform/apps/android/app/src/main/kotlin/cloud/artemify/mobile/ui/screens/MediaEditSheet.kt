package cloud.artemify.mobile.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.net.Uri
import android.widget.Toast
import androidx.compose.animation.*
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import kotlin.math.absoluteValue

@Composable
fun MediaEditDialog(
    sourceFile: File,
    initialSpoiler: Boolean = false,
    onDismiss: () -> Unit,
    onSaved: (newFile: File, newUri: Uri, isSpoiler: Boolean) -> Unit,
) {
    val context = LocalContext.current
    val arta = LocalArta.current
    val scope = rememberCoroutineScope()

    var activeTab by remember { mutableStateOf(EditorTab.Crop) }

    var rotation by remember { mutableStateOf(0) }
    var fineRotation by remember { mutableFloatStateOf(0f) }
    var flipH by remember { mutableStateOf(false) }
    var selectedCrop by remember { mutableStateOf(CropRatio.Original) }
    var cropLeft by remember { mutableFloatStateOf(0.02f) }
    var cropTop by remember { mutableFloatStateOf(0.02f) }
    var cropRight by remember { mutableFloatStateOf(0.98f) }
    var cropBottom by remember { mutableFloatStateOf(0.98f) }
    var activeCropHandle by remember { mutableStateOf<String?>(null) }
    var selectedFilter by remember { mutableStateOf(ColorPreset.Normal) }
    var selectedQuality by remember { mutableStateOf(ResizeQuality.High) }
    var isWholeSpoiler by remember { mutableStateOf(initialSpoiler) }
    var canvasWidthPx by remember { mutableFloatStateOf(360f) }
    var canvasHeightPx by remember { mutableFloatStateOf(360f) }

    // Drawing state
    var brushKind by remember { mutableStateOf(BrushKind.Pen) }
    val palette = remember {
        listOf(
            Color.White,
            Color.Black,
            Color(0xFFFF3B30), // Red
            Color(0xFFFF9500), // Orange
            Color(0xFFFFCC00), // Yellow
            Color(0xFF34C759), // Green
            Color(0xFF00C7BE), // Teal
            Color(0xFF007AFF), // Blue
            Color(0xFFAF52DE), // Purple
        )
    }
    var brushColor by remember { mutableStateOf(Color(0xFFFF3B30)) }
    var brushWidthDp by remember { mutableStateOf(6f) }
    val strokes = remember { mutableStateListOf<StrokeLine>() }
    var currentPoints by remember { mutableStateOf<List<Offset>>(emptyList()) }

    var isSaving by remember { mutableStateOf(false) }
    var baseBitmap by remember { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(sourceFile) {
        withContext(Dispatchers.IO) {
            runCatching {
                val opts = BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 }
                baseBitmap = BitmapFactory.decodeFile(sourceFile.absolutePath, opts)
            }
        }
    }

    val composeColorFilter = remember(selectedFilter) {
        when (selectedFilter) {
            ColorPreset.Normal -> null
            ColorPreset.Mono -> ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0f) })
            ColorPreset.Vivid -> ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(1.4f) })
            ColorPreset.Warm -> ColorFilter.colorMatrix(
                ColorMatrix(
                    floatArrayOf(
                        1.15f, 0f, 0f, 0f, 15f,
                        0f, 1.05f, 0f, 0f, 8f,
                        0f, 0f, 0.90f, 0f, -10f,
                        0f, 0f, 0f, 1f, 0f,
                    )
                )
            )
            ColorPreset.Vintage -> ColorFilter.colorMatrix(
                ColorMatrix(
                    floatArrayOf(
                        0.9f, 0f, 0f, 0f, 30f,
                        0f, 0.8f, 0f, 0f, 20f,
                        0f, 0f, 0.7f, 0f, 10f,
                        0f, 0f, 0f, 1f, 0f,
                    )
                )
            )
            ColorPreset.Cool -> ColorFilter.colorMatrix(
                ColorMatrix(
                    floatArrayOf(
                        0.9f, 0f, 0f, 0f, 0f,
                        0f, 0.95f, 0f, 0f, 5f,
                        0f, 0f, 1.15f, 0f, 20f,
                        0f, 0f, 0f, 1f, 0f,
                    )
                )
            )
        }
    }

    val rotationAnim by animateFloatAsState(
        targetValue = rotation.toFloat() + fineRotation,
        animationSpec = spring(stiffness = 400f, dampingRatio = 0.82f),
        label = "rotation",
    )
    val flipAnim by animateFloatAsState(
        targetValue = if (flipH) -1f else 1f,
        animationSpec = spring(stiffness = 400f, dampingRatio = 0.82f),
        label = "flip",
    )

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = if (arta.isDark) Color(0xFF09090B) else Color(0xFFF4F4F5),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .systemBarsPadding(),
            ) {
                // Top Header: Cancel, Title, Done
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    TextButton(onClick = onDismiss, enabled = !isSaving) {
                        Text("Cancel", color = arta.textHandle, style = ArtaTypography.bodyMedium)
                    }

                    Text(
                        "Edit Photo",
                        style = ArtaTypography.labelLarge.copy(fontSize = 17.sp, fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                    )

                    Button(
                        onClick = {
                            val bmp = baseBitmap ?: return@Button
                            isSaving = true
                            scope.launch(Dispatchers.IO) {
                                try {
                                    val outFile = processFullEdit(
                                        context = context,
                                        source = bmp,
                                        rotation = rotation,
                                        fineRotation = fineRotation,
                                        flipH = flipH,
                                        cropLeft = cropLeft,
                                        cropTop = cropTop,
                                        cropRight = cropRight,
                                        cropBottom = cropBottom,
                                        filter = selectedFilter,
                                        quality = selectedQuality,
                                        strokes = strokes.toList(),
                                        previewWidthPx = canvasWidthPx,
                                        previewHeightPx = canvasHeightPx,
                                    )
                                    withContext(Dispatchers.Main) {
                                        isSaving = false
                                        onSaved(outFile, Uri.fromFile(outFile), isWholeSpoiler)
                                        Toast.makeText(context, "Saved", Toast.LENGTH_SHORT).show()
                                        onDismiss()
                                    }
                                } catch (err: Exception) {
                                    withContext(Dispatchers.Main) {
                                        isSaving = false
                                        Toast.makeText(context, "Save failed: ${err.message}", Toast.LENGTH_SHORT).show()
                                    }
                                }
                            }
                        },
                        enabled = !isSaving && baseBitmap != null,
                        shape = RoundedCornerShape(20.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = arta.accent, contentColor = Color.White),
                        contentPadding = PaddingValues(horizontal = 18.dp, vertical = 7.dp),
                    ) {
                        if (isSaving) {
                            CircularProgressIndicator(modifier = Modifier.size(16.dp), color = Color.White, strokeWidth = 2.dp)
                        } else {
                            Text("Done", style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold))
                        }
                    }
                }

                // Interactive Preview & Drawing Canvas
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (arta.isDark) Color(0xFF121214) else Color(0xFFE5E5EA))
                        .border(1.dp, arta.border, RoundedCornerShape(16.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    val bmp = baseBitmap
                    if (bmp != null) {
                        val ratioModifier = selectedCrop.ratio?.let { Modifier.aspectRatio(it) } ?: Modifier.fillMaxSize()
                        Box(
                            modifier = Modifier
                                .padding(8.dp)
                                .then(ratioModifier)
                                .clip(RoundedCornerShape(6.dp)),
                            contentAlignment = Alignment.Center,
                        ) {
                            // Base image
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = "Preview",
                                contentScale = ContentScale.Fit,
                                colorFilter = composeColorFilter,
                                modifier = Modifier
                                    .fillMaxSize()
                                    .graphicsLayer {
                                        rotationZ = rotationAnim
                                        scaleX = flipAnim
                                    },
                            )

                            // Crop Overlay Canvas (Matching reference screenshot)
                            if (activeTab == EditorTab.Crop) {
                                androidx.compose.foundation.Canvas(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .pointerInput(Unit) {
                                            detectDragGestures(
                                                onDragStart = { offset ->
                                                    val leftPx = cropLeft * size.width
                                                    val topPx = cropTop * size.height
                                                    val rightPx = cropRight * size.width
                                                    val bottomPx = cropBottom * size.height
                                                    val hitRadius = 40.dp.toPx()

                                                    fun dist(x1: Float, y1: Float, x2: Float, y2: Float): Float {
                                                        val dx = x1 - x2
                                                        val dy = y1 - y2
                                                        return kotlin.math.sqrt(dx * dx + dy * dy)
                                                    }

                                                    activeCropHandle = when {
                                                        dist(offset.x, offset.y, leftPx, topPx) < hitRadius -> "TL"
                                                        dist(offset.x, offset.y, rightPx, topPx) < hitRadius -> "TR"
                                                        dist(offset.x, offset.y, leftPx, bottomPx) < hitRadius -> "BL"
                                                        dist(offset.x, offset.y, rightPx, bottomPx) < hitRadius -> "BR"
                                                        kotlin.math.abs(offset.y - topPx) < hitRadius && offset.x in leftPx..rightPx -> "T"
                                                        kotlin.math.abs(offset.y - bottomPx) < hitRadius && offset.x in leftPx..rightPx -> "B"
                                                        kotlin.math.abs(offset.x - leftPx) < hitRadius && offset.y in topPx..bottomPx -> "L"
                                                        kotlin.math.abs(offset.x - rightPx) < hitRadius && offset.y in topPx..bottomPx -> "R"
                                                        offset.x in leftPx..rightPx && offset.y in topPx..bottomPx -> "PAN"
                                                        else -> null
                                                    }
                                                },
                                                onDrag = { change, dragAmount ->
                                                    change.consume()
                                                    val handle = activeCropHandle ?: return@detectDragGestures
                                                    val dx = dragAmount.x / size.width
                                                    val dy = dragAmount.y / size.height
                                                    val minCrop = 0.08f

                                                    when (handle) {
                                                        "TL" -> {
                                                            cropLeft = (cropLeft + dx).coerceIn(0f, cropRight - minCrop)
                                                            cropTop = (cropTop + dy).coerceIn(0f, cropBottom - minCrop)
                                                        }
                                                        "TR" -> {
                                                            cropRight = (cropRight + dx).coerceIn(cropLeft + minCrop, 1f)
                                                            cropTop = (cropTop + dy).coerceIn(0f, cropBottom - minCrop)
                                                        }
                                                        "BL" -> {
                                                            cropLeft = (cropLeft + dx).coerceIn(0f, cropRight - minCrop)
                                                            cropBottom = (cropBottom + dy).coerceIn(cropTop + minCrop, 1f)
                                                        }
                                                        "BR" -> {
                                                            cropRight = (cropRight + dx).coerceIn(cropLeft + minCrop, 1f)
                                                            cropBottom = (cropBottom + dy).coerceIn(cropTop + minCrop, 1f)
                                                        }
                                                        "T" -> cropTop = (cropTop + dy).coerceIn(0f, cropBottom - minCrop)
                                                        "B" -> cropBottom = (cropBottom + dy).coerceIn(cropTop + minCrop, 1f)
                                                        "L" -> cropLeft = (cropLeft + dx).coerceIn(0f, cropRight - minCrop)
                                                        "R" -> cropRight = (cropRight + dx).coerceIn(cropLeft + minCrop, 1f)
                                                        "PAN" -> {
                                                            val w = cropRight - cropLeft
                                                            val h = cropBottom - cropTop
                                                            val newL = (cropLeft + dx).coerceIn(0f, 1f - w)
                                                            val newT = (cropTop + dy).coerceIn(0f, 1f - h)
                                                            cropLeft = newL
                                                            cropRight = newL + w
                                                            cropTop = newT
                                                            cropBottom = newT + h
                                                        }
                                                    }
                                                },
                                                onDragEnd = { activeCropHandle = null },
                                                onDragCancel = { activeCropHandle = null },
                                            )
                                        },
                                ) {
                                    val leftPx = cropLeft * size.width
                                    val topPx = cropTop * size.height
                                    val rightPx = cropRight * size.width
                                    val bottomPx = cropBottom * size.height
                                    val rectW = (rightPx - leftPx).coerceAtLeast(1f)
                                    val rectH = (bottomPx - topPx).coerceAtLeast(1f)

                                    // 1. Dimmed mask outside crop area
                                    val maskColor = Color(0x99000000)
                                    drawRect(maskColor, topLeft = Offset(0f, 0f), size = Size(size.width, topPx))
                                    drawRect(maskColor, topLeft = Offset(0f, bottomPx), size = Size(size.width, size.height - bottomPx))
                                    drawRect(maskColor, topLeft = Offset(0f, topPx), size = Size(leftPx, rectH))
                                    drawRect(maskColor, topLeft = Offset(rightPx, topPx), size = Size(size.width - rightPx, rectH))

                                    // 2. Thin 1dp white border around crop area
                                    drawRect(
                                        color = Color.White.copy(alpha = 0.85f),
                                        topLeft = Offset(leftPx, topPx),
                                        size = Size(rectW, rectH),
                                        style = Stroke(width = 1.dp.toPx()),
                                    )

                                    // 3. Rule of thirds grid lines
                                    val thirdW = rectW / 3f
                                    val thirdH = rectH / 3f
                                    val gridColor = Color.White.copy(alpha = 0.35f)
                                    val gridStrokeWidth = 1.dp.toPx()
                                    drawLine(gridColor, Offset(leftPx + thirdW, topPx), Offset(leftPx + thirdW, bottomPx), strokeWidth = gridStrokeWidth)
                                    drawLine(gridColor, Offset(leftPx + 2 * thirdW, topPx), Offset(leftPx + 2 * thirdW, bottomPx), strokeWidth = gridStrokeWidth)
                                    drawLine(gridColor, Offset(leftPx, topPx + thirdH), Offset(rightPx, topPx + thirdH), strokeWidth = gridStrokeWidth)
                                    drawLine(gridColor, Offset(leftPx, topPx + 2 * thirdH), Offset(rightPx, topPx + 2 * thirdH), strokeWidth = gridStrokeWidth)

                                    // 4. Thick white L-shaped corner brackets (like reference photo)
                                    val cornerLen = 22.dp.toPx()
                                    val cornerThick = 3.5.dp.toPx()
                                    val cornerColor = Color.White

                                    // Top-Left
                                    drawLine(cornerColor, Offset(leftPx, topPx + cornerLen), Offset(leftPx, topPx), strokeWidth = cornerThick, cap = StrokeCap.Square)
                                    drawLine(cornerColor, Offset(leftPx, topPx), Offset(leftPx + cornerLen, topPx), strokeWidth = cornerThick, cap = StrokeCap.Square)

                                    // Top-Right
                                    drawLine(cornerColor, Offset(rightPx - cornerLen, topPx), Offset(rightPx, topPx), strokeWidth = cornerThick, cap = StrokeCap.Square)
                                    drawLine(cornerColor, Offset(rightPx, topPx), Offset(rightPx, topPx + cornerLen), strokeWidth = cornerThick, cap = StrokeCap.Square)

                                    // Bottom-Left
                                    drawLine(cornerColor, Offset(leftPx, bottomPx - cornerLen), Offset(leftPx, bottomPx), strokeWidth = cornerThick, cap = StrokeCap.Square)
                                    drawLine(cornerColor, Offset(leftPx, bottomPx), Offset(leftPx + cornerLen, bottomPx), strokeWidth = cornerThick, cap = StrokeCap.Square)

                                    // Bottom-Right
                                    drawLine(cornerColor, Offset(rightPx - cornerLen, bottomPx), Offset(rightPx, bottomPx), strokeWidth = cornerThick, cap = StrokeCap.Square)
                                    drawLine(cornerColor, Offset(rightPx, bottomPx), Offset(rightPx, bottomPx - cornerLen), strokeWidth = cornerThick, cap = StrokeCap.Square)
                                }
                            }

                            // Drawing Overlay Canvas
                            androidx.compose.foundation.Canvas(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .onSizeChanged { size ->
                                        if (size.width > 0 && size.height > 0) {
                                            canvasWidthPx = size.width.toFloat()
                                            canvasHeightPx = size.height.toFloat()
                                        }
                                    }
                                    .pointerInput(activeTab) {
                                        if (activeTab == EditorTab.Draw) {
                                            detectDragGestures(
                                                onDragStart = { offset ->
                                                    currentPoints = listOf(offset)
                                                },
                                                onDrag = { change, _ ->
                                                    change.consume()
                                                    currentPoints = currentPoints + change.position
                                                },
                                                onDragEnd = {
                                                    if (currentPoints.isNotEmpty()) {
                                                        strokes.add(
                                                            StrokeLine(
                                                                points = currentPoints,
                                                                color = brushColor,
                                                                strokeWidth = brushWidthDp,
                                                                kind = brushKind,
                                                            )
                                                        )
                                                        currentPoints = emptyList()
                                                    }
                                                },
                                                onDragCancel = {
                                                    currentPoints = emptyList()
                                                },
                                            )
                                        }
                                    },
                            ) {
                                // Draw saved strokes
                                for (stroke in strokes) {
                                    drawStrokeLine(stroke)
                                }
                                // Draw active in-progress stroke
                                if (currentPoints.size > 1) {
                                    drawStrokeLine(
                                        StrokeLine(
                                            points = currentPoints,
                                            color = brushColor,
                                            strokeWidth = brushWidthDp,
                                            kind = brushKind,
                                        )
                                    )
                                }
                            }

                            // If Spoiler is enabled, show badge over preview
                            if (isWholeSpoiler) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopEnd)
                                        .padding(8.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(Color(0xCC000000))
                                        .padding(horizontal = 8.dp, vertical = 4.dp),
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(ArtaIcons.sparklesFill, null, tint = Color.White, modifier = Modifier.size(12.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Spoiler Veil Active", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    } else {
                        CircularProgressIndicator(color = arta.accent)
                    }
                }

                // Sub-Settings Tool Panel
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(148.dp)
                        .padding(horizontal = 14.dp, vertical = 2.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    when (activeTab) {
                        EditorTab.Crop -> {
                            MediaEditCropPanel(
                                fineRotation = fineRotation,
                                onFineRotationChange = { fineRotation = it },
                                selectedCrop = selectedCrop,
                                onCropRatioChange = { newCrop ->
                                    selectedCrop = newCrop
                                    val r = newCrop.ratio
                                    if (r != null) {
                                        val curW = cropRight - cropLeft
                                        val curH = cropBottom - cropTop
                                        val curAspect = curW / curH
                                        if (curAspect > r) {
                                            val newW = curH * r
                                            val diff = (curW - newW) / 2f
                                            cropLeft = (cropLeft + diff).coerceAtLeast(0f)
                                            cropRight = (cropRight - diff).coerceAtMost(1f)
                                        } else {
                                            val newH = curW / r
                                            val diff = (curH - newH) / 2f
                                            cropTop = (cropTop + diff).coerceAtLeast(0f)
                                            cropBottom = (cropBottom - diff).coerceAtMost(1f)
                                        }
                                    }
                                },
                                onRotate90 = { rotation = (rotation + 90) % 360 },
                                onCancelCrop = onDismiss,
                                onResetCrop = {
                                    rotation = 0
                                    fineRotation = 0f
                                    flipH = false
                                    cropLeft = 0.02f
                                    cropTop = 0.02f
                                    cropRight = 0.98f
                                    cropBottom = 0.98f
                                    selectedCrop = CropRatio.Original
                                },
                                onApplyCrop = {
                                    val bmp = baseBitmap ?: return@MediaEditCropPanel
                                    isSaving = true
                                    scope.launch(Dispatchers.IO) {
                                        try {
                                            val outFile = processFullEdit(
                                                context = context,
                                                source = bmp,
                                                rotation = rotation,
                                                fineRotation = fineRotation,
                                                flipH = flipH,
                                                cropLeft = cropLeft,
                                                cropTop = cropTop,
                                                cropRight = cropRight,
                                                cropBottom = cropBottom,
                                                filter = selectedFilter,
                                                quality = selectedQuality,
                                                strokes = strokes.toList(),
                                                previewWidthPx = canvasWidthPx,
                                                previewHeightPx = canvasHeightPx,
                                            )
                                            withContext(Dispatchers.Main) {
                                                isSaving = false
                                                onSaved(outFile, Uri.fromFile(outFile), isWholeSpoiler)
                                                Toast.makeText(context, "Saved", Toast.LENGTH_SHORT).show()
                                                onDismiss()
                                            }
                                        } catch (err: Exception) {
                                            withContext(Dispatchers.Main) {
                                                isSaving = false
                                                Toast.makeText(context, "Save failed: ${err.message}", Toast.LENGTH_SHORT).show()
                                            }
                                        }
                                    }
                                },
                                arta = arta,
                            )
                        }

                        EditorTab.Filter -> {
                            MediaEditFilterPanel(
                                selectedFilter = selectedFilter,
                                onFilterChange = { selectedFilter = it },
                                arta = arta,
                            )
                        }

                        EditorTab.Draw -> {
                            MediaEditDrawPanel(
                                brushKind = brushKind,
                                onBrushKindChange = { brushKind = it },
                                brushColor = brushColor,
                                onBrushColorChange = { brushColor = it },
                                palette = palette,
                                brushWidthDp = brushWidthDp,
                                onBrushWidthChange = { brushWidthDp = it },
                                canUndo = strokes.isNotEmpty(),
                                onUndo = { strokes.removeAt(strokes.lastIndex) },
                                arta = arta,
                            )
                        }

                        EditorTab.Spoiler -> {
                            MediaEditSpoilerPanel(
                                isWholeSpoiler = isWholeSpoiler,
                                onSpoilerChange = { isWholeSpoiler = it },
                                arta = arta,
                            )
                        }

                        EditorTab.Size -> {
                            MediaEditSizePanel(
                                selectedQuality = selectedQuality,
                                onQualityChange = { selectedQuality = it },
                                arta = arta,
                            )
                        }
                    }
                }

                // Bottom Tab Bar: Crop, Filter, Draw, Spoiler, Size
                MediaEditTabBar(
                    activeTab = activeTab,
                    onSelectTab = { activeTab = it },
                    arta = arta,
                )
            }
        }
    }
}

