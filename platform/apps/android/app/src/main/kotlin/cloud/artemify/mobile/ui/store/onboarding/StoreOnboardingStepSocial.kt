package cloud.artemify.mobile.ui.store.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage

@Composable
fun StoreOnboardingStepSocial(
    state: StoreOnboardingState,
    onStateChange: (StoreOnboardingState) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()

    Column(modifier = modifier.fillMaxWidth()) {
        LuxuryStepHeader(
            stepNumber = 3,
            title = "Channels & Final Review",
            subtitle = "Connect external presence and inspect your storefront preview before launching.",
        )

        Spacer(Modifier.height(20.dp))

        // ── Social & Web Inputs ────────────────────────────────────
        LuxuryInputField(
            label = "INSTAGRAM",
            value = state.instagramHandle,
            onValueChange = { onStateChange(state.copy(instagramHandle = it)) },
            placeholder = "your_brand_handle",
            prefix = "@",
        )

        Spacer(Modifier.height(14.dp))

        LuxuryInputField(
            label = "LINKEDIN",
            value = state.linkedinUrl,
            onValueChange = { onStateChange(state.copy(linkedinUrl = it)) },
            placeholder = "linkedin.com/company/brand or /in/handle",
            prefix = "https://",
        )

        Spacer(Modifier.height(14.dp))

        LuxuryInputField(
            label = "OFFICIAL WEBSITE / PORTFOLIO",
            value = state.websiteUrl,
            onValueChange = { onStateChange(state.copy(websiteUrl = it)) },
            placeholder = "brand.studio or portfolio.io",
            prefix = "https://",
        )

        Spacer(Modifier.height(14.dp))

        LuxuryInputField(
            label = "X / TELEGRAM COMMUNITY",
            value = state.telegramOrX,
            onValueChange = { onStateChange(state.copy(telegramOrX = it)) },
            placeholder = "channel_or_handle",
            prefix = "@",
        )

        Spacer(Modifier.height(24.dp))

        // ── Luxury Live Preview Card ───────────────────────────────
        Text(
            text = "LIVE STOREFRONT PREVIEW",
            style = ArtaTypography.labelMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.sp,
                letterSpacing = 0.5.sp,
            ),
            color = colors.textPrimary,
        )

        Spacer(Modifier.height(10.dp))

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(colors.surfaceElevated)
                .border(1.dp, colors.border, RoundedCornerShape(16.dp))
                .padding(16.dp),
        ) {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    // Avatar Preview
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(CircleShape)
                            .background(colors.surface)
                            .border(1.dp, colors.border, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (!state.logoUri.isNullOrBlank()) {
                            AsyncImage(
                                model = state.logoUri,
                                contentDescription = null,
                                modifier = Modifier.size(46.dp),
                                contentScale = ContentScale.Crop,
                            )
                        } else {
                            Icon(
                                imageVector = ArtaIcons.store,
                                contentDescription = null,
                                tint = colors.textSecondary,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }

                    Spacer(Modifier.width(12.dp))

                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = if (state.storeName.isBlank()) "Untitled Storefront" else state.storeName,
                                style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                color = colors.textPrimary,
                            )
                            Spacer(Modifier.width(4.dp))
                            Icon(
                                imageVector = ArtaIcons.check,
                                contentDescription = "Verified",
                                tint = colors.textPrimary,
                                modifier = Modifier.size(14.dp),
                            )
                        }
                        Text(
                            text = "artemify.cloud/@${if (state.handle.isBlank()) "store" else state.handle}",
                            style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                            color = colors.textSecondary,
                        )
                    }
                }

                Spacer(Modifier.height(10.dp))

                // Specialty Tag
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = state.effectiveSellerType,
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Medium),
                        color = colors.textPrimary,
                    )
                }

                if (state.bio.isNotBlank()) {
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = state.bio,
                        style = ArtaTypography.bodySmall.copy(fontSize = 12.sp, lineHeight = 16.sp),
                        color = colors.textSecondary,
                        maxLines = 3,
                    )
                }
            }
        }
    }
}
