package cloud.artemify.mobile.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.R
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthInitiateResult
import cloud.artemify.mobile.data.DEFAULT_AUTH_METHODS
import cloud.artemify.mobile.data.PasswordLoginResult
import cloud.artemify.mobile.data.AuthVerifyResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * LoginScreen — fully NATIVE magic-code login (no WebView on the hot path).
 *
 * Protocol reversed from the web bundle:
 *   POST /api/auth/initiate  {identifier, rememberMe}          → code sent
 *   POST /api/auth/phone/magic-code/verify {email|phone, code, deviceId}
 *       → {nextStep?, token?, accessToken}                     → session!
 *
 * The old WebView path stays as "Continue with Google" fallback only.
 *
 * Composition: the page is a single flat surface; every control belongs to
 * one of three tones — page, card, field — so nothing tints the inputs.
 * The accent wash is a soft radial at the top of the viewport and stops
 * well above the form, which is why the fields read clean in both themes.
 */

/** Mirrors the backend USERNAME_RE (platform-profile.service.js). */
internal val HANDLE_RE = Regex("^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$")

@Composable
fun LoginScreen(
    contentPadding: PaddingValues,
    onBrowse: () -> Unit,
    // Admin-defined sign-in methods, in priority order. Google first by
    // default: it is the path that survives SMS/email outages.
    authMethods: List<String> = DEFAULT_AUTH_METHODS,
    onGoogleSignIn: () -> Unit = {},
    onCompleteProfile: (String) -> Unit = {},
    onAuthenticated: (String) -> Unit = {},
    externalError: String? = null,
    onExternalErrorShown: () -> Unit = {},
    // Native complete-profile: an accessToken (session claim) or a one-time
    // completion token (new OTP account) plus a handle to pick. Rendered
    // instead of the WebView hand-off, which broke for new Google accounts.
    claimToken: String? = null,
    claimUseSession: Boolean = false,
    onClaimCancel: () -> Unit = {},
) {
    val canGoogle = authMethods.contains("google")
    val canEmail = authMethods.contains("email")
    val canOtp = authMethods.contains("otp")
    val canPassword = authMethods.contains("password")
    val canCode = canEmail || canOtp
    // Render Google above the code form when the admin lists it first.
    val googleFirst = canGoogle && run {
        val gi = authMethods.indexOf("google")
        val ci = authMethods.indexOfFirst { it == "email" || it == "otp" }
        ci == -1 || gi < ci
    }
    val arta = LocalArta.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    // ── Backdrop ───────────────────────────────────────────────────────
    // One accent wash pinned to the top of the viewport, breathing slowly,
    // plus a faint counter-glow. Radials replace the old blurred orbs: the
    // form never sits on top of moving colour, so the inputs stay neutral.
    val ambient = rememberInfiniteTransition(label = "loginAmbient")
    val breathe by ambient.animateFloat(
        0f, 1f,
        infiniteRepeatable(tween(4200, easing = FastOutSlowInEasing), RepeatMode.Reverse),
        label = "breathe",
    )
    val drift by ambient.animateFloat(
        0f, 1f, infiniteRepeatable(tween(16000, easing = LinearEasing)), label = "drift",
    )
    val seeds = remember {
        List(38) { i ->
            val r = java.util.Random((i + 1) * 9781L + 41L)
            Triple(r.nextFloat(), r.nextFloat(), r.nextFloat())
        }
    }

    // ── Entrance choreography ──────────────────────────────────────────
    // The backdrop is on-screen from frame one; a single progress value
    // drives a staggered slide-up so the mark arrives first, then the sheet.
    val reveal = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        delay(160)
        // Slightly under-damped: each element slides past its resting spot
        // and settles, which reads far livelier than a monotonic ease.
        reveal.animateTo(
            1f,
            animationSpec = spring(dampingRatio = 0.62f, stiffness = Spring.StiffnessMediumLow),
        )
    }
    fun Modifier.stag(
        start: Float,
        span: Float = 0.32f,
        rise: Float = 22f,
        scaleFrom: Float = 1f,
    ): Modifier = this.graphicsLayer {
        val raw = ((reveal.value - start) / span).coerceIn(0f, 1f)
        val smooth = raw * raw * (3f - 2f * raw)
        // easeOutBack — overshoots by ~10% at the end of the ramp.
        val p = raw - 1f
        val back = 1f + 2.70158f * p * p * p + 1.70158f * p * p
        alpha = smooth
        translationY = (1f - back) * rise * density
        if (scaleFrom != 1f) {
            val sc = scaleFrom + (1f - scaleFrom) * back
            scaleX = sc
            scaleY = sc
        }
    }

    var identifier by remember { mutableStateOf("") }
    var rememberMe by remember { mutableStateOf(true) }
    var stage by remember { mutableStateOf("entry") } // entry | otp | password
    var code by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var countdown by remember { mutableStateOf(0) }
    var message by remember { mutableStateOf<String?>(null) }
    var messageIsError by remember { mutableStateOf(false) }

    fun show(m: String, isError: Boolean) {
        message = m
        messageIsError = isError
    }

    // ── Native complete-profile (claim a handle) ───────────────────────
    var claimUsername by remember(claimToken) { mutableStateOf("") }
    var claimBio by remember(claimToken) { mutableStateOf("") }
    var probe by remember(claimToken) {
        mutableStateOf<cloud.artemify.mobile.data.SocialApi.UsernameProbe?>(null)
    }
    val inClaim = !claimToken.isNullOrBlank()

    LaunchedEffect(claimUsername, claimToken) {
        val clean = claimUsername.trim().lowercase()
        if (claimToken == null || !HANDLE_RE.matches(clean)) {
            probe = null
            return@LaunchedEffect
        }
        kotlinx.coroutines.delay(450)
        probe = runCatching { AppGraph.api.usernameAvailable(clean) }.getOrNull()
    }

    fun submitClaim() {
        val token = claimToken ?: return
        val clean = claimUsername.trim().lowercase()
        if (clean.isEmpty() || busy || !HANDLE_RE.matches(clean)) return
        busy = true
        message = null
        scope.launch {
            val access: String? = try {
                if (claimUseSession) {
                    AppGraph.api.claimUsername(clean, claimBio)
                    token
                } else {
                    AppGraph.api.completeProfile(token, clean, claimBio).accessToken
                }
            } catch (err: Exception) {
                show(err.message ?: "Could not save your username.", true)
                null
            }
            busy = false
            if (!access.isNullOrBlank()) onAuthenticated(access)
        }
    }

    val deviceId = remember(context) {
        val prefs = context.getSharedPreferences("arta_prefs", android.content.Context.MODE_PRIVATE)
        prefs.getString("device_id", null) ?: java.util.UUID.randomUUID().toString().also {
            prefs.edit().putString("device_id", it).apply()
        }
    }

    LaunchedEffect(countdown) {
        while (countdown > 0) {
            delay(1000)
            countdown -= 1
        }
    }

    // A failed/expired OAuth deep link lands here as text.
    LaunchedEffect(externalError) {
        if (!externalError.isNullOrBlank()) {
            show(externalError, true)
            onExternalErrorShown()
        }
    }

    fun initiate() {
        if (identifier.isBlank() || busy) return
        busy = true
        message = null
        scope.launch {
            val result = try {
                AppGraph.api.initiateAuth(identifier.trim(), rememberMe)
            } catch (err: Exception) {
                AuthInitiateResult(ok = false, message = err.message)
            }
            busy = false
            when {
                result.ok -> {
                    stage = "otp"
                    show("Code sent. Check your inbox.", false)
                }
                result.userNotFound -> show("No account with that email or phone.", true)
                result.retryAfterSeconds != null -> {
                    countdown = result.retryAfterSeconds
                    show("Too many attempts — wait " + result.retryAfterSeconds + "s.", true)
                }
                else -> show(result.message ?: "Something went wrong.", true)
            }
        }
    }

    fun verify() {
        if (code.length < 6 || busy) return
        busy = true
        message = null
        scope.launch {
            val result = try {
                AppGraph.api.verifyAuthCode(identifier.trim(), code, deviceId)
            } catch (err: Exception) {
                AuthVerifyResult(message = err.message)
            }
            busy = false
            when {
                result.accessToken != null && result.nextStep != "complete-profile" ->
                    onAuthenticated(result.accessToken)
                result.nextStep == "complete-profile" && result.token != null ->
                    onCompleteProfile(result.token)
                result.retryAfterSeconds != null -> {
                    countdown = result.retryAfterSeconds
                    show("Too many attempts — wait " + result.retryAfterSeconds + "s.", true)
                }
                result.expired -> show("That code expired. Request a new one.", true)
                result.invalid -> show("Invalid code — try again.", true)
                else -> show(result.message ?: "Sign-in failed.", true)
            }
        }
    }

    fun submitPassword() {
        if (identifier.isBlank() || password.isBlank() || busy) return
        busy = true
        message = null
        scope.launch {
            val result = try {
                AppGraph.api.loginWithPassword(identifier.trim(), password, deviceId)
            } catch (err: Exception) {
                PasswordLoginResult(message = err.message)
            }
            busy = false
            when {
                !result.accessToken.isNullOrBlank() -> onAuthenticated(result.accessToken!!)
                result.invalid -> show("Wrong email, phone, username or password.", true)
                result.disabled -> show("Password sign-in is off for this store.", true)
                result.retryAfterSeconds != null -> {
                    countdown = result.retryAfterSeconds
                    show("Too many attempts — wait " + result.retryAfterSeconds + "s.", true)
                }
                else -> show(result.message ?: "Sign-in failed.", true)
            }
        }
    }

    Box(
        Modifier
            .fillMaxSize()
            .background(if (arta.isDark) arta.background else arta.surfaceMuted),
    ) {
        LoginBackdrop(arta = arta, breathe = breathe, drift = drift, seeds = seeds)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(contentPadding)
                .padding(horizontal = 22.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.height(26.dp))

            // Mark + halo — first element to arrive.
            Box(modifier = Modifier.stag(0.0f, 0.34f, rise = 26f, scaleFrom = 0.80f), contentAlignment = Alignment.Center) {
                Canvas(Modifier.size(150.dp)) {
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                arta.accent.copy(alpha = 0.10f + 0.08f * breathe),
                                Color.Transparent,
                            ),
                            center = Offset(size.width / 2f, size.height / 2f),
                            radius = size.width / 2f,
                        ),
                        radius = size.width / 2f,
                        center = Offset(size.width / 2f, size.height / 2f),
                    )
                }
                Image(
                    painter = painterResource(if (arta.isDark) R.drawable.app_logo_full else R.drawable.app_logo),
                    contentDescription = "Artemify",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.height(88.dp),
                )
            }

            Spacer(Modifier.height(14.dp))
            Text(
                when {
                    inClaim -> "Pick your username"
                    stage == "otp" -> "Check your inbox"
                    stage == "password" -> "Sign in with a password"
                    else -> "Welcome back"
                },
                style = ArtaTypography.titleLarge.copy(fontSize = 25.sp, lineHeight = 32.sp),
                color = arta.textPrimary,
                modifier = Modifier.stag(0.08f, 0.34f, rise = 16f),
            )
            Spacer(Modifier.height(6.dp))
            Text(
                when {
                    inClaim -> "This is how others will find you on Artemify."
                    stage == "otp" -> "Enter the 6-digit code we sent to"
                    stage == "password" -> "Use your email, phone or username."
                    else -> "Sign in to pick up where you left off."
                },
                style = ArtaTypography.bodyMedium,
                color = arta.textHandle,
                textAlign = TextAlign.Center,
                modifier = Modifier.stag(0.14f, 0.34f, rise = 16f),
            )
            Spacer(Modifier.height(22.dp))

            if (canGoogle && googleFirst) {
                PrimaryButton(
                    label = "Continue with Google",
                    enabled = !busy,
                    arta = arta,
                    filled = false,
                    onClick = onGoogleSignIn,
                    modifier = Modifier.stag(0.19f, 0.30f),
                )
                Spacer(Modifier.height(14.dp))
            }

            // ── Sheet ──────────────────────────────────────────────────
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .stag(0.20f, 0.46f, rise = 36f, scaleFrom = 0.955f)
                    .then(
                        if (arta.isDark) Modifier else Modifier.shadow(
                            elevation = 26.dp,
                            shape = PanelShape,
                            clip = false,
                            ambientColor = Color.Transparent,
                            spotColor = Color(0x14000000),
                        )
                    )
                    .clip(PanelShape)
                    .background(arta.cardSurface)
                    .border(1.dp, arta.border, PanelShape)
                    .padding(16.dp),
            ) {
                Column {
                    if (inClaim) {
                        LoginClaimForm(
                            claimUsername = claimUsername,
                            onClaimUsernameChange = { next ->
                                claimUsername = next.lowercase().filter { !it.isWhitespace() }
                                message = null
                            },
                            claimBio = claimBio,
                            onClaimBioChange = { next -> claimBio = next.take(280) },
                            probe = probe,
                            busy = busy,
                            onSubmit = { submitClaim() },
                            onCancel = {
                                message = null
                                onClaimCancel()
                            },
                            arta = arta,
                        )
                    } else if (stage == "otp") {
                        LoginOtpForm(
                            identifier = identifier,
                            code = code,
                            onCodeChange = { next ->
                                code = next
                                message = null
                                if (next.length == 6) verify()
                            },
                            countdown = countdown,
                            busy = busy,
                            onVerify = { verify() },
                            onResend = { code = ""; initiate() },
                            onUseAnotherMethod = {
                                stage = "entry"
                                code = ""
                                message = null
                            },
                            arta = arta,
                        )
                    } else if (stage == "password") {
                        LoginPasswordForm(
                            identifier = identifier,
                            onIdentifierChange = { identifier = it },
                            password = password,
                            onPasswordChange = { password = it },
                            passwordVisible = passwordVisible,
                            onTogglePasswordVisible = { passwordVisible = !passwordVisible },
                            busy = busy,
                            canCode = canCode,
                            onSubmit = { submitPassword() },
                            onUseCode = {
                                stage = "entry"
                                password = ""
                                message = null
                            },
                            arta = arta,
                        )
                    } else {
                        LoginEntryForm(
                            identifier = identifier,
                            onIdentifierChange = { identifier = it },
                            rememberMe = rememberMe,
                            onToggleRememberMe = { rememberMe = !rememberMe },
                            busy = busy,
                            countdown = countdown,
                            canEmail = canEmail,
                            canOtp = canOtp,
                            canCode = canCode,
                            canGoogle = canGoogle,
                            canPassword = canPassword,
                            onInitiate = { initiate() },
                            onUsePassword = {
                                stage = "password"
                                message = null
                            },
                            arta = arta,
                        )
                    }

                    message?.let { text ->
                        Spacer(Modifier.height(8.dp))
                        Text(
                            text,
                            style = ArtaTypography.labelLarge,
                            color = if (messageIsError) arta.danger else arta.textHandle,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
            }

            if (canGoogle && !googleFirst) {
                Spacer(Modifier.height(18.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .stag(0.46f, 0.30f),
                ) {
                    Box(Modifier.weight(1f).height(1.dp).background(arta.border))
                    Text(
                        "or",
                        style = ArtaTypography.labelMedium,
                        color = arta.textHandle,
                        modifier = Modifier.padding(horizontal = 12.dp),
                    )
                    Box(Modifier.weight(1f).height(1.dp).background(arta.border))
                }
                Spacer(Modifier.height(14.dp))
                PrimaryButton(
                    label = "Continue with Google",
                    enabled = !busy,
                    arta = arta,
                    filled = false,
                    onClick = onGoogleSignIn,
                    modifier = Modifier.stag(0.54f, 0.30f),
                )
            }
            Spacer(Modifier.height(6.dp))
            Text(
                "Just browse",
                style = ArtaTypography.labelLarge,
                color = arta.textHandle,
                modifier = Modifier
                    .stag(0.62f, 0.30f)
                    .heightIn(min = 44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(onClick = onBrowse)
                    .padding(vertical = 12.dp),
            )
            Spacer(Modifier.height(28.dp))
        }
    }
}

