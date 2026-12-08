package cloud.artemify.mobile.ui.storefront

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.StorefrontLayout
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import coil.compose.AsyncImage

/**
 * Clean, modern Storefront Header — Theme-reactive (supports Dark & Light Mode).
 */
@Composable
fun InstagramStoreHeader(
    store: StorefrontLayout,
    isOwner: Boolean,
    colors: ShopThemeColors,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 6.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // Store Avatar
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .border(1.5.dp, colors.border, CircleShape)
                    .background(colors.surfaceElevated),
                contentAlignment = Alignment.Center,
            ) {
                if (store.avatarUrl.isNotBlank()) {
                    AsyncImage(
                        model = store.avatarUrl,
                        contentDescription = store.storeName,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                } else {
                    Icon(
                        imageVector = ArtaIcons.store,
                        contentDescription = null,
                        tint = colors.textSecondary,
                        modifier = Modifier.size(28.dp),
                    )
                }
            }

            Spacer(Modifier.width(14.dp))

            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = store.storeName,
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold, fontSize = 16.sp),
                        color = colors.textPrimary,
                    )
                    if (store.isVerified) {
                        Spacer(Modifier.width(4.dp))
                        Icon(
                            imageVector = ArtaIcons.check,
                            contentDescription = "Verified",
                            tint = colors.textPrimary,
                            modifier = Modifier.size(14.dp),
                        )
                    }
                }

                Text(
                    text = "artemify.cloud/@${store.storeHandle}",
                    style = ArtaTypography.labelSmall.copy(fontSize = 12.sp),
                    color = colors.textSecondary,
                )
            }

            // Share / Action Button
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(8.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.link,
                    contentDescription = "Share",
                    tint = colors.textPrimary,
                    modifier = Modifier.size(15.dp),
                )
            }
        }

        if (store.storeBio.isNotBlank()) {
            Spacer(Modifier.height(10.dp))
            Text(
                text = store.storeBio,
                style = ArtaTypography.bodySmall.copy(fontSize = 12.sp, lineHeight = 16.sp),
                color = colors.textSecondary,
            )
        }
    }
}
