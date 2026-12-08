package cloud.artemify.mobile.ui

import android.graphics.Bitmap
import android.graphics.Paint
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.PostCard
import cloud.artemify.mobile.ui.VerifiedBadge
import coil.size.Size
import coil.transform.Transformation

class SpoilerBlur : Transformation {
    override val cacheKey: String = "spoiler-blur"

    override suspend fun transform(input: Bitmap, size: Size): Bitmap {
        var result = input
        repeat(4) {
            val w = (result.width / 2).coerceAtLeast(1)
            val h = (result.height / 2).coerceAtLeast(1)
            result = Bitmap.createScaledBitmap(result, w, h, true)
        }
        val smoothed = Bitmap.createBitmap(input.width, input.height, Bitmap.Config.ARGB_8888)
        val canvas = android.graphics.Canvas(smoothed)
        val paint = Paint().apply { isFilterBitmap = true }
        canvas.drawBitmap(result, null, android.graphics.Rect(0, 0, smoothed.width, smoothed.height), paint)
        return smoothed
    }
}

/**
 * PostCard — stateless native Compose restyle of the web feed card: vote rail,
 * author row with verified badge, body, plugin slots, media grid (spoiler
 * parity), action row, inline comments. The feed screen owns vote/save state.
 */

internal val cardShape = RoundedCornerShape(12.dp)
internal val mediaShape = RoundedCornerShape(10.dp)

/** Deterministic avatar hue per username (stable fallback, web parity). */
internal fun hueFor(username: String): Float {
    var hash = 0
    for (ch in username) hash = hash * 31 + ch.code
    return (hash and 0xFF).toFloat() / 255f * 360f
}

@Composable
fun VerifiedBadge(size: Int = 16, modifier: Modifier = Modifier) {
    androidx.compose.material3.Icon(
        imageVector = ArtaIcons.rosetteDiscountCheck,
        contentDescription = "Verified",
        tint = Color(0xFF208BEE),
        modifier = modifier
            .size(size.dp)
            .offset(y = (-1.5).dp),
    )
}


@Composable
internal fun VoteRail(voted: Boolean, voteCount: Int, onVote: () -> Unit) {
    val arta = LocalArta.current
    // Vote bounce: spring scale burst on the filled moment (web parity beat).
    val bounce = remember { androidx.compose.animation.core.Animatable(1f) }
    LaunchedEffect(voted) {
        if (voted) {
            bounce.snapTo(1.22f)
            bounce.animateTo(
                1f,
                androidx.compose.animation.core.spring(
                    dampingRatio = androidx.compose.animation.core.Spring.DampingRatioMediumBouncy,
                    stiffness = 300f,
                ),
            )
        }
    }
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            modifier = Modifier
                .graphicsLayer {
                    scaleX = bounce.value
                    scaleY = bounce.value
                }
                .size(28.dp)
                .combinedClickable(onClick = onVote),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = if (voted) ArtaIcons.arrowUpFill else ArtaIcons.arrowUp,
                contentDescription = "Upvote",
                tint = if (voted) arta.accent else Color(0xFFA1A1AA),
                modifier = Modifier.size(18.dp),
            )
        }
        Text(
            text = voteCount.toString(),
            style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
            color = if (voted) {
                arta.accent
            } else {
                if (arta.isDark) Color(0xFFD4D4D8) else Color(0xFF52525B)
            },
        )
    }
}

/** Modern ActionRow: comment / unified share & forward / bookmark / edit / delete. */
@Composable
internal fun ActionRow(
    commentCount: Int,
    saved: Boolean,
    isMine: Boolean,
    onComment: () -> Unit,
    onSave: () -> Unit,
    onDelete: () -> Unit,
    onShare: () -> Unit,
    onEdit: (() -> Unit)? = null,
) {
    val arta = LocalArta.current
    var confirmDelete by rememberSaveable { mutableStateOf(false) }
    Row(verticalAlignment = Alignment.CenterVertically) {
        ActionCell(onClick = onComment) {
            Icon(ArtaIcons.messageCircle, "Comments", tint = arta.textHandle, modifier = Modifier.size(17.dp))
            Spacer(Modifier.width(6.dp))
            Text(
                commentCount.toString(),
                style = ArtaTypography.bodyMedium.copy(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
                color = arta.textHandle,
            )
        }
        Spacer(Modifier.width(2.dp))
        ActionCell(onClick = onShare) {
            Icon(ArtaIcons.share2, "Share & Forward", tint = arta.textHandle, modifier = Modifier.size(17.dp))
        }
        Spacer(Modifier.weight(1f))
        ActionCell(onClick = onSave) {
            Icon(
                if (saved) ArtaIcons.bookmarkFill else ArtaIcons.bookmark,
                "Save",
                tint = if (saved) Color(0xFFFF6600) else arta.textHandle,
                modifier = Modifier.size(17.dp),
            )
        }
        if (isMine) {
            if (onEdit != null) {
                Spacer(Modifier.width(2.dp))
                ActionCell(onClick = onEdit) {
                    Icon(
                        ArtaIcons.edit3,
                        "Edit",
                        tint = arta.textHandle,
                        modifier = Modifier.size(17.dp),
                    )
                }
            }
            Spacer(Modifier.width(2.dp))
            ActionCell(
                onClick = {
                    if (!confirmDelete) {
                        confirmDelete = true
                    } else {
                        onDelete()
                    }
                },
                bg = if (confirmDelete) Color(0x1AFF3B30) else Color.Transparent,
            ) {
                Icon(
                    ArtaIcons.trash,
                    "Delete",
                    tint = if (confirmDelete) Color(0xFFFF3B30) else arta.textHandle,
                    modifier = Modifier.size(17.dp),
                )
                if (confirmDelete) {
                    Spacer(Modifier.width(6.dp))
                    Text(
                        "Delete?",
                        style = ArtaTypography.bodyMedium.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                        color = Color(0xFFFF3B30),
                    )
                }
            }
        }
    }
}

@Composable
internal fun ActionCell(
    onClick: () -> Unit,
    bg: Color = Color.Transparent,
    content: @Composable () -> Unit,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .background(bg)
            .clickable(onClick = onClick)
            .padding(horizontal = 9.dp, vertical = 6.dp),
    ) {
        content()
    }
}


internal val WEB_CHECK: ImageVector by lazy {
    androidx.compose.ui.graphics.vector.ImageVector.Builder(
        name = "WebCheck",
        defaultWidth = 24.dp,
        defaultHeight = 24.dp,
        viewportWidth = 24f,
        viewportHeight = 24f,
    ).path(
        fill = SolidColor(Color.White),
    ) {
        moveTo(3.5f, 12.5f)
        lineTo(6f, 10f)
        lineTo(10f, 14f)
        lineTo(18f, 6f)
        lineTo(20.5f, 8.5f)
        lineTo(10f, 19f)
        close()
    }.build()
}







