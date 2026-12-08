package cloud.artemify.mobile.ui

import android.annotation.SuppressLint
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.util.lerp
import androidx.compose.ui.viewinterop.AndroidView
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.PluginRequest
import cloud.artemify.mobile.ui.PluginViewerScreen
import coil.compose.AsyncImage
import kotlin.math.roundToInt
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.put
import org.json.JSONObject

/**
 * PluginViewerScreen — container-transform full-screen plugin viewer.
 *
 * The feed's peek card is a pure native preview (no WebView — the WebView
 * was laggy, mis-measured height and missed theme classes). Opening morphs
 * that preview rect into a full-screen native shell over a dimmed scrim,
 * runs the real Artemis artifact there, and reverses the morph on dismiss.
 * The host page receives the active dark/light classes so published
 * components honor both palettes.
 */

private val pluginMainHandler = Handler(Looper.getMainLooper())

data class PluginRequest(
    val componentId: String,
    val title: String,
    val subtitle: String,
    val props: JsonObject?,
    /** On-screen rect of the peek card (compose root px) — drives the morph. */
    val origin: Rect = Rect.Zero,
    val cover: String = "",
)

private class PluginBridge(
    private val onReady: () -> Unit,
) {
    @JavascriptInterface
    fun onPayload(json: String) {
        pluginMainHandler.post {
            runCatching {
                val payload = JSONObject(json)
                if (payload.optString("type") == "arta-ready") onReady()
            }
        }
    }
}

