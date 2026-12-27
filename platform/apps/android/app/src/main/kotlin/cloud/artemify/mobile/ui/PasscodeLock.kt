package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * PasscodeManager — In-app Passcode Lock (App Lock).
 * Persists 4-digit PIN in private SharedPreferences and manages runtime lock state.
 */
object PasscodeManager {
    private const val PREFS = "arta_prefs"
    private const val KEY_ENABLED = "pref_passcode_lock"
    private const val KEY_PIN = "pref_passcode_pin"
    private const val KEY_PIN_HASH = "pref_passcode_pin_hash"
    private const val KEY_PIN_SALT = "pref_passcode_pin_salt"
    private const val KEY_TIMEOUT = "pref_passcode_timeout_sec"
    private const val PBKDF2_ITERATIONS = 100_000

    val isLockedState = mutableStateOf(false)
    var lastBackgroundTime: Long = 0L

    private fun hashPin(pin: String, salt: ByteArray): ByteArray {
        return try {
            val spec = javax.crypto.spec.PBEKeySpec(pin.toCharArray(), salt, PBKDF2_ITERATIONS, 256)
            javax.crypto.SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                .generateSecret(spec)
                .encoded
        } catch (_: java.security.NoSuchAlgorithmException) {
            // PBKDF2WithHmacSHA256 is only built-in from API 26; fall back to
            // RFC 8018 PBKDF2-HMAC-SHA256 using HmacSHA256 (available since API 1) on API 24/25.
            pbkdf2HmacSha256(pin.toByteArray(Charsets.UTF_8), salt, PBKDF2_ITERATIONS, 32)
        }
    }

    private fun pbkdf2HmacSha256(
        password: ByteArray,
        salt: ByteArray,
        iterations: Int,
        keyLengthBytes: Int,
    ): ByteArray {
        val mac = javax.crypto.Mac.getInstance("HmacSHA256")
        mac.init(javax.crypto.spec.SecretKeySpec(password, "HmacSHA256"))
        val macLen = mac.macLength
        val blocks = (keyLengthBytes + macLen - 1) / macLen
        val out = ByteArray(blocks * macLen)
        val intBlock = ByteArray(4)
        for (blockIndex in 1..blocks) {
            intBlock[0] = (blockIndex ushr 24).toByte()
            intBlock[1] = (blockIndex ushr 16).toByte()
            intBlock[2] = (blockIndex ushr 8).toByte()
            intBlock[3] = blockIndex.toByte()
            mac.reset()
            mac.update(salt)
            mac.update(intBlock)
            var u = mac.doFinal()
            val t = u.copyOf()
            for (iter in 2..iterations) {
                mac.reset()
                u = mac.doFinal(u)
                for (j in t.indices) {
                    t[j] = (t[j].toInt() xor u[j].toInt()).toByte()
                }
            }
            System.arraycopy(t, 0, out, (blockIndex - 1) * macLen, macLen)
        }
        return out.copyOf(keyLengthBytes)
    }

    fun isEnabled(context: Context): Boolean {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val hasHashed = !prefs.getString(KEY_PIN_HASH, null).isNullOrEmpty() &&
            !prefs.getString(KEY_PIN_SALT, null).isNullOrEmpty()
        val hasLegacy = !prefs.getString(KEY_PIN, null).isNullOrEmpty()
        return prefs.getBoolean(KEY_ENABLED, false) && (hasHashed || hasLegacy)
    }

    fun verifyPin(context: Context, candidate: String): Boolean {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val hashB64 = prefs.getString(KEY_PIN_HASH, null)
        val saltB64 = prefs.getString(KEY_PIN_SALT, null)
        if (!hashB64.isNullOrEmpty() && !saltB64.isNullOrEmpty()) {
            val salt = android.util.Base64.decode(saltB64, android.util.Base64.NO_WRAP)
            val expected = android.util.Base64.decode(hashB64, android.util.Base64.NO_WRAP)
            val actual = hashPin(candidate, salt)
            return java.security.MessageDigest.isEqual(expected, actual)
        }
        val legacy = prefs.getString(KEY_PIN, null) ?: return false
        val ok = java.security.MessageDigest.isEqual(
            legacy.toByteArray(Charsets.UTF_8),
            candidate.toByteArray(Charsets.UTF_8),
        )
        if (ok) {
            setPin(context, candidate)
        }
        return ok
    }

