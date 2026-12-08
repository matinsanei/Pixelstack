package cloud.artemify.mobile.ui.store.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors

@Composable
fun StoreOnboardingStepBusiness(
    state: StoreOnboardingState,
    onStateChange: (StoreOnboardingState) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Column(modifier = modifier.fillMaxWidth()) {
        LuxuryStepHeader(
            stepNumber = 2,
            title = "Business Model & Story",
            subtitle = "Define your merchant specialization and share your brand ethos.",
        )

        Spacer(Modifier.height(20.dp))

        // ── Merchant Specialization ─────────────────────────────────
        Text(
            text = "MERCHANT SPECIALTY",
            style = ArtaTypography.labelMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.sp,
                letterSpacing = 0.5.sp,
            ),
            color = colors.textPrimary,
        )

        Spacer(Modifier.height(10.dp))

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SELLER_TYPES.forEach { type ->
                val isSelected = state.sellerType == type
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isSelected) colors.surfaceElevated else colors.surface)
                        .border(
                            1.dp,
                            if (isSelected) colors.accent else colors.border,
                            RoundedCornerShape(12.dp),
                        )
                        .clickable { onStateChange(state.copy(sellerType = type)) }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = type,
                        style = ArtaTypography.bodyMedium.copy(
                            fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                            fontSize = 13.sp,
                        ),
                        color = if (isSelected) colors.textPrimary else colors.textSecondary,
                    )

                    if (isSelected) {
                        Icon(
                            imageVector = ArtaIcons.check,
                            contentDescription = "Selected",
                            tint = colors.textPrimary,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }
            }
        }

        // Custom seller type text input if custom selected
        if (state.sellerType == "Custom Specification") {
            Spacer(Modifier.height(12.dp))
            LuxuryInputField(
                label = "TYPE YOUR CUSTOM SPECIALTY",
                value = state.customSellerType,
                onValueChange = { onStateChange(state.copy(customSellerType = it)) },
                placeholder = "e.g. Bespoke Jewelry, Game Dev Assets, Consultancy",
            )
        }

        Spacer(Modifier.height(20.dp))

        // ── Brand Bio / Manifesto ───────────────────────────────────
        LuxuryInputField(
            label = "STORE BIO & MANIFESTO",
            value = state.bio,
            onValueChange = { onStateChange(state.copy(bio = it)) },
            placeholder = "Briefly introduce your creations, craftsmanship, dispatch timeline, or bespoke commission offerings...",
            singleLine = false,
        )
    }
}