/** Human label for known plugin slugs; generic otherwise. */
fun pluginLabel(slug: String): String = when (slug) {
    "poll" -> "Poll"
    "quiz" -> "Quiz"
    "mini-shop" -> "Mini Shop"
    "product-launch" -> "Product Launch"
    "discount-quiz" -> "Discount Quiz"
    else -> slug.split('-', '_').filter { it.isNotEmpty() }.joinToString(" ").trim()
        .ifEmpty { "Plugin" }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PluginViewerScreen(request: PluginRequest, onDismiss: () -> Unit) {
    val arta = LocalArta.current
    val context = LocalContext.current
    val density = LocalDensity.current
    val scope = rememberCoroutineScope()
    var ready by remember { mutableStateOf(false) }
    var artifact by remember { mutableStateOf<Pair<String, String?>?>(null) }
    var mounted by remember { mutableStateOf(false) }
    var closing by remember { mutableStateOf(false) }
    var rootPx by remember { mutableStateOf(IntSize.Zero) }

    val progress = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        progress.animateTo(1f, tween(360, easing = FastOutSlowInEasing))
    }
    fun closeAnimated() {
        if (closing) return
        closing = true
        scope.launch {
            progress.animateTo(0f, tween(280, easing = FastOutSlowInEasing))
            onDismiss()
        }
    }
    BackHandler(onBack = ::closeAnimated)

    LaunchedEffect(request.componentId) {
        try {
            // The request may carry a slug (peek cards) — resolve it through
            // the published-component catalog (60s TTL, web parity).
            val resolved = AppGraph.api.pluginPlugins()[request.componentId] ?: request.componentId
            val (code, css) = AppGraph.api.artifact(resolved)
            artifact = code to css
        } catch (err: Exception) {
            Toast.makeText(context, "Plugin failed to load", Toast.LENGTH_SHORT).show()
        }
    }

    val webView = remember {
        @SuppressLint("SetJavaScriptEnabled")
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = false
            settings.allowFileAccess = true
            isVerticalScrollBarEnabled = true
            setBackgroundColor(android.graphics.Color.TRANSPARENT)
        }
    }

    DisposableEffect(webView) {
        onDispose {
            pluginMainHandler.post {
                webView.stopLoading()
                webView.destroy()
            }
        }
    }

    val p = progress.value
    val orig = request.origin
    val hasOrigin = orig.width > 0f && orig.height > 0f
    val wRoot = rootPx.width.toFloat()
    val hRoot = rootPx.height.toFloat()
    val left = if (hasOrigin) lerp(orig.left, 0f, p) else wRoot * 0.1f
    val top = if (hasOrigin) lerp(orig.top, 0f, p) else hRoot * 0.2f
    val w = if (hasOrigin) lerp(orig.width, wRoot, p) else wRoot * 0.8f
    val h = if (hasOrigin) lerp(orig.height, hRoot, p) else hRoot * 0.6f
    val radius = lerp(12f, 0f, p)
    val scrim = p * (if (arta.isDark) 0.55f else 0.42f)
    val ghostAlpha = (1f - p * 1.4f).coerceIn(0f, 1f)
    val contentAlpha = ((p - 0.55f) / 0.45f).coerceIn(0f, 1f)

    Box(
        Modifier
            .fillMaxSize()
            .onSizeChanged { rootPx = it },
    ) {
        // Dimmed scrim behind the morphing surface.
        Box(
            Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = scrim))
                .clickable(enabled = !closing, onClick = ::closeAnimated),
        )
        // Morphing surface: peek-card rect → full screen.
        Box(
            Modifier
                .offset { IntOffset(left.roundToInt(), top.roundToInt()) }
                .size(with(density) { w.toDp() }, with(density) { h.toDp() })
                .clip(RoundedCornerShape(with(density) { (radius / density.density).dp }))
                .background(arta.surfaceMuted),
        ) {
            // Ghost of the peek card fades out while the shell fades in.
            Column(
                Modifier
                    .fillMaxSize()
                    .alpha(ghostAlpha),
            ) {
                if (request.cover.isNotEmpty()) {
                    AsyncImage(
                        model = request.cover,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f),
                    )
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(arta.surfaceMuted)
                        .padding(12.dp),
                ) {
                    Text(request.title, color = arta.textPrimary, fontSize = 14.sp, maxLines = 1)
                    Spacer(Modifier.weight(1f))
                    Text(
                        request.subtitle,
                        style = ArtaTypography.labelSmall,
                        color = arta.accent,
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(arta.accent.copy(alpha = 0.12f))
                            .padding(horizontal = 7.dp, vertical = 1.dp),
                    )
                }
            }
        }
        // Full-screen shell fades in above the ghost.
        Box(
            Modifier
                .fillMaxSize()
                .alpha(contentAlpha),
        ) {
            Column(
                Modifier
                    .statusBarsPadding()
                    .background(arta.background)
                    .fillMaxSize(),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(56.dp)
                        .padding(horizontal = 8.dp),
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(arta.surfaceMuted)
                            .clickable(enabled = !closing, onClick = ::closeAnimated),
                    ) {
                        Icon(ArtaIcons.close, "Close", tint = arta.textPrimary, modifier = Modifier.size(16.dp))
                    }
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text(request.title, color = arta.textPrimary, fontSize = 15.sp, maxLines = 1)
                        Text(request.subtitle, color = arta.textHandle, fontSize = 11.sp)
                    }
                }
                Box(
                    Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    contentAlignment = Alignment.Center,
                ) {
                    AndroidView(
                        factory = {
                            webView.apply {
                                addJavascriptInterface(PluginBridge(onReady = { ready = true }), "ArtaBridge")
                                loadUrl("file:///android_asset/plugin-runtime/index.html")
                            }
                        },
                        update = { view ->
                            if (ready && !mounted) {
                                val current = artifact ?: return@AndroidView
                                mounted = true
                                val payload = JSONObject()
                                    .put("type", "arta-mount")
                                    .put("id", "fullscreen")
                                    .put("code", current.first)
                                    .put("css", current.second ?: "")
                                    .put("props", request.props?.let { JSONObject(it.toString()) } ?: JSONObject())
                                view.evaluateJavascript("window.postMessage(" + JSONObject.quote(payload.toString()) + ",'*')", null)
                                // Theme sync for published components (tailwind dark:).
                                val hex = String.format("#%06X", 0xFFFFFF and arta.background.toArgb())
                                val cls = if (arta.isDark) "add" else "remove"
                                view.evaluateJavascript(
                                    "try{document.documentElement.classList." + cls + "('dark');document.body.style.background='" + hex + "'}catch(i){}",
                                    null,
                                )
                            }
                        },
                        modifier = Modifier.fillMaxSize(),
                    )
                    if (!ready || artifact == null) {
                        CircularProgressIndicator(color = arta.accent, modifier = Modifier.size(26.dp))
                    }
                }
            }
        }
    }
}

