package cloud.artemify.mobile.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import cloud.artemify.mobile.data.AppGraph

/**
 * LoginWebActivity — the sign-in web surface in its OWN Activity window.
 *
 * Why a separate Activity instead of an in-composition AndroidView: on
 * WebView 155 inside this app the renderer produced a live DOM but never
 * painted a single frame (in-tree, and even in a Compose Dialog window).
 * A plain window with the WebView as the only content view is the one
 * configuration left that bypasses Compose interop entirely.
 *
 * The BFF mints the httpOnly `accessToken` cookie scoped to *.artemify.cloud
 * and accepts the same value as a bearer token, so we watch the cookie jar
 * and finish as soon as it lands.
 */
class LoginWebActivity : ComponentActivity() {

    companion object {
        const val EXTRA_URL = "extra_url"
        const val EXTRA_TOKEN = "extra_token"
        private const val UA =
            "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 " +
                "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
        private const val LOGIN_URL = "https://artemify.cloud/auth/login"
        private val COOKIE_ORIGINS = listOf(
            "https://artemify.cloud",
            "https://www.artemify.cloud",
            "https://api.artemify.cloud",
        )
    }

    private var captured = false

    /** Extracts the accessToken value from a raw `Cookie` header string. */
    private fun accessTokenFrom(cookieHeader: String?): String? =
        cookieHeader
            ?.split(";")
            ?.mapNotNull { part ->
                val eq = part.indexOf('=')
                if (eq <= 0) null else part.substring(0, eq).trim() to part.substring(eq + 1).trim()
            }
            ?.firstOrNull { it.first == "accessToken" }
            ?.second
            ?.takeIf { it.isNotBlank() }

    private fun isAllowedUrl(url: String?): Boolean {
        val uri = runCatching { Uri.parse(url ?: return false) }.getOrNull() ?: return false
        if (uri.scheme?.lowercase() != "https") return false
        val host = uri.host?.lowercase() ?: return false
        return host == "artemify.cloud" ||
            host.endsWith(".artemify.cloud") ||
            host == "accounts.google.com"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (cloud.artemify.mobile.BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        val url = intent.getStringExtra(EXTRA_URL) ?: LOGIN_URL
        if (!isAllowedUrl(url)) {
            finish()
            return
        }
        val bg = 0xFF000000.toInt()
        val fg = 0xFFFAFAFA.toInt()
        val muted = 0xFFA1A1AA.toInt()

        fun label(text: String, size: Float, color: Int): TextView = TextView(this).apply {
            this.text = text
            textSize = size
            setTextColor(color)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(36, 24, 36, 24)
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(bg)
            addView(
                label("Sign in", 20f, fg),
                LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f),
            )
            addView(
                label("Cancel", 14f, muted).apply {
                    setOnClickListener { finish() }
                },
                LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                    ViewGroup.LayoutParams.MATCH_PARENT,
                ),
            )
        }

        val webView = WebView(this).apply {
            setBackgroundColor(bg)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.userAgentString = UA
            settings.setSupportMultipleWindows(true)
            settings.javaScriptCanOpenWindowsAutomatically = true
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest,
                ): Boolean = !isAllowedUrl(request.url?.toString())

                override fun onPageFinished(view: WebView, url: String?) {
                    capture()
                }

                override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                    capture()
                }

                override fun onReceivedError(
                    view: WebView,
                    request: WebResourceRequest,
                    error: android.webkit.WebResourceError,
                ) {
                    capture()
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onCreateWindow(
                    view: WebView,
                    isDialog: Boolean,
                    isUserGesture: Boolean,
                    resultMsg: android.os.Message,
                ): Boolean {
                    val popup = WebView(view.context)
                    popup.webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            v: WebView,
                            request: WebResourceRequest,
                        ): Boolean {
                            val target = request.url?.toString()
                            if (isAllowedUrl(target)) {
                                capture()
                                view.loadUrl(target!!)
                            }
                            popup.destroy()
                            return true
                        }
                    }
                    (resultMsg.obj as WebView.WebViewTransport).webView = popup
                    resultMsg.sendToTarget()
                    return true
                }
            }
            loadUrl(url)
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(bg)
            addView(
                header,
                LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT,
                ),
            )
            addView(
                FrameLayout(this@LoginWebActivity).apply { addView(webView) },
                LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f),
            )
        }
        setContentView(root)
    }

    private fun capture() {
        if (captured) return
        val token = COOKIE_ORIGINS.firstNotNullOfOrNull { origin ->
            accessTokenFrom(CookieManager.getInstance().getCookie(origin))
        } ?: return
        captured = true
        AppGraph.api.bearerToken = token
        setResult(
            RESULT_OK,
            Intent().putExtra(EXTRA_TOKEN, token),
        )
        finish()
    }
}
