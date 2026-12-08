package cloud.artemify.mobile.ui.store.onboarding

import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import java.io.File
import java.io.IOException

@Composable
fun StoreOnboardingStepIdentity(
    state: StoreOnboardingState,
    onStateChange: (StoreOnboardingState) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var isUploadingBanner by remember { mutableStateOf(false) }
    var isUploadingAvatar by remember { mutableStateOf(false) }

    val bannerPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent(),
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        // Set local preview immediately so the user sees the photo right away
        onStateChange(state.copy(bannerUri = uri.toString()))
        scope.launch {
            isUploadingBanner = true
            val staged = File(context.cacheDir, "store-banner-${System.currentTimeMillis()}.jpg")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read chosen image")

                // Upload to public hub-media bucket via uploadSpaceAvatar
                val remoteUrl = AppGraph.api.uploadSpaceAvatar(staged)
                if (!remoteUrl.isNullOrBlank()) {
                    onStateChange(state.copy(bannerUri = remoteUrl))
                }
            } catch (e: Exception) {
                // Keep local preview if upload failed
            } finally {
                staged.delete()
                isUploadingBanner = false
            }
        }
    }

    val avatarPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent(),
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        // Set local preview immediately so the user sees the photo right away
        onStateChange(state.copy(logoUri = uri.toString()))
        scope.launch {
            isUploadingAvatar = true
            val staged = File(context.cacheDir, "store-logo-${System.currentTimeMillis()}.jpg")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read chosen image")

                // Upload to public hub-media bucket via uploadSpaceAvatar
                val remoteUrl = AppGraph.api.uploadSpaceAvatar(staged)
                if (!remoteUrl.isNullOrBlank()) {
                    onStateChange(state.copy(logoUri = remoteUrl))
                }
            } catch (e: Exception) {
                // Keep local preview if upload failed
            } finally {
                staged.delete()
                isUploadingAvatar = false
            }
        }
    }

    Column(modifier = modifier.fillMaxWidth()) {
        LuxuryStepHeader(
            stepNumber = 1,
            title = "Brand Identity & Visuals",
            subtitle = "Establish your storefront presence with visual branding and an exclusive handle.",
        )

        Spacer(Modifier.height(20.dp))

        // ── Cover Banner & Avatar Card ─────────────────────────────
        Text(
            text = "STORE COVER & AVATAR",
            style = ArtaTypography.labelMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontSize = 11.sp,
                letterSpacing = 0.5.sp,
            ),
            color = colors.textPrimary,
        )

        Spacer(Modifier.height(8.dp))

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 32.dp),
        ) {
            // Banner Rectangular Frame
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(130.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(16.dp))
                    .clickable(enabled = !isUploadingBanner) {
                        bannerPicker.launch("image/*")
                    },
                contentAlignment = Alignment.Center,
            ) {
                if (!state.bannerUri.isNullOrBlank()) {
                    AsyncImage(
                        model = state.bannerUri,
                        contentDescription = "Store Banner",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.35f)),
                    )
                }

                if (isUploadingBanner) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(24.dp),
                        color = colors.accent,
                        strokeWidth = 2.dp,
                    )
                } else {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(20.dp))
                            .background(colors.surface.copy(alpha = 0.85f))
                            .border(1.dp, colors.border, RoundedCornerShape(20.dp))
                            .padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.camera,
                            contentDescription = null,
                            tint = colors.textPrimary,
                            modifier = Modifier.size(14.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (state.bannerUri == null) "Tap to Add Banner" else "Change Banner",
                            style = ArtaTypography.labelSmall.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                            color = colors.textPrimary,
                        )
                    }
                }
            }

            // Avatar Circular Frame (Overlapping bottom start)
            Box(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .offset(x = 16.dp, y = 28.dp)
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(colors.surfaceElevated)
                    .border(2.dp, colors.border, CircleShape)
                    .clickable(enabled = !isUploadingAvatar) {
                        avatarPicker.launch("image/*")
                    },
                contentAlignment = Alignment.Center,
            ) {
                if (!state.logoUri.isNullOrBlank()) {
                    AsyncImage(
                        model = state.logoUri,
                        contentDescription = "Store Logo",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                } else if (isUploadingAvatar) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        color = colors.accent,
                        strokeWidth = 2.dp,
                    )
                } else {
                    Icon(
                        imageVector = ArtaIcons.camera,
                        contentDescription = null,
                        tint = colors.textSecondary,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        // ── Store Name ─────────────────────────────────────────────
        LuxuryInputField(
            label = "STORE NAME",
            value = state.storeName,
            onValueChange = { onStateChange(state.copy(storeName = it)) },
            placeholder = "e.g. Atelier Noir, Zenith Studio",
        )

        Spacer(Modifier.height(16.dp))

        // ── Store Handle / Unique URL ──────────────────────────────
        LuxuryInputField(
            label = "EXCLUSIVE HANDLE / SLUG",
            value = state.handle,
            onValueChange = { input ->
                val clean = input.lowercase()
                    .replace(" ", "_")
                    .filter { it.isLetterOrDigit() || it == '_' }
                onStateChange(state.copy(handle = clean))
            },
            placeholder = "atelier_noir",
            prefix = "artemify.cloud/@",
        )
    }
}
