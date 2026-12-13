package cloud.artemify.mobile.ui.screens

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import androidx.compose.ui.graphics.toArgb
import java.io.File
import java.io.FileOutputStream

internal fun processFullEdit(
    context: Context,
    source: Bitmap,
    rotation: Int,
    fineRotation: Float = 0f,
    flipH: Boolean,
    cropLeft: Float = 0f,
    cropTop: Float = 0f,
    cropRight: Float = 1f,
    cropBottom: Float = 1f,
    filter: ColorPreset,
    quality: ResizeQuality,
    strokes: List<StrokeLine>,
    previewWidthPx: Float = 360f,
    previewHeightPx: Float = 360f,
): File {
    // 1. First Rotate & Flip
    val totalRotation = rotation.toFloat() + fineRotation
    val matrix = Matrix()
    if (flipH) {
        matrix.postScale(-1f, 1f, source.width / 2f, source.height / 2f)
    }
    if (totalRotation != 0f) {
        matrix.postRotate(totalRotation, source.width / 2f, source.height / 2f)
    }
    val rotated = if (totalRotation != 0f || flipH) {
        Bitmap.createBitmap(source, 0, 0, source.width, source.height, matrix, true)
    } else {
        source
    }

    // 2. Crop according to cropLeft, cropTop, cropRight, cropBottom
    val cl = cropLeft.coerceIn(0f, 0.95f)
    val ct = cropTop.coerceIn(0f, 0.95f)
    val cr = cropRight.coerceIn(cl + 0.05f, 1f)
    val cb = cropBottom.coerceIn(ct + 0.05f, 1f)

    val startX = (cl * rotated.width).toInt().coerceIn(0, rotated.width - 1)
    val startY = (ct * rotated.height).toInt().coerceIn(0, rotated.height - 1)
    val cropW = ((cr - cl) * rotated.width).toInt().coerceIn(1, rotated.width - startX)
    val cropH = ((cb - ct) * rotated.height).toInt().coerceIn(1, rotated.height - startY)

    val cropped = if (startX > 0 || startY > 0 || cropW < rotated.width || cropH < rotated.height) {
        Bitmap.createBitmap(rotated, startX, startY, cropW, cropH)
    } else {
        rotated
    }

    // 3. Resize based on quality
    val maxDim = quality.maxDimension
    val curMax = maxOf(cropped.width, cropped.height)
    val resizeMatrix = Matrix()
    if (curMax > maxDim) {
        val scale = maxDim.toFloat() / curMax.toFloat()
        resizeMatrix.postScale(scale, scale)
    }
    val transformed = if (curMax > maxDim) {
        Bitmap.createBitmap(cropped, 0, 0, cropped.width, cropped.height, resizeMatrix, true)
    } else {
        cropped
    }

    // 4. Color Filters
    val filtered = when (filter) {
        ColorPreset.Normal -> transformed
        ColorPreset.Mono -> {
            val out = Bitmap.createBitmap(transformed.width, transformed.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            val paint = Paint()
            val cm = android.graphics.ColorMatrix().apply { setSaturation(0f) }
            paint.colorFilter = android.graphics.ColorMatrixColorFilter(cm)
            canvas.drawBitmap(transformed, 0f, 0f, paint)
            out
        }
        ColorPreset.Vivid -> {
            val out = Bitmap.createBitmap(transformed.width, transformed.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            val paint = Paint()
            val cm = android.graphics.ColorMatrix().apply { setSaturation(1.4f) }
            paint.colorFilter = android.graphics.ColorMatrixColorFilter(cm)
            canvas.drawBitmap(transformed, 0f, 0f, paint)
            out
        }
        ColorPreset.Warm -> {
            val out = Bitmap.createBitmap(transformed.width, transformed.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            val paint = Paint()
            val cm = android.graphics.ColorMatrix(
                floatArrayOf(
                    1.15f, 0f, 0f, 0f, 15f,
                    0f, 1.05f, 0f, 0f, 8f,
                    0f, 0f, 0.90f, 0f, -10f,
                    0f, 0f, 0f, 1f, 0f,
                )
            )
            paint.colorFilter = android.graphics.ColorMatrixColorFilter(cm)
            canvas.drawBitmap(transformed, 0f, 0f, paint)
            out
        }
        ColorPreset.Vintage -> {
            val out = Bitmap.createBitmap(transformed.width, transformed.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            val paint = Paint()
            val cm = android.graphics.ColorMatrix(
                floatArrayOf(
                    0.9f, 0f, 0f, 0f, 30f,
                    0f, 0.8f, 0f, 0f, 20f,
                    0f, 0f, 0.7f, 0f, 10f,
                    0f, 0f, 0f, 1f, 0f,
                )
            )
            paint.colorFilter = android.graphics.ColorMatrixColorFilter(cm)
            canvas.drawBitmap(transformed, 0f, 0f, paint)
            out
        }
        ColorPreset.Cool -> {
            val out = Bitmap.createBitmap(transformed.width, transformed.height, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(out)
            val paint = Paint()
            val cm = android.graphics.ColorMatrix(
                floatArrayOf(
                    0.9f, 0f, 0f, 0f, 0f,
                    0f, 0.95f, 0f, 0f, 5f,
                    0f, 0f, 1.15f, 0f, 20f,
                    0f, 0f, 0f, 1f, 0f,
                )
            )
            paint.colorFilter = android.graphics.ColorMatrixColorFilter(cm)
            canvas.drawBitmap(transformed, 0f, 0f, paint)
            out
        }
    }

    // 5. Draw Strokes onto Bitmap
    val finalBitmap = if (strokes.isNotEmpty()) {
        val out = filtered.copy(Bitmap.Config.ARGB_8888, true)
        val canvas = Canvas(out)
        val p = Paint().apply {
            isAntiAlias = true
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }

        val safePreviewW = previewWidthPx.coerceAtLeast(1f)
        val safePreviewH = previewHeightPx.coerceAtLeast(1f)
        val fitScale = minOf(safePreviewW / rotated.width.coerceAtLeast(1), safePreviewH / rotated.height.coerceAtLeast(1))
        val dispW = rotated.width * fitScale
        val dispH = rotated.height * fitScale
        val offsetX = (safePreviewW - dispW) / 2f
        val offsetY = (safePreviewH - dispH) / 2f
        val scaleX = out.width.toFloat() / cropped.width.coerceAtLeast(1)
        val scaleY = out.height.toFloat() / cropped.height.coerceAtLeast(1)
        fun mapPointX(px: Float): Float = (((px - offsetX) / fitScale) - startX) * scaleX
        fun mapPointY(py: Float): Float = (((py - offsetY) / fitScale) - startY) * scaleY
        for (st in strokes) {
            if (st.points.size < 2) continue
            val path = Path()
            path.moveTo(mapPointX(st.points[0].x), mapPointY(st.points[0].y))
            for (i in 1 until st.points.size) {
                path.lineTo(mapPointX(st.points[i].x), mapPointY(st.points[i].y))
            }
            when (st.kind) {
                BrushKind.Pen -> {
                    p.color = st.color.toArgb()
                    p.alpha = 255
                    p.strokeWidth = st.strokeWidth * (out.width / 240f).coerceAtLeast(2f)
                }
                BrushKind.Marker -> {
                    p.color = st.color.toArgb()
                    p.alpha = 110
                    p.strokeWidth = st.strokeWidth * 2.2f * (out.width / 240f).coerceAtLeast(3f)
                }
                BrushKind.BlurCensor -> {
                    p.color = android.graphics.Color.BLACK
                    p.alpha = 240
                    p.strokeWidth = st.strokeWidth * 2.5f * (out.width / 240f).coerceAtLeast(4f)
                }
            }
            canvas.drawPath(path, p)
        }
        out
    } else {
        filtered
    }

    // 6. Output to cache JPEG
    val outFile = File(context.cacheDir, "edited_${System.currentTimeMillis()}.jpg")
    FileOutputStream(outFile).use { fos ->
        finalBitmap.compress(Bitmap.CompressFormat.JPEG, quality.quality, fos)
    }
    return outFile
}
