package cloud.artemify.mobile.ui

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.StorefrontLayout
import cloud.artemify.mobile.ui.cms.CmsStudioScreen

/**
 * StoreStudioScreen — Delegate entry point to CmsStudioScreen.
 */
@Composable
fun StoreStudioScreen(
    store: StorefrontLayout,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    onBack: () -> Unit = {},
    onLivePreview: () -> Unit = {},
) {
    CmsStudioScreen(
        store = store,
        contentPadding = contentPadding,
        onBack = onBack,
        onLivePreview = onLivePreview,
    )
}