    fun setPin(context: Context, pin: String) {
        val salt = ByteArray(16).also { java.security.SecureRandom().nextBytes(it) }
        val hash = hashPin(pin, salt)
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, true)
            .putString(KEY_PIN_HASH, android.util.Base64.encodeToString(hash, android.util.Base64.NO_WRAP))
            .putString(KEY_PIN_SALT, android.util.Base64.encodeToString(salt, android.util.Base64.NO_WRAP))
            .remove(KEY_PIN)
            .apply()
    }

    fun disable(context: Context) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_ENABLED, false)
            .remove(KEY_PIN)
            .remove(KEY_PIN_HASH)
            .remove(KEY_PIN_SALT)
            .apply()
        isLockedState.value = false
    }

    fun getTimeoutSec(context: Context): Int {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getInt(KEY_TIMEOUT, 0) // 0 = immediately
    }

    fun setTimeoutSec(context: Context, sec: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putInt(KEY_TIMEOUT, sec)
            .apply()
    }

    fun checkAndLockOnResume(context: Context) {
        if (!isEnabled(context)) {
            isLockedState.value = false
            return
        }
        val timeoutSec = getTimeoutSec(context)
        val elapsed = (System.currentTimeMillis() - lastBackgroundTime) / 1000
        if (lastBackgroundTime == 0L || elapsed >= timeoutSec) {
            isLockedState.value = true
        }
    }

    fun recordBackground() {
        lastBackgroundTime = System.currentTimeMillis()
    }

    fun unlock() {
        isLockedState.value = false
    }

    fun lock() {
        isLockedState.value = true
    }
}

/**
 * Sleek, spring-animated tactile Keypad button.
 * Adapts to Light/Dark mode with frosted glass borders and sub-letter labels.
 */
@Composable
private fun TactileKeypadButton(
    digit: String,
    letters: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val arta = LocalArta.current
    val isDark = arta.isDark
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()

    val scale by animateFloatAsState(
        targetValue = if (isPressed) 0.91f else 1.0f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = 600f),
        label = "keypadScale",
    )

    val buttonBg = when {
        isPressed -> arta.accent.copy(alpha = if (isDark) 0.28f else 0.22f)
        isDark -> arta.surfaceMuted.copy(alpha = 0.72f)
        else -> Color(0xFFF3F4F6)
    }

    val borderColor = when {
        isPressed -> arta.accent.copy(alpha = 0.6f)
        isDark -> Color(0x1AFFFFFF)
        else -> Color(0x22000000)
    }

    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .size(74.dp)
            .scale(scale)
            .clip(CircleShape)
            .background(buttonBg)
            .border(1.dp, borderColor, CircleShape)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick,
            ),
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Text(
                text = digit,
                fontSize = 26.sp,
                fontWeight = FontWeight.SemiBold,
                color = arta.textPrimary,
            )
            if (letters.isNotEmpty()) {
                Text(
                    text = letters,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Medium,
                    letterSpacing = 1.sp,
                    color = arta.textHandle,
                    modifier = Modifier.padding(top = 1.dp),
                )
            }
        }
    }
}

/**
 * Full-screen App Lock Keypad with ambient halo and spring tactile interactions.
 */
