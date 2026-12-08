package cloud.artemify.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.PathBuilder
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Icon set — stroke glyphs ported 1:1 from the web registry (icons.tsx),
 * 24 viewBox, 1.8 stroke width. The Phosphor 256px pairs used by the web
 * bottom nav are represented by the *Fill variants below.
 */

private inline fun strokeVector(
    name: String,
    width: Dp = 24.dp,
    block: PathBuilder.() -> Unit,
): ImageVector = androidx.compose.ui.graphics.vector.ImageVector.Builder(
    name = name,
    defaultWidth = width,
    defaultHeight = width,
    viewportWidth = 24f,
    viewportHeight = 24f,
).path(
    stroke = SolidColor(Color(0xFF000000)), strokeLineWidth = 1.8f, strokeAlpha = 1f,
    strokeLineCap = StrokeCap.Round,
    strokeLineJoin = StrokeJoin.Round,
    fill = null,
    pathBuilder = block,
).build()

object ArtaIcons {
    val home: ImageVector = strokeVector("home") {
        moveTo(3f, 10.5f)
        lineTo(12f, 3f)
        lineTo(21f, 10.5f)
        lineTo(21f, 20f)
        lineTo(14.5f, 20f)
        lineTo(14.5f, 13.5f)
        lineTo(9.5f, 13.5f)
        lineTo(9.5f, 20f)
        lineTo(3f, 20f)
        close()
    }
    val homeFill: ImageVector = fillVector("homeFill") {
        moveTo(3f, 10.5f)
        lineTo(12f, 3f)
        lineTo(21f, 10.5f)
        lineTo(21f, 20f)
        lineTo(14.5f, 20f)
        lineTo(14.5f, 13.5f)
        lineTo(9.5f, 13.5f)
        lineTo(9.5f, 20f)
        lineTo(3f, 20f)
        close()
    }
    val search: ImageVector = strokeVector("search") {
        moveTo(10.5f, 3.5f)
        curveTo(6.4f, 3.5f, 3f, 6.9f, 3f, 11f)
        curveTo(3f, 15.1f, 6.4f, 18.5f, 10.5f, 18.5f)
        curveTo(12.2f, 18.5f, 13.8f, 17.9f, 15f, 16.9f)
        lineTo(20.5f, 22.4f)
        moveTo(10.5f, 3.5f)
        close()
        moveTo(18f, 11f)
        curveTo(18f, 15.1f, 14.6f, 18.5f, 10.5f, 18.5f)
    }
    val heart: ImageVector = strokeVector("heart") {
        moveTo(12f, 20.5f)
        curveTo(12f, 20.5f, 3.5f, 15.2f, 3.5f, 9.4f)
        curveTo(3.5f, 6.4f, 5.9f, 4f, 8.9f, 4f)
        curveTo(10.2f, 4f, 11.3f, 4.6f, 12f, 5.5f)
        curveTo(12.7f, 4.6f, 13.8f, 4f, 15.1f, 4f)
        curveTo(18.1f, 4f, 20.5f, 6.4f, 20.5f, 9.4f)
        curveTo(20.5f, 15.2f, 12f, 20.5f, 12f, 20.5f)
        close()
    }
    val heartFill: ImageVector = fillVector("heartFill") {
        moveTo(12f, 20.5f)
        curveTo(12f, 20.5f, 3.5f, 15.2f, 3.5f, 9.4f)
        curveTo(3.5f, 6.4f, 5.9f, 4f, 8.9f, 4f)
        curveTo(10.2f, 4f, 11.3f, 4.6f, 12f, 5.5f)
        curveTo(12.7f, 4.6f, 13.8f, 4f, 15.1f, 4f)
        curveTo(18.1f, 4f, 20.5f, 6.4f, 20.5f, 9.4f)
        curveTo(20.5f, 15.2f, 12f, 20.5f, 12f, 20.5f)
        close()
    }
    val bookmark: ImageVector = strokeVector("bookmark") {
        moveTo(6f, 3.5f)
        lineTo(18f, 3.5f)
        lineTo(18f, 20.5f)
        lineTo(12f, 16f)
        lineTo(6f, 20.5f)
        close()
    }
    val bookmarkFill: ImageVector = fillVector("bookmarkFill") {
        moveTo(6f, 3.5f)
        lineTo(18f, 3.5f)
        lineTo(18f, 20.5f)
        lineTo(12f, 16f)
        lineTo(6f, 20.5f)
        close()
    }
    val copy: ImageVector = strokeVector("copy") {
        moveTo(11f, 9f)
        lineTo(20f, 9f)
        quadTo(22f, 9f, 22f, 11f)
        lineTo(22f, 20f)
        quadTo(22f, 22f, 20f, 22f)
        lineTo(11f, 22f)
        quadTo(9f, 22f, 9f, 20f)
        lineTo(9f, 11f)
        quadTo(9f, 9f, 11f, 9f)
        close()
        moveTo(5f, 15f)
        lineTo(4f, 15f)
        quadTo(2f, 15f, 2f, 13f)
        lineTo(2f, 4f)
        quadTo(2f, 2f, 4f, 2f)
        lineTo(13f, 2f)
        quadTo(15f, 2f, 15f, 4f)
        lineTo(15f, 5f)
    }
    val share: ImageVector = strokeVector("share") {
        moveTo(12f, 3f)
        lineTo(12f, 15f)
        moveTo(12f, 3f)
        lineTo(7f, 8f)
        moveTo(12f, 3f)
        lineTo(17f, 8f)
        moveTo(5f, 12f)
        lineTo(5f, 21f)
        lineTo(19f, 21f)
        lineTo(19f, 12f)
    }
    val share2: ImageVector = strokeVector("share2") {
        // Lucide "share-2" — three connected nodes.
        // Node 1: (18, 5) r=3
        moveTo(21f, 5f)
        curveTo(21f, 6.66f, 19.66f, 8f, 18f, 8f)
        curveTo(16.34f, 8f, 15f, 6.66f, 15f, 5f)
        curveTo(15f, 3.34f, 16.34f, 2f, 18f, 2f)
        curveTo(19.66f, 2f, 21f, 3.34f, 21f, 5f)
        close()
        // Node 2: (6, 12) r=3
        moveTo(9f, 12f)
        curveTo(9f, 13.66f, 7.66f, 15f, 6f, 15f)
        curveTo(4.34f, 15f, 3f, 13.66f, 3f, 12f)
        curveTo(3f, 10.34f, 4.34f, 9f, 6f, 9f)
        curveTo(7.66f, 9f, 9f, 10.34f, 9f, 12f)
        close()
        // Node 3: (18, 19) r=3
        moveTo(21f, 19f)
        curveTo(21f, 20.66f, 19.66f, 22f, 18f, 22f)
        curveTo(16.34f, 22f, 15f, 20.66f, 15f, 19f)
        curveTo(15f, 17.34f, 16.34f, 16f, 18f, 16f)
        curveTo(19.66f, 16f, 21f, 17.34f, 21f, 19f)
        close()
        // Connectors
        moveTo(8.59f, 13.51f)
        lineTo(15.42f, 17.49f)
        moveTo(15.41f, 6.51f)
        lineTo(8.59f, 10.49f)
    }
    val link: ImageVector = strokeVector("link") {
        // Lucide "link" — interlocking chain loops
        moveTo(10f, 13f)
        curveTo(10.45f, 13.57f, 11.04f, 14.03f, 11.72f, 14.33f)
        curveTo(12.4f, 14.63f, 13.14f, 14.77f, 13.88f, 14.74f)
        curveTo(14.62f, 14.71f, 15.35f, 14.51f, 16f, 14.16f)
        curveTo(16.65f, 13.81f, 17.21f, 13.31f, 17.62f, 12.7f)
        lineTo(20.5f, 9.82f)
        curveTo(21.45f, 8.84f, 21.98f, 7.52f, 21.98f, 6.16f)
        curveTo(21.98f, 4.79f, 21.45f, 3.47f, 20.5f, 2.5f)
        curveTo(19.53f, 1.54f, 18.21f, 1f, 16.84f, 1f)
        curveTo(15.48f, 1f, 14.16f, 1.54f, 13.18f, 2.5f)
        lineTo(11.35f, 4.33f)
        moveTo(14f, 11f)
        curveTo(13.55f, 10.43f, 12.96f, 9.97f, 12.28f, 9.67f)
        curveTo(11.6f, 9.37f, 10.86f, 9.23f, 10.12f, 9.26f)
        curveTo(9.38f, 9.29f, 8.65f, 9.49f, 8f, 9.84f)
        curveTo(7.35f, 10.19f, 6.79f, 10.69f, 6.38f, 11.3f)
        lineTo(3.5f, 14.18f)
        curveTo(2.55f, 15.16f, 2.02f, 16.48f, 2.02f, 17.84f)
        curveTo(2.02f, 19.21f, 2.55f, 20.53f, 3.5f, 21.5f)
        curveTo(4.47f, 22.46f, 5.79f, 23f, 7.16f, 23f)
        curveTo(8.52f, 23f, 9.84f, 22.46f, 10.82f, 21.5f)
        lineTo(12.65f, 19.67f)
    }
    val edit3: ImageVector = strokeVector("edit3") {
        moveTo(12f, 20f)
        lineTo(20f, 20f)
        moveTo(16.5f, 3.5f)
        curveTo(17.33f, 2.67f, 18.67f, 2.67f, 19.5f, 3.5f)
        curveTo(20.33f, 4.33f, 20.33f, 5.67f, 19.5f, 6.5f)
        lineTo(7f, 19f)
        lineTo(3f, 20f)
        lineTo(4f, 16f)
        close()
    }
    val rosetteDiscountCheck: ImageVector by lazy {
        val pathStr = "M12.01 2.011a3.2 3.2 0 0 1 2.113 .797l.154 .145l.698 .698a1.2 1.2 0 0 0 .71 .341l.135 .008h1a3.2 3.2 0 0 1 3.195 3.018l.005 .182v1c0 .27 .092 .533 .258 .743l.09 .1l.697 .698a3.2 3.2 0 0 1 .147 4.382l-.145 .154l-.698 .698a1.2 1.2 0 0 0 -.341 .71l-.008 .135v1a3.2 3.2 0 0 1 -3.018 3.195l-.182 .005h-1a1.2 1.2 0 0 0 -.743 .258l-.1 .09l-.698 .697a3.2 3.2 0 0 1 -4.382 .147l-.154 -.145l-.698 -.698a1.2 1.2 0 0 0 -.71 -.341l-.135 -.008h-1a3.2 3.2 0 0 1 -3.195 -3.018l-.005 -.182v-1a1.2 1.2 0 0 0 -.258 -.743l-.09 -.1l-.697 -.698a3.2 3.2 0 0 1 -.147 -4.382l.145 -.154l.698 -.698a1.2 1.2 0 0 0 .341 -.71l.008 -.135v-1l.005 -.182a3.2 3.2 0 0 1 3.013 -3.013l.182 -.005h1a1.2 1.2 0 0 0 .743 -.258l.1 -.09l.698 -.697a3.2 3.2 0 0 1 2.269 -.944zm3.697 7.282a1 1 0 0 0 -1.414 0l-3.293 3.292l-1.293 -1.292l-.094 -.083a1 1 0 0 0 -1.32 1.497l2 2l.094 .083a1 1 0 0 0 1.32 -.083l4 -4l.083 -.094a1 1 0 0 0 -.083 -1.32z"
        ImageVector.Builder(
            name = "rosetteDiscountCheck",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            pathFillType = PathFillType.EvenOdd,
            fill = SolidColor(Color.Black),
        ).build()
    }
    val store: ImageVector by lazy {
        val pathStr = "M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5 M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244 M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"
        ImageVector.Builder(
            name = "store",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 1.8f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val sticker: ImageVector by lazy {
        val pathStr = "M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z M15 3v5a1 1 0 0 0 1 1h5 M8 13h.01 M16 13h.01 M10 16s.8 1 2 1c1.3 0 2-1 2-1"
        ImageVector.Builder(
            name = "sticker",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val article: ImageVector by lazy {
        val pathStr = "M15 18h-5 M18 14h-8 M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2 M11 6h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"
        ImageVector.Builder(
            name = "article",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val checklist: ImageVector by lazy {
        val pathStr = "M16 5H3 M16 12H3 M11 19H3 M15 18l2 2 4-4"
        ImageVector.Builder(
            name = "checklist",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val poll: ImageVector by lazy {
        val pathStr = "M9 12l2 2 4-4 M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z M22 19H2"
        ImageVector.Builder(
            name = "poll",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val camera: ImageVector by lazy {
        val pathStr = "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z M12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
        ImageVector.Builder(
            name = "camera",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val locationPin: ImageVector by lazy {
        val pathStr = "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0 M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
        ImageVector.Builder(
            name = "locationPin",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val cartPlus: ImageVector by lazy {
        val pathStr = "M16 5h6 M19 2v6 M2.05 2.05l1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18 M4.564 5H12 M6.25 14h12.712a2 2 0 0 0 1.991-1.57l.172-1.041 M18 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4z M8 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"
        ImageVector.Builder(
            name = "cartPlus",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            stroke = SolidColor(Color.Black),
            strokeLineWidth = 2f,
            strokeLineCap = StrokeCap.Round,
            strokeLineJoin = StrokeJoin.Round,
        ).build()
    }
    val photoImg: ImageVector = strokeVector("photoImg") {
        moveTo(4.5f, 4.8f)
        lineTo(19.5f, 4.8f)
        lineTo(19.5f, 19.2f)
        lineTo(4.5f, 19.2f)
        close()
        moveTo(4.5f, 15.4f)
        lineTo(9.6f, 10.6f)
        lineTo(13f, 13.9f)
        lineTo(15.6f, 11.5f)
        lineTo(19.5f, 15.2f)
        moveTo(15.55f, 8.35f)
        lineTo(15.65f, 8.45f)
    }
    val comment: ImageVector = strokeVector("comment") {
        moveTo(21f, 12f)
        curveTo(21f, 16.4f, 16.9f, 20f, 11.8f, 20f)
        curveTo(10.6f, 20f, 9.4f, 19.8f, 8.4f, 19.4f)
        lineTo(3.5f, 20.6f)
        lineTo(5f, 16.5f)
        curveTo(3.9f, 15.2f, 3.2f, 13.6f, 3.2f, 12f)
        curveTo(3.2f, 7.6f, 7.2f, 4f, 11.8f, 4f)
        curveTo(16.9f, 4f, 21f, 7.6f, 21f, 12f)
        close()
    }
    val sun: ImageVector = strokeVector("sun") {
        // Full circle drawn from two half-arcs (12,8) -> (12,16) -> back.
        moveTo(12f, 8f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 12f, 16f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 12f, 8f)
        close()
        // 8 rays, symmetric, matching the Lucide sun silhouette.
        moveTo(12f, 2f)
        lineTo(12f, 4.2f)
        moveTo(12f, 19.8f)
        lineTo(12f, 22f)
        moveTo(2f, 12f)
        lineTo(4.2f, 12f)
        moveTo(19.8f, 12f)
        lineTo(22f, 12f)
        moveTo(5.05f, 5.05f)
        lineTo(6.58f, 6.58f)
        moveTo(17.42f, 17.42f)
        lineTo(18.95f, 18.95f)
        moveTo(5.05f, 18.95f)
        lineTo(6.58f, 17.42f)
        moveTo(17.42f, 6.58f)
        lineTo(18.95f, 5.05f)
    }

    val moon: ImageVector = strokeVector("moon") {
        moveTo(20f, 14.5f)
        curveTo(19.3f, 16.9f, 17.5f, 18.7f, 15.1f, 19.4f)
        curveTo(12.7f, 20.1f, 10.2f, 19.6f, 8.3f, 17.7f)
        curveTo(6.4f, 15.8f, 5.9f, 13.3f, 6.6f, 10.9f)
        curveTo(7.3f, 8.5f, 9.1f, 6.7f, 11.5f, 6f)
        curveTo(10.8f, 8.4f, 11.3f, 10.9f, 13.2f, 12.8f)
        curveTo(15.1f, 14.7f, 17.6f, 15.2f, 20f, 14.5f)
        close()
    }
    val people: ImageVector = strokeVector("people") {
        moveTo(8.5f, 11f)
        curveTo(10.2f, 11f, 11.5f, 9.7f, 11.5f, 8f)
        curveTo(11.5f, 6.3f, 10.2f, 5f, 8.5f, 5f)
        curveTo(6.8f, 5f, 5.5f, 6.3f, 5.5f, 8f)
        curveTo(5.5f, 9.7f, 6.8f, 11f, 8.5f, 11f)
        close()
        moveTo(2.5f, 19f)
        curveTo(2.5f, 16.2f, 5.2f, 14f, 8.5f, 14f)
        curveTo(11.8f, 14f, 14.5f, 16.2f, 14.5f, 19f)
        lineTo(2.5f, 19f)
        close()
        moveTo(16.5f, 11f)
        curveTo(17.6f, 11f, 18.5f, 10.1f, 18.5f, 9f)
        curveTo(18.5f, 7.9f, 17.6f, 7f, 16.5f, 7f)
        curveTo(15.4f, 7f, 14.5f, 7.9f, 14.5f, 9f)
        moveTo(17.5f, 14.5f)
        lineTo(21.5f, 14.5f)
        lineTo(21.5f, 19f)
        lineTo(16f, 19f)
    }
    val arrowUp: ImageVector = strokeVector("arrowUp") {
        moveTo(12f, 19.4f)
        lineTo(12f, 4.6f)
        moveTo(5.6f, 11f)
        lineTo(12f, 4.6f)
        lineTo(18.4f, 11f)
    }
    val arrowUpFill: ImageVector = fillVector("arrowUpFill") {
        moveTo(12f, 3.5f)
        lineTo(4.5f, 11f)
        lineTo(9f, 11f)
        lineTo(9f, 20.5f)
        lineTo(15f, 20.5f)
        lineTo(15f, 11f)
        lineTo(19.5f, 11f)
        close()
    }
    val send: ImageVector by lazy {
        val pathStr = "M20.917,6.8926c0.248-1.0742-0.0698-2.1816-0.8496-2.9609S18.1777,2.835,17.1079,3.083l-1.3545,0.3125 C11.9082,4.2822,8.1953,5.6816,4.7188,7.5537c-1.2085,0.6504-1.8716,1.9492-1.689,3.3096c0.1826,1.3613,1.165,2.4395,2.502,2.748 l3.4219,0.79c0.1519,0.0349,0.287,0.1126,0.3968,0.2167c0.0054,0.0056,0.0069,0.0132,0.0124,0.0187 c0.0056,0.0056,0.0134,0.0072,0.0191,0.0127c0.1044,0.1097,0.1823,0.2448,0.2172,0.3965l0.7896,3.4219 c0.3086,1.3369,1.3867,2.3193,2.7466,2.502C13.2856,20.9902,13.4346,21,13.5825,21c1.1919,0,2.2847-0.6436,2.8638-1.7178 c1.8711-3.4746,3.27-7.1875,4.1582-11.0352L20.917,6.8926z M18.9678,6.4434l-0.3125,1.3545 c-0.8477,3.6738-2.1831,7.2178-3.9697,10.5352c-0.3857,0.7158-1.0796,0.6846-1.2837,0.6543 c-0.2036-0.0273-0.8818-0.1777-1.064-0.9688l-0.79-3.4219c-0.043-0.1866-0.1258-0.3559-0.2039-0.5269l2.3631-2.3627 c0.3906-0.3906,0.3906-1.0234,0-1.4141s-1.0234-0.3906-1.4141,0l-2.3634,2.363C9.7589,12.578,9.59,12.4953,9.4038,12.4521 l-3.4224-0.79c-0.7915-0.1826-0.9419-0.8613-0.9692-1.0645c-0.0273-0.2041-0.061-0.8975,0.6538-1.2822c0.0005,0,0.0005,0,0.0005,0 c3.3198-1.7881,6.8647-3.124,10.5361-3.9707l1.355-0.3125C17.6499,5.0107,17.7417,5,17.832,5 c0.3057,0,0.5952,0.1201,0.8213,0.3457C18.9468,5.6387,19.0615,6.0391,18.9678,6.4434z"
        ImageVector.Builder(
            name = "send",
            defaultWidth = 24.dp,
            defaultHeight = 24.dp,
            viewportWidth = 24f,
            viewportHeight = 24f,
        ).addPath(
            pathData = PathParser().parsePathString(pathStr).toNodes(),
            fill = SolidColor(Color.Black),
        ).build()
    }
    val flame: ImageVector = strokeVector("flame") {
        moveTo(12f, 3f)
        curveTo(12f, 6.4f, 8.6f, 8.2f, 9.6f, 11.6f)
        curveTo(10f, 13f, 11f, 13.6f, 10.6f, 14.6f)
        curveTo(10.4f, 15.2f, 9.8f, 15.4f, 9.2f, 15.2f)
        curveTo(8.2f, 14.7f, 7.4f, 13.6f, 7.2f, 12.4f)
        curveTo(6.2f, 13.9f, 6.1f, 16.1f, 7.1f, 17.8f)
        curveTo(8.4f, 20.2f, 11.2f, 21.2f, 13.8f, 20.2f)
        curveTo(16.6f, 19.2f, 18.2f, 16.4f, 17.7f, 13.5f)
        curveTo(17.2f, 10.2f, 14.6f, 8.6f, 14.4f, 6.4f)
        curveTo(14.3f, 5.6f, 14.6f, 4.6f, 15.4f, 3.9f)
        curveTo(13.4f, 3.5f, 12.7f, 4.6f, 12.6f, 5.6f)
        close()
    }
    val flameFill: ImageVector = fillVector("flameFill") {
        moveTo(12f, 3f)
        curveTo(12f, 6.4f, 8.6f, 8.2f, 9.6f, 11.6f)
        curveTo(10f, 13f, 11f, 13.6f, 10.6f, 14.6f)
        curveTo(10.4f, 15.2f, 9.8f, 15.4f, 9.2f, 15.2f)
        curveTo(8.2f, 14.7f, 7.4f, 13.6f, 7.2f, 12.4f)
        curveTo(6.2f, 13.9f, 6.1f, 16.1f, 7.1f, 17.8f)
        curveTo(8.4f, 20.2f, 11.2f, 21.2f, 13.8f, 20.2f)
        curveTo(16.6f, 19.2f, 18.2f, 16.4f, 17.7f, 13.5f)
        curveTo(17.2f, 10.2f, 14.6f, 8.6f, 14.4f, 6.4f)
        curveTo(14.3f, 5.6f, 14.6f, 4.6f, 15.4f, 3.9f)
        curveTo(13.4f, 3.5f, 12.7f, 4.6f, 12.6f, 5.6f)
        close()
    }
    val channels: ImageVector = strokeVector("channels") {
        moveTo(4f, 5f)
        lineTo(20f, 5f)
        lineTo(20f, 16f)
        lineTo(10f, 16f)
        lineTo(4f, 20f)
        close()
    }

    // NOTE: `nav` is defined at the bottom of this object — object properties
    // initialize top-down, so an earlier reference to later icons returns null.

    val compass: ImageVector = strokeVector("compass") {
        moveTo(12f, 3f)
        arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 3f, 12f)
        arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 21f)
        arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 21f, 12f)
        arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 3f)
        close()
        moveTo(15.5f, 8.5f)
        lineTo(13.5f, 13.5f)
        lineTo(8.5f, 15.5f)
        lineTo(10.5f, 10.5f)
        close()
    }
    val compassFill: ImageVector = ImageVector.Builder(
        name = "compassFill",
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f,
    ).apply {
        // Filled ring with even-odd needle hole (Phosphor compassFill feel).
        path(fill = SolidColor(Color(0xFF000000)), pathFillType = PathFillType.EvenOdd) {
            moveTo(21f, 12f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 3f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 3f, 12f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 21f)
            arcTo(9f, 9f, 0f, isMoreThanHalf = false, isPositiveArc = false, 21f, 12f)
            close()
            moveTo(12f, 6.2f)
            arcTo(5.8f, 5.8f, 0f, isMoreThanHalf = false, isPositiveArc = false, 6.2f, 12f)
            arcTo(5.8f, 5.8f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 17.8f)
            arcTo(5.8f, 5.8f, 0f, isMoreThanHalf = false, isPositiveArc = false, 17.8f, 12f)
            arcTo(5.8f, 5.8f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 6.2f)
            close()
        }
    }.build()
    val chatsStroke: ImageVector = strokeVector("chatsStroke") {
        moveTo(4f, 4f)
        lineTo(17f, 4f)
        lineTo(17f, 14f)
        lineTo(8f, 14f)
        lineTo(4f, 17.5f)
        close()
        moveTo(19f, 8f)
        lineTo(21f, 8f)
        lineTo(21f, 18f)
        lineTo(18f, 18f)
        lineTo(18f, 20.5f)
        lineTo(15f, 18f)
        lineTo(11f, 18f)
    }
    val chatsFill: ImageVector = fillVector("chatsFill") {
        moveTo(4f, 4f)
        lineTo(17f, 4f)
        lineTo(17f, 14f)
        lineTo(8f, 14f)
        lineTo(4f, 17.5f)
        close()
        moveTo(19f, 8f)
        lineTo(21f, 8f)
        lineTo(21f, 18f)
        lineTo(18f, 18f)
        lineTo(18f, 20.5f)
        lineTo(15f, 18f)
        lineTo(11f, 18f)
    }
    val userStroke: ImageVector = strokeVector("userStroke") {
        // Lucide "user" — clean closed head circle, open shoulder curve.
        // (Previous version rendered a broken/asymmetric head.)
        moveTo(12f, 4f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 12f, 12f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = true, isPositiveArc = true, 12f, 4f)
        close()
        moveTo(4.5f, 20.5f)
        curveTo(4.5f, 17.2f, 7.6f, 15f, 12f, 15f)
        curveTo(16.4f, 15f, 19.5f, 17.2f, 19.5f, 20.5f)
    }
    val messageCircle: ImageVector = strokeVector("messageCircle") {
        // Lucide "message-circle" — the web profile hand-off icon, 1:1.
        moveTo(7.9f, 20f)
        arcTo(9f, 9f, 0f, isMoreThanHalf = true, isPositiveArc = false, 4f, 16.1f)
        lineTo(2f, 22f)
        close()
    }
    val shield: ImageVector = strokeVector("shield") {
        moveTo(12f, 3f)
        curveTo(13.8f, 4.5f, 15.5f, 5f, 19f, 5f)
        lineTo(19f, 11f)
        curveTo(19f, 16f, 16f, 18.5f, 12f, 20.6f)
        curveTo(8f, 18.5f, 5f, 16f, 5f, 11f)
        lineTo(5f, 5f)
        curveTo(8.5f, 5f, 10.2f, 4.5f, 12f, 3f)
        close()
    }
    val userFill: ImageVector = fillVector("userFill") {
        moveTo(12f, 11.5f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = false, isPositiveArc = false, 8f, 7.5f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = false, isPositiveArc = false, 16f, 7.5f)
        arcTo(4f, 4f, 0f, isMoreThanHalf = false, isPositiveArc = false, 12f, 11.5f)
        close()
        moveTo(4.5f, 20.5f)
        curveTo(4.5f, 17.2f, 7.4f, 15f, 12f, 15f)
        curveTo(16.6f, 15f, 19.5f, 17.2f, 19.5f, 20.5f)
        close()
    }

    val pencil: ImageVector = strokeVector("pencil") {
        // Pen shaft with the tip nib + the edge fold line.
        moveTo(16.5f, 3.5f)
        lineTo(20.5f, 7.5f)
        lineTo(7f, 21f)
        lineTo(3f, 21f)
        lineTo(3f, 17f)
        lineTo(16.5f, 3.5f)
        moveTo(14.2f, 5.8f)
        lineTo(18.2f, 9.8f)
    }
    val mail: ImageVector = strokeVector("mail") {
        moveTo(3.5f, 7f)
        lineTo(3.5f, 17f)
        lineTo(20.5f, 17f)
        lineTo(20.5f, 7f)
        close()
        moveTo(3.8f, 7.4f)
        lineTo(12f, 13.2f)
        lineTo(20.2f, 7.4f)
    }
    val lock: ImageVector = strokeVector("lock") {
        moveTo(6.5f, 10.5f)
        lineTo(6.5f, 19.5f)
        lineTo(17.5f, 19.5f)
        lineTo(17.5f, 10.5f)
        close()
        moveTo(8.6f, 10.4f)
        lineTo(8.6f, 7.6f)
        curveTo(8.6f, 5.7f, 10.1f, 4.2f, 12f, 4.2f)
        curveTo(13.9f, 4.2f, 15.4f, 5.7f, 15.4f, 7.6f)
        lineTo(15.4f, 10.4f)
        moveTo(12f, 13.6f)
        lineTo(12f, 16.4f)
    }
    val eye: ImageVector = strokeVector("eye") {
        moveTo(2.5f, 12f)
        curveTo(5f, 7.4f, 8.4f, 5.5f, 12f, 5.5f)
        curveTo(15.6f, 5.5f, 19f, 7.4f, 21.5f, 12f)
        curveTo(19f, 16.6f, 15.6f, 18.5f, 12f, 18.5f)
        curveTo(8.4f, 18.5f, 5f, 16.6f, 2.5f, 12f)
        close()
        moveTo(14.6f, 12f)
        curveTo(14.6f, 13.4f, 13.4f, 14.6f, 12f, 14.6f)
        curveTo(10.6f, 14.6f, 9.4f, 13.4f, 9.4f, 12f)
        curveTo(9.4f, 10.6f, 10.6f, 9.4f, 12f, 9.4f)
        curveTo(13.4f, 9.4f, 14.6f, 10.6f, 14.6f, 12f)
        close()
    }
    val eyeOff: ImageVector = strokeVector("eyeOff") {
        moveTo(2.5f, 12f)
        curveTo(4.6f, 8.5f, 7.4f, 6.5f, 10.4f, 5.9f)
        moveTo(14.1f, 6.1f)
        curveTo(16.9f, 7f, 19.4f, 8.9f, 21.5f, 12f)
        curveTo(20.4f, 13.8f, 19.2f, 15.2f, 17.8f, 16.2f)
        moveTo(13.9f, 14.7f)
        curveTo(12.7f, 15.4f, 11.1f, 15.1f, 10.3f, 14f)
        curveTo(9.5f, 12.9f, 9.7f, 11.3f, 10.8f, 10.4f)
        moveTo(4f, 4f)
        lineTo(20f, 20f)
    }
    val close: ImageVector = strokeVector("close") {
        moveTo(6f, 6f)
        lineTo(18f, 18f)
        moveTo(18f, 6f)
        lineTo(6f, 18f)
    }
    val fullscreen: ImageVector = strokeVector("fullscreen") {
        moveTo(3f, 8f); lineTo(3f, 3f); lineTo(8f, 3f)
        moveTo(16f, 3f); lineTo(21f, 3f); lineTo(21f, 8f)
        moveTo(21f, 16f); lineTo(21f, 21f); lineTo(16f, 21f)
        moveTo(8f, 21f); lineTo(3f, 21f); lineTo(3f, 16f)
    }
    val fullscreenExit: ImageVector = strokeVector("fullscreenExit") {
        moveTo(8f, 3f); lineTo(8f, 8f); lineTo(3f, 8f)
        moveTo(16f, 3f); lineTo(16f, 8f); lineTo(21f, 8f)
        moveTo(21f, 16f); lineTo(16f, 16f); lineTo(16f, 21f)
        moveTo(3f, 16f); lineTo(8f, 16f); lineTo(8f, 21f)
    }
    val dockTop: ImageVector = strokeVector("dockTop") {
        moveTo(3f, 3f); lineTo(21f, 3f); lineTo(21f, 21f); lineTo(3f, 21f); close()
        moveTo(3f, 9f); lineTo(21f, 9f)
    }
    val clapperboard: ImageVector = strokeVector("clapperboard") {
        // Bottom film box
        moveTo(3f, 11f)
        lineTo(21f, 11f)
        lineTo(21f, 19f)
        curveTo(21f, 20.1f, 20.1f, 21f, 19f, 21f)
        lineTo(5f, 21f)
        curveTo(3.9f, 21f, 3f, 20.1f, 3f, 19f)
        close()
        // Top angled clapper flap
        moveTo(20.2f, 6f)
        lineTo(3f, 11f)
        lineTo(2.1f, 8.6f)
        curveTo(1.8f, 7.5f, 2.4f, 6.4f, 3.4f, 6.1f)
        lineTo(16.9f, 2.1f)
        curveTo(18f, 1.8f, 19.1f, 2.4f, 19.4f, 3.4f)
        close()
        // Diagonal stripes on clapper
        moveTo(12.3f, 3.5f)
        lineTo(15.3f, 7.5f)
        moveTo(6.2f, 5.3f)
        lineTo(9.3f, 9.2f)
    }
    val resize: ImageVector = strokeVector("resize") {
        moveTo(21f, 15f); lineTo(21f, 21f); lineTo(15f, 21f)
        moveTo(21f, 21f); lineTo(14f, 14f)
        moveTo(3f, 9f); lineTo(3f, 3f); lineTo(9f, 3f)
        moveTo(3f, 3f); lineTo(10f, 10f)
    }
    val screenRotate: ImageVector = strokeVector("screenRotate") {
        moveTo(1f, 4f); lineTo(1f, 10f); lineTo(7f, 10f)
        moveTo(23f, 20f); lineTo(23f, 14f); lineTo(17f, 14f)
        moveTo(20.49f, 9f)
        arcTo(9f, 9f, 0f, false, false, 5.64f, 5.64f)
        lineTo(1f, 10f)
        moveTo(23f, 14f)
        lineTo(18.36f, 18.36f)
        arcTo(9f, 9f, 0f, false, true, 3.51f, 15f)
    }
    val trash: ImageVector = strokeVector("trash") {
        // Lucide "trash-2" — post delete affordance.
        moveTo(3f, 6f)
        lineTo(21f, 6f)
        moveTo(19f, 6f)
        curveTo(19f, 14f, 18f, 20f, 17f, 20f)
        lineTo(7f, 20f)
        curveTo(6f, 20f, 5f, 14f, 5f, 6f)
        moveTo(8f, 6f)
        lineTo(8f, 4f)
        curveTo(8f, 3.4f, 8.4f, 3f, 9f, 3f)
        lineTo(15f, 3f)
        curveTo(15.6f, 3f, 16f, 3.4f, 16f, 4f)
        lineTo(16f, 6f)
    }
    val bell: ImageVector = strokeVector("bell") {
        // Lucide "bell".
        moveTo(6f, 8f)
        curveTo(6f, 4.7f, 8.7f, 2f, 12f, 2f)
        curveTo(15.3f, 2f, 18f, 4.7f, 18f, 8f)
        curveTo(18f, 15f, 21f, 17f, 21f, 17f)
        lineTo(3f, 17f)
        curveTo(3f, 17f, 6f, 15f, 6f, 8f)
        close()
        moveTo(10.3f, 21f)
        curveTo(10.7f, 21.7f, 11.3f, 22f, 12f, 22f)
        curveTo(12.7f, 22f, 13.3f, 21.7f, 13.7f, 21f)
    }
    val chevronRight: ImageVector = strokeVector("chevronRight") {
        // Lucide "chevron-right".
        moveTo(9f, 18f)
        lineTo(15f, 12f)
        lineTo(9f, 6f)
    }
    val pin: ImageVector = strokeVector("pin") {
        moveTo(16f, 3f)
        lineTo(21f, 8f)
        moveTo(14f, 5f)
        lineTo(9f, 10f)
        lineTo(4f, 10f)
        lineTo(14f, 20f)
        lineTo(14f, 15f)
        lineTo(19f, 10f)
        moveTo(10f, 14f)
        lineTo(3f, 21f)
    }
    val archive: ImageVector = strokeVector("archive") {
        moveTo(21f, 8f)
        verticalLineToRelative(13f)
        horizontalLineTo(3f)
        verticalLineTo(8f)
        moveTo(1f, 3f)
        horizontalLineToRelative(22f)
        verticalLineToRelative(5f)
        horizontalLineTo(1f)
        close()
        moveTo(10f, 12f)
        horizontalLineToRelative(4f)
    }
    val plus: ImageVector = strokeVector("plus") {
        // Lucide "plus" — bold 2.2 stroke matches the web weight.
        moveTo(5f, 12f)
        lineTo(19f, 12f)
        moveTo(12f, 5f)
        lineTo(12f, 19f)
    }
    val hash: ImageVector = strokeVector("hash") {
        // Lucide "hash" — clean channel pound symbol.
        moveTo(4f, 9f)
        lineTo(20f, 9f)
        moveTo(4f, 15f)
        lineTo(20f, 15f)
        moveTo(10f, 3f)
        lineTo(8f, 21f)
        moveTo(16f, 3f)
        lineTo(14f, 21f)
    }
    val phone: ImageVector = fillVector("phone") {
        moveTo(6.62f, 10.79f)
        curveTo(8.06f, 13.62f, 10.38f, 15.94f, 13.21f, 17.38f)
        lineTo(15.41f, 15.18f)
        curveTo(15.69f, 14.9f, 16.08f, 14.82f, 16.43f, 14.93f)
        curveTo(17.55f, 15.3f, 18.75f, 15.5f, 20f, 15.5f)
        curveTo(20.55f, 15.5f, 21f, 15.95f, 21f, 16.5f)
        verticalLineTo(20f)
        curveTo(21f, 20.55f, 20.55f, 21f, 20f, 21f)
        curveTo(10.61f, 21f, 3f, 13.39f, 3f, 4f)
        curveTo(3f, 3.45f, 3.45f, 3f, 4f, 3f)
        horizontalLineTo(7.5f)
        curveTo(8.05f, 3f, 8.5f, 3.45f, 8.5f, 4f)
        curveTo(8.5f, 5.25f, 8.7f, 6.45f, 9.07f, 7.57f)
        curveTo(9.18f, 7.92f, 9.1f, 8.31f, 8.82f, 8.59f)
        lineTo(6.62f, 10.79f)
        close()
    }
    val volume: ImageVector = strokeVector("volume") {
        moveTo(11f, 5f)
        lineTo(6f, 9f)
        horizontalLineTo(2f)
        verticalLineToRelative(6f)
        horizontalLineToRelative(4f)
        lineToRelative(5f, 4f)
        verticalLineTo(5f)
        close()
        moveTo(15.54f, 8.46f)
        curveToRelative(0.94f, 0.94f, 1.46f, 2.2f, 1.46f, 3.54f)
        reflectiveCurveToRelative(-0.52f, 2.6f, -1.46f, 3.54f)
        moveTo(19.07f, 4.93f)
        curveToRelative(1.87f, 1.88f, 2.93f, 4.41f, 2.93f, 7.07f)
        reflectiveCurveToRelative(-1.06f, 5.19f, -2.93f, 7.07f)
    }
    val volumeOff: ImageVector = strokeVector("volumeOff") {
        moveTo(11f, 5f)
        lineTo(6f, 9f)
        horizontalLineTo(2f)
        verticalLineToRelative(6f)
        horizontalLineToRelative(4f)
        lineToRelative(5f, 4f)
        verticalLineTo(5f)
        close()
        moveTo(23f, 9f)
        lineTo(17f, 15f)
        moveTo(17f, 9f)
        lineTo(23f, 15f)
    }
    val mic: ImageVector = strokeVector("mic") {
        moveTo(12f, 2f)
        arcTo(3f, 3f, 0f, false, false, 9f, 5f)
        verticalLineTo(11f)
        arcTo(3f, 3f, 0f, false, false, 15f, 11f)
        verticalLineTo(5f)
        arcTo(3f, 3f, 0f, false, false, 12f, 2f)
        close()
        moveTo(19f, 10f)
        verticalLineTo(11f)
        arcTo(7f, 7f, 0f, false, true, 5f, 11f)
        verticalLineTo(10f)
        moveTo(12f, 18f)
        verticalLineTo(22f)
        moveTo(8f, 22f)
        horizontalLineTo(16f)
    }
    val micOff: ImageVector = strokeVector("micOff") {
        moveTo(2f, 2f)
        lineTo(22f, 22f)
        moveTo(18.89f, 13.23f)
        arcTo(7.12f, 7.12f, 0f, false, false, 19f, 11f)
        verticalLineTo(10f)
        moveTo(5f, 10f)
        verticalLineTo(11f)
        arcTo(7f, 7f, 0f, false, false, 16.92f, 17.08f)
        moveTo(12f, 18f)
        verticalLineTo(22f)
        moveTo(8f, 22f)
        horizontalLineTo(16f)
        moveTo(9f, 9f)
        verticalLineTo(11f)
        arcTo(3f, 3f, 0f, false, false, 14.12f, 14.12f)
        moveTo(15f, 9.34f)
        verticalLineTo(5f)
        arcTo(3f, 3f, 0f, false, false, 9.76f, 2.76f)
    }
    val phoneHangup: ImageVector = strokeVector("phoneHangup") {
        moveTo(22f, 12f)
        curveToRelative(-1.5f, -1.8f, -4f, -3f, -7f, -3f)
        curveToRelative(-1.8f, 0f, -3.5f, 0.4f, -5f, 1.2f)
        curveToRelative(-1.5f, -0.8f, -3.2f, -1.2f, -5f, -1.2f)
        curveToRelative(-3f, 0f, -5.5f, 1.2f, -7f, 3f)
        lineToRelative(2.8f, 2.8f)
        curveToRelative(0.8f, -0.8f, 1.9f, -1.3f, 3.2f, -1.3f)
        curveToRelative(1.1f, 0f, 2.1f, 0.4f, 2.9f, 1.1f)
        lineTo(9f, 16.5f)
        lineToRelative(3f, -2.5f)
        lineToRelative(3f, 2.5f)
        lineToRelative(2.1f, -1.9f)
        curveToRelative(0.8f, -0.7f, 1.8f, -1.1f, 2.9f, -1.1f)
        curveToRelative(1.3f, 0f, 2.4f, 0.5f, 3.2f, 1.3f)
        lineTo(22f, 12f)
        close()
    }
    val hand: ImageVector = strokeVector("hand") {
        moveTo(18f, 11f)
        verticalLineTo(6f)
        arcTo(2f, 2f, 0f, false, false, 14f, 6f)
        verticalLineTo(11f)
        moveTo(14f, 10f)
        verticalLineTo(4f)
        arcTo(2f, 2f, 0f, false, false, 10f, 4f)
        verticalLineTo(11f)
        moveTo(10f, 10.5f)
        verticalLineTo(6f)
        arcTo(2f, 2f, 0f, false, false, 6f, 6f)
        verticalLineTo(14f)
        arcTo(6f, 6f, 0f, false, false, 18f, 14f)
    }
    val caretUp: ImageVector = strokeVector("caretUp") {
        // Lucide "chevron-up".
        moveTo(18f, 15f)
        lineTo(12f, 9f)
        lineTo(6f, 15f)
    }
    val play: ImageVector = fillVector("play") {
        moveTo(6f, 4f)
        lineTo(19f, 12f)
        lineTo(6f, 20f)
        close()
    }
    val pause: ImageVector = fillVector("pause") {
        moveTo(6f, 4f)
        horizontalLineTo(10f)
        verticalLineTo(20f)
        horizontalLineTo(6f)
        close()
        moveTo(14f, 4f)
        horizontalLineTo(18f)
        verticalLineTo(20f)
        horizontalLineTo(14f)
        close()
    }
    val sparklesFill: ImageVector = fillVector("sparklesFill") {
        // Lucide "sparkles" — filled for the AI accent button.
        moveTo(10f, 4f)
        lineTo(11.6f, 8.9f)
        arcTo(2f, 2f, 0f, isMoreThanHalf = false, isPositiveArc = false, 13f, 10.4f)
        lineTo(18f, 12f)
        lineTo(13f, 13.6f)
        arcTo(2f, 2f, 0f, isMoreThanHalf = false, isPositiveArc = false, 11.6f, 15.1f)
        lineTo(10f, 20f)
        lineTo(8.4f, 15.1f)
        arcTo(2f, 2f, 0f, isMoreThanHalf = false, isPositiveArc = false, 7f, 13.6f)
        lineTo(2f, 12f)
        lineTo(7f, 10.4f)
        arcTo(2f, 2f, 0f, isMoreThanHalf = false, isPositiveArc = false, 8.4f, 8.9f)
        close()
        moveTo(18.5f, 3f)
        lineTo(19f, 4.5f)
        lineTo(20.5f, 5f)
        lineTo(19f, 5.5f)
        lineTo(18.5f, 7f)
        lineTo(18f, 5.5f)
        lineTo(16.5f, 5f)
        lineTo(18f, 4.5f)
        close()
        moveTo(4.5f, 17f)
        lineTo(5f, 18.5f)
        lineTo(6.5f, 19f)
        lineTo(5f, 19.5f)
        lineTo(4.5f, 21f)
        lineTo(4f, 19.5f)
        lineTo(2.5f, 19f)
        lineTo(4f, 18.5f)
        close()
    }

    val settings: ImageVector = run {
        // Filled 6-tooth cog. Solid geometry survives the 14-18dp size the
        // profile chips/rows use; a stroked outline turns into a smudge there.
        // EvenOdd punches the hub out with a single path.
        val teeth = 6
        val step = (2.0 * Math.PI / teeth).toFloat()
        val halfTooth = step * 0.22f
        val shoulder = step * 0.045f
        val rOuter = 9.9f
        val rInner = 6.9f
        fun x(radius: Float, angle: Float) = 12f + radius * kotlin.math.cos(angle)
        fun y(radius: Float, angle: Float) = 12f + radius * kotlin.math.sin(angle)
        val points = ArrayList<Pair<Float, Float>>(teeth * 4)
        for (i in 0 until teeth) {
            val a = i * step - (Math.PI / 2).toFloat()
            points += x(rOuter, a - halfTooth) to y(rOuter, a - halfTooth)
            points += x(rOuter, a + halfTooth) to y(rOuter, a + halfTooth)
            points += x(rInner, a + halfTooth + shoulder) to y(rInner, a + halfTooth + shoulder)
            points += x(rInner, a + step - halfTooth - shoulder) to
                y(rInner, a + step - halfTooth - shoulder)
        }
        fillVector("settings", PathFillType.EvenOdd) {
            moveTo(points[0].first, points[0].second)
            for (index in 1 until points.size) {
                lineTo(points[index].first, points[index].second)
            }
            close()
            // Hub (counter-wound circle) — EvenOdd turns it into a hole.
            moveTo(15.2f, 12f)
            arcTo(3.2f, 3.2f, 0f, isMoreThanHalf = true, isPositiveArc = false, 8.8f, 12f)
            arcTo(3.2f, 3.2f, 0f, isMoreThanHalf = true, isPositiveArc = false, 15.2f, 12f)
            close()
        }
    }
    val arrowLeft: ImageVector = strokeVector("arrowLeft") {
        moveTo(20f, 12f)
        lineTo(4f, 12f)
        moveTo(10.5f, 5.5f)
        lineTo(4f, 12f)
        lineTo(10.5f, 18.5f)
    }
    val logout: ImageVector = strokeVector("logout") {
        moveTo(13.5f, 3.5f)
        lineTo(5f, 3.5f)
        lineTo(5f, 20.5f)
        lineTo(13.5f, 20.5f)
        moveTo(10.5f, 12f)
        lineTo(21f, 12f)
        moveTo(17.4f, 8.4f)
        lineTo(21f, 12f)
        lineTo(17.4f, 15.6f)
    }
    val smartphone: ImageVector = strokeVector("smartphone") {
        moveTo(7f, 2.5f)
        lineTo(17f, 2.5f)
        lineTo(17f, 21.5f)
        lineTo(7f, 21.5f)
        close()
        moveTo(10.6f, 18.4f)
        lineTo(13.4f, 18.4f)
    }
    val check: ImageVector = strokeVector("check") {
        moveTo(4.5f, 12.5f)
        lineTo(9.5f, 17.5f)
        lineTo(19.5f, 6.5f)
    }

    val sliders: ImageVector = strokeVector("sliders") {
        moveTo(4f, 21f)
        lineTo(4f, 14f)
        moveTo(4f, 10f)
        lineTo(4f, 3f)
        moveTo(12f, 21f)
        lineTo(12f, 12f)
        moveTo(12f, 8f)
        lineTo(12f, 3f)
        moveTo(20f, 21f)
        lineTo(20f, 16f)
        moveTo(20f, 12f)
        lineTo(20f, 3f)
        moveTo(1f, 14f)
        lineTo(7f, 14f)
        moveTo(9f, 8f)
        lineTo(15f, 8f)
        moveTo(17f, 16f)
        lineTo(23f, 16f)
    }
    val rotateCw: ImageVector = strokeVector("rotateCw") {
        moveTo(21f, 12f)
        curveTo(21f, 16.97f, 16.97f, 21f, 12f, 21f)
        curveTo(7.03f, 21f, 3f, 16.97f, 3f, 12f)
        curveTo(3f, 7.03f, 7.03f, 3f, 12f, 3f)
        curveTo(15.5f, 3f, 18.5f, 5f, 20f, 8f)
        moveTo(21f, 3f)
        lineTo(21f, 8f)
        lineTo(16f, 8f)
    }
    val crop: ImageVector = strokeVector("crop") {
        moveTo(6f, 2f)
        lineTo(6f, 18f)
        lineTo(22f, 18f)
        moveTo(18f, 22f)
        lineTo(18f, 6f)
        lineTo(2f, 6f)
    }
    val refresh: ImageVector = strokeVector("refresh") {
        moveTo(3f, 12f)
        curveTo(3f, 7.03f, 7.03f, 3f, 12f, 3f)
        curveTo(16.97f, 3f, 21f, 7.03f, 21f, 12f)
        curveTo(21f, 16.97f, 16.97f, 21f, 12f, 21f)
        curveTo(8.5f, 21f, 5.5f, 19f, 4f, 16f)
        moveTo(3f, 21f)
        lineTo(3f, 16f)
        lineTo(8f, 16f)
    }
    val flip: ImageVector = strokeVector("flip") {
        moveTo(12f, 2f)
        lineTo(12f, 22f)
        moveTo(8f, 5f)
        lineTo(3f, 12f)
        lineTo(8f, 19f)
        close()
        moveTo(16f, 5f)
        lineTo(21f, 12f)
        lineTo(16f, 19f)
        close()
    }

    // Phosphor-style filled pairs for the bottom nav (web parity).
    val nav = listOf(
        Triple("Feed", home, homeFill),
        Triple("Explore", compass, compassFill),
        Triple("Messages", chatsStroke, chatsFill),
        Triple("Profile", userStroke, userFill),
    )
}

private inline fun fillVector(
    name: String,
    fillType: PathFillType = PathFillType.NonZero,
    block: PathBuilder.() -> Unit,
): ImageVector = ImageVector.Builder(
    name = name,
    defaultWidth = 24.dp,
    defaultHeight = 24.dp,
    viewportWidth = 24f,
    viewportHeight = 24f,
).path(
    fill = SolidColor(Color(0xFF000000)),
    pathFillType = fillType,
    pathBuilder = block,
).build()

/** Convenience: size-normalized icon composable that inherits tint. */
@Composable
fun ArtaIcon(
    icon: ImageVector,
    sizePx: Dp = 20.dp,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
        androidx.compose.material3.Icon(
            imageVector = icon,
            contentDescription = null,
            modifier = Modifier.size(sizePx),
        )
    }
}
