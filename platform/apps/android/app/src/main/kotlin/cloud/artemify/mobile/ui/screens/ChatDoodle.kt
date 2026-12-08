package cloud.artemify.mobile.ui

import android.graphics.BitmapFactory
import android.graphics.Paint
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.GestureTrace
import java.util.concurrent.ConcurrentHashMap

@Composable
internal fun rememberDoodleTile(dark: Boolean): ImageBitmap {
    // Decode once per process — every later entry is a cache hit.
    doodleTiles[dark]?.let { return it }
    val context = LocalContext.current
    val t0 = android.os.SystemClock.uptimeMillis()
    val tile = (runCatching {
        val assetName = if (dark) "doodle_dark.webp" else "doodle_light.webp"
        val stream = runCatching { context.assets.open(assetName) }.getOrNull()
            ?: context.assets.open(if (dark) "doodle_dark.png" else "doodle_light.png")
        BitmapFactory.decodeStream(stream)
    }.getOrNull()?.asImageBitmap() ?: ImageBitmap(4, 4))
    if (tile.width > 1) {
        doodleTiles[dark] = tile
        cloud.artemify.mobile.ui.GestureTrace.log(
            "doodle decode=" + (android.os.SystemClock.uptimeMillis() - t0) + "ms",
        )
    }
    return tile
}

internal val doodleTiles = java.util.concurrent.ConcurrentHashMap<Boolean, ImageBitmap>()

/**
 * Web wallpaper parity: the doodle sheet is squeezed to a 512px-wide tile and
 * repeated from center/top over the theme base (telegram.css mask params).
 */
private data class DoodlePaintKey(
    val tile: ImageBitmap,
    val tintArgb: Int,
)

/**
 * One reusable Paint + BitmapShader per tile, density, and tint. The wallpaper is
 * re-drawn every frame while the palette crossfades; allocating a shader,
 * matrix and paint per draw was the hitch on every light/dark switch.
 * ThreadLocal keeps the single-threaded draw pipeline honest.
 */
private class DoodlePaint(
    val paint: android.graphics.Paint,
    val density: Float,
)

private val doodlePaints = ThreadLocal.withInitial {
    java.util.HashMap<DoodlePaintKey, DoodlePaint>()
}

private fun doodlePaint(tile: ImageBitmap, density: Density, tint: Color?): android.graphics.Paint {
    val cache = doodlePaints.get()!!
    val zoom = density.density
    val tintArgb = tint?.toArgb() ?: 0
    val key = DoodlePaintKey(tile, tintArgb)
    cache[key]?.let { if (it.density == zoom) return it.paint }
    val shader = android.graphics.BitmapShader(
        tile.asAndroidBitmap(),
        android.graphics.Shader.TileMode.REPEAT,
        android.graphics.Shader.TileMode.REPEAT,
    )
    val matrix = android.graphics.Matrix()
    val scale = with(density) { 512.dp.toPx() } / tile.width
    matrix.setScale(scale, scale)
    shader.setLocalMatrix(matrix)
    val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
        this.shader = shader
        if (tint != null && tintArgb != 0) {
            this.colorFilter = android.graphics.PorterDuffColorFilter(
                tintArgb,
                android.graphics.PorterDuff.Mode.SRC_IN,
            )
        }
    }
    cache[key] = DoodlePaint(paint, zoom)
    return paint
}

internal fun DrawScope.drawDoodleTile(
    base: Color,
    tile: ImageBitmap,
    tint: Color? = null,
    enabled: Boolean = true,
) {
    drawRect(base)
    if (!enabled || tile.width <= 1) return
    val paint = doodlePaint(tile, this, tint)
    drawIntoCanvas { canvas ->
        canvas.nativeCanvas.drawRect(0f, 0f, size.width, size.height, paint)
    }
}

















