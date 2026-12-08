package cloud.artemify.mobile.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.components.ConfettiCelebration
import cloud.artemify.mobile.ui.store.onboarding.ApprovedFeatureCard
import cloud.artemify.mobile.ui.store.onboarding.StoreOnboardingState
import cloud.artemify.mobile.ui.store.onboarding.StoreOnboardingStepBusiness
import cloud.artemify.mobile.ui.store.onboarding.StoreOnboardingStepIdentity
import cloud.artemify.mobile.ui.store.onboarding.StoreOnboardingStepSocial
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors

/**
 * StoreOnboardingScreen — Luxury Storefront Setup Wizard.
 * Starts with celebratory Congratulations Welcome Stage with vibrant confetti,
 * followed by 3-phase configuration connecting directly to Saleor-Rust.
 */
@Composable
fun StoreOnboardingScreen(
    contentPadding: PaddingValues = PaddingValues(0.dp),
    onBack: () -> Unit = {},
    onStoreCreated: () -> Unit = {},
) {
    val colors = rememberShopColors()
    val context = androidx.compose.ui.platform.LocalContext.current
    var state by remember { mutableStateOf(StoreOnboardingState()) }
    var currentStep by remember { mutableIntStateOf(0) } // 0 = Congratulations, 1 = Identity, 2 = Business, 3 = Social
    var showConfetti by remember { mutableStateOf(true) }
    var isSubmitting by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.background)
            .statusBarsPadding(),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .navigationBarsPadding()
                .padding(
                    top = 8.dp,
                    bottom = 16.dp,
                    start = 16.dp,
                    end = 16.dp,
                ),
        ) {
            // ── Top Navigation Bar ──────────────────────────────────────────
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                // Back or Previous Button
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.surfaceElevated)
                        .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                        .clickable {
                            if (currentStep > 0) {
                                currentStep -= 1
                            } else {
                                onBack()
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("‹", fontSize = 24.sp, color = colors.textPrimary, fontWeight = FontWeight.Bold)
                }

                // Header / Step Indicator
                if (currentStep == 0) {
                    Text(
                        text = "MERCHANT CLEARANCE",
                        style = ArtaTypography.labelSmall.copy(
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            letterSpacing = 1.2.sp,
                            fontSize = 11.sp,
                        ),
                        color = colors.textSecondary,
                    )
                } else {
                    Row(
                        modifier = Modifier.weight(1f).padding(horizontal = 20.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        for (step in 1..3) {
                            val isFinished = step < currentStep
                            val isCurrent = step == currentStep
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(4.dp)
                                    .clip(RoundedCornerShape(2.dp))
                                    .background(
                                        when {
                                            isFinished || isCurrent -> colors.accent
                                            else -> colors.border
                                        },
                                    ),
                            )
                        }
                    }
                }

                // Replay Celebration Effect
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.surfaceElevated)
                        .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                        .clickable { showConfetti = true },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.sparklesFill,
                        contentDescription = "Celebrate",
                        tint = colors.textPrimary,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }

            Spacer(Modifier.height(18.dp))

            // ── Step Content (Scrollable) ───────────────────────────────────
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
            ) {
                AnimatedContent(
                    targetState = currentStep,
                    transitionSpec = { fadeIn() togetherWith fadeOut() },
                    label = "OnboardingStepTransition",
                ) { step ->
                    when (step) {
                        0 -> StoreOnboardingCongratulationsStep(
                            onStart = { currentStep = 1 },
                            colors = colors,
                        )
                        1 -> StoreOnboardingStepIdentity(
                            state = state,
                            onStateChange = { state = it },
                        )
                        2 -> StoreOnboardingStepBusiness(
                            state = state,
                            onStateChange = { state = it },
                        )
                        3 -> StoreOnboardingStepSocial(
                            state = state,
                            onStateChange = { state = it },
                        )
                    }
                }
            }

            Spacer(Modifier.height(16.dp))

            // ── Bottom Action Button ────────────────────────────────────────
            val isNextEnabled = when (currentStep) {
                0 -> true
                1 -> state.isStep1Valid
                2 -> state.isStep2Valid
                3 -> state.isAllValid
                else -> false
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (isNextEnabled) colors.accent else colors.surfaceElevated)
                    .border(
                        1.dp,
                        if (isNextEnabled) colors.accent else colors.border,
                        RoundedCornerShape(14.dp),
                    )
                    .clickable(enabled = isNextEnabled && !isSubmitting) {
                        when (currentStep) {
                            0 -> currentStep = 1
                            1 -> currentStep = 2
                            2 -> currentStep = 3
                            3 -> {
                                isSubmitting = true
                                saveActiveStoreHandle(context, state.handle.trim())
                                StorefrontRepository.createStore(
                                    name = state.storeName.trim(),
                                    handle = state.handle.trim(),
                                    bio = state.bio.trim(),
                                    avatarUrl = state.logoUri ?: "",
                                    bannerUrl = state.bannerUri ?: "",
                                    onComplete = {
                                        isSubmitting = false
                                        onStoreCreated()
                                    },
                                )
                            }
                        }
                    },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = when {
                        isSubmitting -> "INITIALIZING STOREFRONT..."
                        currentStep == 0 -> "LET'S BUILD MY STOREFRONT"
                        currentStep == 3 -> "LAUNCH STOREFRONT"
                        else -> "CONTINUE TO NEXT PHASE"
                    },
                    style = ArtaTypography.titleSmall.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        letterSpacing = 0.8.sp,
                    ),
                    color = if (isNextEnabled) colors.onAccent else colors.textSecondary,
                )
            }
        }

        // ── Confetti Celebration Particle Overlay ───────────────────────────
        ConfettiCelebration(
            isPlaying = showConfetti,
            onFinished = { showConfetti = false },
        )
    }
}

