package cloud.artemify.mobile.ui.store.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors

@Composable
fun LuxuryInputField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    prefix: String? = null,
    singleLine: Boolean = true,
    minHeight: Int = 48,
) {
    val colors = rememberShopColors()

    Column(modifier = modifier.fillMaxWidth()) {
        Text(
            text = label,
            style = ArtaTypography.labelMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.sp,
                letterSpacing = 0.4.sp,
            ),
            color = colors.textPrimary,
        )
        Spacer(Modifier.height(7.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(colors.surfaceElevated)
                .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                .padding(horizontal = 14.dp, vertical = if (singleLine) 13.dp else 12.dp),
            verticalAlignment = if (singleLine) Alignment.CenterVertically else Alignment.Top,
        ) {
            if (prefix != null) {
                Text(
                    text = prefix,
                    style = ArtaTypography.bodyMedium.copy(fontSize = 13.sp),
                    color = colors.textSecondary,
                )
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = singleLine,
                textStyle = ArtaTypography.bodyMedium.copy(
                    color = colors.textPrimary,
                    fontSize = 13.sp,
                ),
                cursorBrush = SolidColor(colors.textPrimary),
                decorationBox = { inner ->
                    Box(modifier = Modifier.fillMaxWidth()) {
                        if (value.isEmpty()) {
                            Text(
                                text = placeholder,
                                style = ArtaTypography.bodyMedium.copy(fontSize = 13.sp),
                                color = colors.textSecondary.copy(alpha = 0.7f),
                            )
                        }
                        inner()
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
fun LuxuryStepHeader(
    stepNumber: Int,
    title: String,
    subtitle: String,
) {
    val colors = rememberShopColors()

    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = "PHASE 0$stepNumber",
            style = ArtaTypography.labelSmall.copy(
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.2.sp,
            ),
            color = colors.textSecondary,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = title,
            style = ArtaTypography.titleMedium.copy(
                fontWeight = FontWeight.Bold,
                fontSize = 19.sp,
            ),
            color = colors.textPrimary,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            text = subtitle,
            style = ArtaTypography.bodySmall.copy(
                fontSize = 12.sp,
                lineHeight = 17.sp,
            ),
            color = colors.textSecondary,
        )
    }
}

@Composable
fun ApprovedFeatureCard(
    title: String,
    description: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    colors: cloud.artemify.mobile.ui.storefront.ShopThemeColors = rememberShopColors(),
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(colors.surfaceElevated)
            .border(1.dp, colors.border, RoundedCornerShape(12.dp))
            .padding(14.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(colors.surface)
                .border(1.dp, colors.border, RoundedCornerShape(8.dp)),
            contentAlignment = Alignment.Center,
        ) {
            androidx.compose.material3.Icon(
                imageVector = icon,
                contentDescription = null,
                tint = colors.textPrimary,
                modifier = Modifier.size(14.dp),
            )
        }
        Spacer(Modifier.padding(start = 12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold, fontSize = 13.sp),
                color = colors.textPrimary,
            )
            Spacer(Modifier.height(3.dp))
            Text(
                text = description,
                style = ArtaTypography.bodySmall.copy(fontSize = 11.sp, lineHeight = 16.sp),
                color = colors.textSecondary,
            )
        }
    }
}
