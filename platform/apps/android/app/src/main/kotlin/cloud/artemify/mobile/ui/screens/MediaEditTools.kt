package cloud.artemify.mobile.ui.screens

import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp

internal fun DrawScope.drawStrokeLine(stroke: StrokeLine) {
    if (stroke.points.size < 2) return
    val path = Path()
    path.moveTo(stroke.points[0].x, stroke.points[0].y)
    for (i in 1 until stroke.points.size) {
        path.lineTo(stroke.points[i].x, stroke.points[i].y)
    }
    when (stroke.kind) {
        BrushKind.Pen -> {
            drawPath(
                path = path,
                color = stroke.color,
                style = Stroke(
                    width = stroke.strokeWidth,
                    cap = StrokeCap.Round,
                    join = StrokeJoin.Round,
                ),
            )
        }
        BrushKind.Marker -> {
            drawPath(
                path = path,
                color = stroke.color.copy(alpha = 0.45f),
                style = Stroke(
                    width = stroke.strokeWidth * 2.2f,
                    cap = StrokeCap.Round,
                    join = StrokeJoin.Round,
                ),
            )
        }
        BrushKind.BlurCensor -> {
            drawPath(
                path = path,
                color = Color(0xEE09090B),
                style = Stroke(
                    width = stroke.strokeWidth * 2.5f,
                    cap = StrokeCap.Round,
                    join = StrokeJoin.Round,
                ),
            )
        }
    }
}

@Composable
fun RotationRuler(
    fineRotation: Float,
    onRotationChange: (Float) -> Unit,
    accentColor: Color,
    modifier: Modifier = Modifier,
) {
    androidx.compose.foundation.Canvas(
        modifier = modifier
            .pointerInput(Unit) {
                detectDragGestures { change, dragAmount ->
                    change.consume()
                    val newRot = (fineRotation - dragAmount.x * 0.12f).coerceIn(-45f, 45f)
                    onRotationChange(newRot)
                }
            }
    ) {
        val centerX = size.width / 2f
        val centerY = size.height / 2f
        val pxPerDegree = 7.dp.toPx()

        for (deg in -45..45) {
            val tickX = centerX + (deg - fineRotation) * pxPerDegree
            if (tickX in 0f..size.width) {
                val isZero = deg == 0
                val isMajor = deg % 5 == 0
                val tickH = when {
                    isZero -> 26.dp.toPx()
                    isMajor -> 17.dp.toPx()
                    else -> 9.dp.toPx()
                }
                val tickColor = when {
                    isZero -> accentColor
                    isMajor -> Color.White.copy(alpha = 0.85f)
                    else -> Color.White.copy(alpha = 0.35f)
                }
                val tickWidth = when {
                    isZero -> 2.5.dp.toPx()
                    isMajor -> 1.5.dp.toPx()
                    else -> 1.dp.toPx()
                }
                drawLine(
                    color = tickColor,
                    start = Offset(tickX, centerY - tickH / 2f),
                    end = Offset(tickX, centerY + tickH / 2f),
                    strokeWidth = tickWidth,
                    cap = StrokeCap.Round,
                )
            }
        }
    }
}