@Composable
fun LockScreenOverlay(
    modifier: Modifier = Modifier,
    onUnlocked: () -> Unit = { PasscodeManager.unlock() },
) {
    val context = LocalContext.current
    val arta = LocalArta.current
    val isDark = arta.isDark
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    var enteredPin by remember { mutableStateOf("") }
    var isError by remember { mutableStateOf(false) }
    val shakeOffset = remember { Animatable(0f) }

    fun handleDigit(d: String) {
        if (enteredPin.length >= 4) return
        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        val next = enteredPin + d
        enteredPin = next
        if (next.length == 4) {
            if (PasscodeManager.verifyPin(context, next)) {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                onUnlocked()
            } else {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                isError = true
                scope.launch {
                    shakeOffset.animateTo(
                        targetValue = 0f,
                        animationSpec = keyframes {
                            durationMillis = 350
                            0f at 0
                            (-20f) at 50
                            20f at 100
                            (-15f) at 150
                            15f at 200
                            (-8f) at 250
                            8f at 300
                            0f at 350
                        }
                    )
                    delay(120)
                    enteredPin = ""
                    isError = false
                }
            }
        }
    }

    fun handleDelete() {
        if (enteredPin.isNotEmpty()) {
            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            enteredPin = enteredPin.dropLast(1)
            isError = false
        }
    }

    val backgroundBrush = if (isDark) {
        Brush.verticalGradient(
            colors = listOf(
                Color(0xFF0C0C0F),
                Color(0xFF040406),
                Color(0xFF000000),
            )
        )
    } else {
        Brush.verticalGradient(
            colors = listOf(
                Color(0xFFFFFFFF),
                Color(0xFFF8F9FA),
                Color(0xFFF1F3F5),
            )
        )
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(backgroundBrush)
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { },
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier.padding(horizontal = 24.dp),
        ) {
            // Lock Icon with glowing ambient halo
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(72.dp)
                    .clip(CircleShape)
                    .background(
                        if (isError) arta.danger.copy(alpha = 0.16f)
                        else arta.accent.copy(alpha = 0.14f)
                    )
                    .border(
                        1.5.dp,
                        if (isError) arta.danger.copy(alpha = 0.4f)
                        else arta.accent.copy(alpha = 0.35f),
                        CircleShape,
                    ),
            ) {
                Icon(
                    imageVector = ArtaIcons.lock,
                    contentDescription = null,
                    tint = if (isError) arta.danger else arta.accent,
                    modifier = Modifier.size(32.dp),
                )
            }

            Spacer(Modifier.height(18.dp))

            Text(
                "Artemify",
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                color = arta.textPrimary,
            )

            Text(
                if (isError) "Incorrect Passcode" else "Enter Passcode",
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = if (isError) arta.danger else arta.textHandle,
                modifier = Modifier.padding(top = 4.dp),
            )

            Spacer(Modifier.height(28.dp))

            // 4 Pin indicator dots with smooth spring transitions
            Row(
                horizontalArrangement = Arrangement.spacedBy(18.dp),
                modifier = Modifier.graphicsLayer { translationX = shakeOffset.value },
            ) {
                repeat(4) { idx ->
                    val filled = idx < enteredPin.length
                    val dotColor by animateColorAsState(
                        targetValue = when {
                            isError -> arta.danger
                            filled -> arta.accent
                            isDark -> Color(0xFF27272A)
                            else -> Color(0xFFD4D4D8)
                        },
                        label = "dotColor",
                    )
                    val dotSize by animateDpAsState(
                        targetValue = if (filled) 15.dp else 12.dp,
                        animationSpec = spring(dampingRatio = 0.5f, stiffness = 500f),
                        label = "dotSize",
                    )

                    Box(
                        modifier = Modifier
                            .size(16.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(dotSize)
                                .clip(CircleShape)
                                .background(dotColor)
                                .border(
                                    1.dp,
                                    if (filled) arta.accent.copy(alpha = 0.7f) else Color(0x33888888),
                                    CircleShape,
                                ),
                        )
                    }
                }
            }

            Spacer(Modifier.height(44.dp))

            // 3x4 Keypad with Latin alphabet sub-labels
            val keyDefinitions = listOf(
                listOf("1" to "", "2" to "ABC", "3" to "DEF"),
                listOf("4" to "GHI", "5" to "JKL", "6" to "MNO"),
                listOf("7" to "PQRS", "8" to "TUV", "9" to "WXYZ"),
                listOf("" to "", "0" to "+", "DEL" to ""),
            )

            Column(
                verticalArrangement = Arrangement.spacedBy(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                for (row in keyDefinitions) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(26.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        for ((key, letters) in row) {
                            if (key.isEmpty()) {
                                Spacer(Modifier.size(74.dp))
                            } else if (key == "DEL") {
                                val delInteraction = remember { MutableInteractionSource() }
                                val delPressed by delInteraction.collectIsPressedAsState()
                                val delScale by animateFloatAsState(
                                    targetValue = if (delPressed) 0.88f else 1.0f,
                                    animationSpec = spring(dampingRatio = 0.6f, stiffness = 600f),
                                    label = "delScale",
                                )
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(74.dp)
                                        .scale(delScale)
                                        .clip(CircleShape)
                                        .clickable(
                                            interactionSource = delInteraction,
                                            indication = null,
                                            enabled = enteredPin.isNotEmpty(),
                                        ) { handleDelete() },
                                ) {
                                    Icon(
                                        imageVector = ArtaIcons.close,
                                        contentDescription = "Delete",
                                        tint = if (enteredPin.isNotEmpty()) arta.textPrimary else Color.Transparent,
                                        modifier = Modifier.size(24.dp),
                                    )
                                }
                            } else {
                                TactileKeypadButton(
                                    digit = key,
                                    letters = letters,
                                    onClick = { handleDigit(key) },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * PIN Setup / Change Sheet for Settings.
 */
@Composable
fun SetPasscodeSheet(
    onDismiss: () -> Unit,
    onSuccess: (String) -> Unit,
) {
    val arta = LocalArta.current
    val isDark = arta.isDark
    val haptic = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()

    var step by remember { mutableStateOf(1) } // 1: Enter, 2: Confirm
    var firstPin by remember { mutableStateOf("") }
    var enteredPin by remember { mutableStateOf("") }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val shakeOffset = remember { Animatable(0f) }

    fun handleDigit(d: String) {
        if (enteredPin.length >= 4) return
        haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        val next = enteredPin + d
        enteredPin = next
        if (next.length == 4) {
            if (step == 1) {
                firstPin = next
                enteredPin = ""
                step = 2
            } else {
                if (next == firstPin) {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    onSuccess(next)
                } else {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    errorMsg = "PINs do not match"
                    scope.launch {
                        shakeOffset.animateTo(
                            targetValue = 0f,
                            animationSpec = keyframes {
                                durationMillis = 350
                                0f at 0
                                (-20f) at 50
                                20f at 100
                                (-15f) at 150
                                15f at 200
                                (-8f) at 250
                                8f at 300
                                0f at 350
                            }
                        )
                        delay(200)
                        enteredPin = ""
                        firstPin = ""
                        step = 1
                        errorMsg = null
                    }
                }
            }
        }
    }

    fun handleDelete() {
        if (enteredPin.isNotEmpty()) {
            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
            enteredPin = enteredPin.dropLast(1)
            errorMsg = null
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xCC000000))
            .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { onDismiss() },
        contentAlignment = Alignment.BottomCenter,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp))
                .background(arta.cardSurface)
                .border(1.dp, arta.border, RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp))
                .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { }
                .padding(top = 16.dp, bottom = 32.dp),
        ) {
            // Pill drag handle
            Box(
                Modifier
                    .width(36.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(arta.textHandle.copy(alpha = 0.4f)),
            )

            Spacer(Modifier.height(18.dp))

            Text(
                if (step == 1) "Create Passcode" else "Confirm Passcode",
                fontSize = 20.sp,
                fontWeight = FontWeight.Bold,
                color = arta.textPrimary,
            )

            Text(
                if (errorMsg != null) errorMsg!!
                else if (step == 1) "Enter a 4-digit security code"
                else "Re-enter your 4-digit code",
                fontSize = 13.sp,
                color = if (errorMsg != null) arta.danger else arta.textHandle,
                modifier = Modifier.padding(top = 4.dp),
            )

            Spacer(Modifier.height(24.dp))

            // 4 Pin indicator dots
            Row(
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                modifier = Modifier.graphicsLayer { translationX = shakeOffset.value },
            ) {
                repeat(4) { idx ->
                    val filled = idx < enteredPin.length
                    val dotColor = when {
                        errorMsg != null -> arta.danger
                        filled -> arta.accent
                        isDark -> Color(0xFF27272A)
                        else -> Color(0xFFD4D4D8)
                    }
                    Box(
                        modifier = Modifier
                            .size(14.dp)
                            .clip(CircleShape)
                            .background(dotColor)
                            .border(1.dp, if (filled) arta.accent.copy(alpha = 0.8f) else Color(0x33888888), CircleShape),
                    )
                }
            }

            Spacer(Modifier.height(30.dp))

            // 3x4 Keypad
            val keyDefinitions = listOf(
                listOf("1" to "", "2" to "ABC", "3" to "DEF"),
                listOf("4" to "GHI", "5" to "JKL", "6" to "MNO"),
                listOf("7" to "PQRS", "8" to "TUV", "9" to "WXYZ"),
                listOf("" to "", "0" to "+", "DEL" to ""),
            )

            Column(
                verticalArrangement = Arrangement.spacedBy(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                for (row in keyDefinitions) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(24.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        for ((key, letters) in row) {
                            if (key.isEmpty()) {
                                Spacer(Modifier.size(72.dp))
                            } else if (key == "DEL") {
                                val delInteraction = remember { MutableInteractionSource() }
                                val delPressed by delInteraction.collectIsPressedAsState()
                                val delScale by animateFloatAsState(
                                    targetValue = if (delPressed) 0.88f else 1.0f,
                                    animationSpec = spring(dampingRatio = 0.6f, stiffness = 600f),
                                    label = "delScaleSetup",
                                )
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(72.dp)
                                        .scale(delScale)
                                        .clip(CircleShape)
                                        .clickable(
                                            interactionSource = delInteraction,
                                            indication = null,
                                            enabled = enteredPin.isNotEmpty(),
                                        ) { handleDelete() },
                                ) {
                                    Icon(
                                        imageVector = ArtaIcons.close,
                                        contentDescription = "Delete",
                                        tint = if (enteredPin.isNotEmpty()) arta.textPrimary else Color.Transparent,
                                        modifier = Modifier.size(22.dp),
                                    )
                                }
                            } else {
                                TactileKeypadButton(
                                    digit = key,
                                    letters = letters,
                                    onClick = { handleDigit(key) },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