@Composable
private fun StoreOnboardingCongratulationsStep(
    onStart: () -> Unit,
    colors: ShopThemeColors,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // Clearance Badge
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(20.dp))
                .background(colors.surfaceElevated)
                .border(1.dp, colors.border, RoundedCornerShape(20.dp))
                .padding(horizontal = 14.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF00E676)),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "APPLICATION APPROVED • OFFICIAL MERCHANT",
                    style = ArtaTypography.labelSmall.copy(
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                        fontFamily = FontFamily.Monospace,
                    ),
                    color = colors.textPrimary,
                )
            }
        }

        Spacer(Modifier.height(22.dp))

        // Center Sparkle Card
        Box(
            modifier = Modifier
                .size(68.dp)
                .clip(RoundedCornerShape(18.dp))
                .background(colors.surfaceElevated)
                .border(1.dp, colors.accent.copy(alpha = 0.4f), RoundedCornerShape(18.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = ArtaIcons.sparklesFill,
                contentDescription = null,
                tint = colors.textPrimary,
                modifier = Modifier.size(30.dp),
            )
        }

        Spacer(Modifier.height(18.dp))

        Text(
            text = "Congratulations!",
            style = ArtaTypography.titleLarge.copy(
                fontWeight = FontWeight.Bold,
                fontSize = 26.sp,
                letterSpacing = (-0.5).sp,
            ),
            color = colors.textPrimary,
        )

        Spacer(Modifier.height(8.dp))

        Text(
            text = "Your merchant application has been approved by the Artemify team. You are now verified to establish your independent storefront on Artemify Cloud.",
            style = ArtaTypography.bodyMedium.copy(
                fontSize = 13.sp,
                lineHeight = 19.sp,
            ),
            color = colors.textSecondary,
            textAlign = TextAlign.Center,
            modifier = Modifier.padding(horizontal = 12.dp),
        )

        Spacer(Modifier.height(24.dp))

        // 3 Feature Cards
        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            ApprovedFeatureCard(
                title = "Independent Multi-Vendor Warehousing",
                description = "Dedicated stock levels, custom SKUs, and isolated inventory sync powered by Saleor-Rust.",
                icon = ArtaIcons.check,
                colors = colors,
            )
            ApprovedFeatureCard(
                title = "Server-Driven Dynamic UI Engine",
                description = "Full creative control over layouts, banners, re-usable blocks, and multi-page routing.",
                icon = ArtaIcons.sliders,
                colors = colors,
            )
            ApprovedFeatureCard(
                title = "Verified Provenance & Automated Payouts",
                description = "Decentralized cryptographic provenance tags and automated sub-order splitting.",
                icon = ArtaIcons.shield,
                colors = colors,
            )
        }
    }
}
