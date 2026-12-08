package cloud.artemify.mobile.ui

import android.app.Activity
import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import cloud.artemify.mobile.R

@Composable
internal fun AppShellSplashScreen(
    showSplash: Boolean,
    splashAlpha: Animatable<Float, *>,
    splashScale: Animatable<Float, *>,
    logoFillAlpha: Animatable<Float, *>,
    dark: Boolean,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    if (showSplash) {
        Box(
            modifier
                .zIndex(100f)
                .alpha(splashAlpha.value)
                .fillMaxSize()
                .background(arta.background),
            contentAlignment = Alignment.Center,
        ) {
            Image(
                painter = painterResource(
                    if (dark) R.drawable.app_logo_full else R.drawable.app_logo,
                ),
                contentDescription = "Artemify",
                modifier = Modifier
                    .height(120.dp)
                    .graphicsLayer {
                        scaleX = splashScale.value
                        scaleY = splashScale.value
                        alpha = logoFillAlpha.value
                    },
            )
        }
    }
}

@Composable
internal fun AppShellOverlays(
    context: Context,
    dmRoom: String?,
    dmMeta: ChatRowView,
    dockedTopOffset: Dp,
    contentPadding: PaddingValues,
    onCloseDm: () -> Unit,
    mediaView: Pair<List<String>, Int>?,
    onDismissMedia: () -> Unit,
    pluginView: PluginRequest?,
    onDismissPlugin: () -> Unit,
    activeStoryAuthor: String?,
    onDismissStory: () -> Unit,
    onAddStory: () -> Unit,
    myUsername: String?,
) {
    // ── Open DM thread overlay (shell-level; sits above tabs and bottom nav) ──
    BackHandler(enabled = dmRoom != null) { onCloseDm() }
    dmRoom?.let { room ->
        Box(
            Modifier
                .zIndex(25f)
                .fillMaxSize()
                .padding(top = dockedTopOffset),
        ) {
            ChatOverlay(
                target = room,
                meta = dmMeta,
                contentPadding = contentPadding,
                onClose = onCloseDm,
            )
        }
    }

    // ── Full-screen media/post viewer overlay ────────────────────────
    mediaView?.let { (images, startAt) ->
        Box(Modifier.fillMaxSize().zIndex(99f)) {
            MediaViewer(
                images = images,
                startAt = startAt,
                onDismiss = onDismissMedia,
            )
        }
    }

    // ── Full-screen plugin viewer overlay (ex-WebView posts) ────────
    pluginView?.let { request ->
        Box(Modifier.fillMaxSize().zIndex(100f)) {
            PluginViewerScreen(
                request = request,
                onDismiss = onDismissPlugin,
            )
        }
    }

    // ── Full-screen global story viewer overlay ────────
    activeStoryAuthor?.let { author ->
        Box(Modifier.fillMaxSize().zIndex(101f)) {
            StoryViewerDialog(
                stories = StoriesStore.storiesState.value,
                initialAuthor = author,
                myUsername = myUsername,
                onDismiss = onDismissStory,
                onDeleteStory = { deletedId ->
                    StoriesStore.storiesState.value = StoriesStore.storiesState.value.filter { it.id != deletedId }
                },
                onAddStory = onAddStory,
            )
        }
    }

    // ── Full-screen In-App Storefront Overlay (Onboarding, Stage, Studio) ──
    when (cloud.artemify.mobile.data.StorefrontRepository.activeScreen) {
        cloud.artemify.mobile.data.StoreScreen.ONBOARDING -> {
            Box(Modifier.fillMaxSize().zIndex(95f)) {
                StoreOnboardingScreen(
                    onBack = { cloud.artemify.mobile.data.StorefrontRepository.closeStore() },
                    onStoreCreated = { cloud.artemify.mobile.data.StorefrontRepository.openStage() },
                )
            }
        }
        cloud.artemify.mobile.data.StoreScreen.STAGE -> {
            val activeStore = cloud.artemify.mobile.data.StorefrontRepository.currentStore ?: cloud.artemify.mobile.data.StorefrontLayout(
                id = "merchant_store",
                vendorId = "merchant",
                storeName = "Official Store",
                storeHandle = "artemify.cloud/@store",
                avatarUrl = "",
                bannerUrl = "",
            )
            Box(Modifier.fillMaxSize().zIndex(95f)) {
                StorefrontStageScreen(
                    store = activeStore,
                    isOwner = cloud.artemify.mobile.data.StorefrontRepository.isOwner,
                    onBack = { cloud.artemify.mobile.data.StorefrontRepository.closeStore() },
                    onOpenStudio = { cloud.artemify.mobile.data.StorefrontRepository.openStudio() },
                )
            }
        }
        cloud.artemify.mobile.data.StoreScreen.STUDIO -> {
            val activeStore = cloud.artemify.mobile.data.StorefrontRepository.currentStore ?: cloud.artemify.mobile.data.StorefrontLayout(
                id = "merchant_store",
                vendorId = "merchant",
                storeName = "Official Store",
                storeHandle = "artemify.cloud/@store",
                avatarUrl = "",
                bannerUrl = "",
            )
            Box(Modifier.fillMaxSize().zIndex(95f)) {
                StoreStudioScreen(
                    store = activeStore,
                    onBack = { cloud.artemify.mobile.data.StorefrontRepository.openStage() },
                    onLivePreview = { cloud.artemify.mobile.data.StorefrontRepository.openStage() },
                )
            }
        }
        cloud.artemify.mobile.data.StoreScreen.NONE -> { /* No store overlay */ }
    }

    // ── App-wide persistent cinema player overlay ──────
    CinemaPlayerGlobalHost()

    // ── App-wide persistent audio / music / voice player overlay ──────
    AudioPlayerGlobalHost()

    // ── Passcode Lock overlay (rides above everything when app is locked) ──
    val isAppLocked = PasscodeManager.isLockedState.value
    BackHandler(enabled = isAppLocked) {
        (context as? Activity)?.moveTaskToBack(true)
    }
    if (isAppLocked) {
        Box(Modifier.fillMaxSize().zIndex(120f)) {
            LockScreenOverlay(
                onUnlocked = { PasscodeManager.unlock() },
            )
        }
    }
}
