package cloud.artemify.mobile.ui.storefront

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.MarketplaceProduct
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import coil.compose.AsyncImage

@Composable
fun InstagramProductCard(
    product: MarketplaceProduct,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var isSaved by remember { mutableStateOf(false) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable { onClick() },
    ) {
        // ── Image Container (Instagram 4:5 Aspect Ratio) ────────────
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(0.85f)
                .clip(RoundedCornerShape(12.dp))
                .background(Color(0xFF141419))
                .border(1.dp, Color(0xFF22222A), RoundedCornerShape(12.dp)),
        ) {
            AsyncImage(
                model = product.imageUrl,
                contentDescription = product.title,
                modifier = Modifier.fillMaxSize(),
                contentScale = ContentScale.Crop,
            )

            // Save / Wishlist Button
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp)
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.55f))
                    .clickable { isSaved = !isSaved },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (isSaved) ArtaIcons.bookmarkFill else ArtaIcons.bookmark,
                    contentDescription = "Save",
                    tint = Color.White,
                    modifier = Modifier.size(13.dp),
                )
            }

            // Discount Badge (if any)
            product.discountPercent?.let { discount ->
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(8.dp)
                        .clip(RoundedCornerShape(4.dp))
                        .background(Color.White)
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                ) {
                    Text(
                        text = "-$discount%",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.Black,
                    )
                }
            }
        }

        Spacer(Modifier.height(8.dp))

        // ── Price & Title ───────────────────────────────────────────
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = product.priceFormatted,
                style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
                color = Color.White,
            )
            product.originalPriceFormatted?.let { orig ->
                Spacer(Modifier.width(6.dp))
                Text(
                    text = orig,
                    style = ArtaTypography.labelSmall.copy(
                        fontSize = 11.sp,
                        textDecoration = TextDecoration.LineThrough,
                    ),
                    color = Color(0xFF6E6E7A),
                )
            }
        }

        Spacer(Modifier.height(2.dp))

        Text(
            text = product.title,
            style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
            color = Color(0xFF9E9EA8),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
