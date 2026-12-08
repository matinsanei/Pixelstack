package cloud.artemify.mobile.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.LocalArta
import kotlinx.coroutines.launch

private val EMAIL_RE = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")
private val PHONE_RE = Regex("^\\+?[0-9]{8,15}$")

@Composable
internal fun EmailChangeDialog(
    current: String?,
    onClose: () -> Unit,
    onDone: () -> Unit,
) {
    val arta = LocalArta.current
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var step by remember { mutableStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    fun send() {
        val value = email.trim().lowercase()
        if (!EMAIL_RE.matches(value)) {
            error = "Enter a valid email address."
            return
        }
        busy = true
        error = null
        scope.launch {
            val result = AppGraph.api.sendEmailChangeCode(value)
            busy = false
            if (result.ok) {
                step = 1
            } else {
                error = result.message ?: "Could not send the verification code."
            }
        }
    }

    fun verify() {
        if (code.trim().isEmpty()) {
            error = "Enter the 6-digit code."
            return
        }
        busy = true
        error = null
        scope.launch {
            val result = AppGraph.api.verifyEmailChange(email.trim().lowercase(), code.trim())
            busy = false
            if (result.ok) {
                onDone()
            } else {
                error = result.message ?: "The code is invalid or expired."
            }
        }
    }

    SettingsDialog(
        title = if (current.isNullOrBlank()) "Add an email address" else "Change email",
        onClose = onClose,
        busy = busy,
        error = error,
        confirmLabel = if (step == 0) "Send code" else "Verify",
        onConfirm = { if (step == 0) send() else verify() },
        confirmEnabled = !busy && (if (step == 0) email.isNotBlank() else code.isNotBlank()),
    ) {
        if (step == 0) {
            Text(
                "We will send a one-time code to the new address.",
                style = ArtaTypography.bodySmall,
                color = arta.textHandle,
            )
            Spacer(Modifier.height(10.dp))
            DialogField(
                value = email,
                onValueChange = { email = it; error = null },
                label = "New email",
                enabled = !busy,
                keyboard = KeyboardType.Email,
            )
        } else {
            Text(
                "Code sent to $email.",
                style = ArtaTypography.bodySmall,
                color = arta.textHandle,
            )
            Spacer(Modifier.height(10.dp))
            DialogField(
                value = code,
                onValueChange = { code = it.take(6); error = null },
                label = "Verification code",
                enabled = !busy,
                keyboard = KeyboardType.Number,
            )
            Spacer(Modifier.height(4.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "Did not get it?",
                    style = ArtaTypography.bodySmall,
                    color = arta.textHandle,
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    "Resend",
                    style = ArtaTypography.labelMedium,
                    color = arta.accentText,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .clickable(enabled = !busy) { send() }
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                )
            }
        }
    }
}

@Composable
internal fun PhoneChangeDialog(
    current: String?,
    onClose: () -> Unit,
    onDone: () -> Unit,
) {
    val arta = LocalArta.current
    val scope = rememberCoroutineScope()
    var phone by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var step by remember { mutableStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    fun normalize(value: String): String = value.map { ch ->
        val persian = "۰۱۲۳۴۵۶۷۸۹"
        val arabic = "٠١٢٣٤٥٦٧٨٩"
        when {
            ch in persian -> ('0' + persian.indexOf(ch))
            ch in arabic -> ('0' + arabic.indexOf(ch))
            else -> ch
        }
    }.joinToString("").filter { !it.isWhitespace() }

    fun send() {
        val value = normalize(phone)
        if (!PHONE_RE.matches(value)) {
            error = "Use digits only, e.g. +989121234567."
            return
        }
        busy = true
        error = null
        scope.launch {
            val result = AppGraph.api.sendPhoneChangeCode(value)
            busy = false
            if (result.ok) {
                phone = value
                step = 1
            } else {
                error = result.message ?: "Could not send the verification code."
            }
        }
    }

    fun verify() {
        if (code.trim().isEmpty()) {
            error = "Enter the 6-digit code."
            return
        }
        busy = true
        error = null
        scope.launch {
            val result = AppGraph.api.verifyPhoneChange(phone, code.trim())
            busy = false
            if (result.ok) {
                onDone()
            } else {
                error = result.message ?: "The code is invalid or expired."
            }
        }
    }

    SettingsDialog(
        title = if (current.isNullOrBlank()) "Add a phone number" else "Change phone",
        onClose = onClose,
        busy = busy,
        error = error,
        confirmLabel = if (step == 0) "Send code" else "Verify",
        onConfirm = { if (step == 0) send() else verify() },
        confirmEnabled = !busy && (if (step == 0) phone.isNotBlank() else code.isNotBlank()),
    ) {
        if (step == 0) {
            Text(
                "We will text a one-time code to the new number.",
                style = ArtaTypography.bodySmall,
                color = arta.textHandle,
            )
            Spacer(Modifier.height(10.dp))
            DialogField(
                value = phone,
                onValueChange = { phone = it; error = null },
                label = "Phone number",
                enabled = !busy,
                keyboard = KeyboardType.Phone,
            )
        } else {
            Text(
                "Code sent to $phone.",
                style = ArtaTypography.bodySmall,
                color = arta.textHandle,
            )
            Spacer(Modifier.height(10.dp))
            DialogField(
                value = code,
                onValueChange = { code = it.take(6); error = null },
                label = "Verification code",
                enabled = !busy,
                keyboard = KeyboardType.Number,
            )
            Spacer(Modifier.height(4.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "Did not get it?",
                    style = ArtaTypography.bodySmall,
                    color = arta.textHandle,
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    "Resend",
                    style = ArtaTypography.labelMedium,
                    color = arta.accentText,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .clickable(enabled = !busy) { send() }
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                )
            }
        }
    }
}

@Composable
internal fun PasswordDialog(
    hasPassword: Boolean,
    hasContact: Boolean,
    contactLabel: String?,
    onClose: () -> Unit,
    onDone: () -> Unit,
) {
    val arta = LocalArta.current
    val scope = rememberCoroutineScope()
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var confirm by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var codeSent by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var visible by remember { mutableStateOf(false) }

    fun sendCode() {
        if (!hasContact) {
            error = "Add an email or phone first — the code goes there."
            return
        }
        busy = true
        error = null
        scope.launch {
            val result = AppGraph.api.sendPasswordCode()
            busy = false
            if (result.ok) {
                codeSent = true
            } else {
                error = result.message ?: "Could not send the verification code."
            }
        }
    }

    fun submit() {
        when {
            next.length < 8 -> {
                error = "Use at least 8 characters."
                return
            }
            next != confirm -> {
                error = "The passwords do not match."
                return
            }
            hasPassword && current.isBlank() -> {
                error = "Enter your current password."
                return
            }
            !hasPassword && code.isBlank() -> {
                error = "Request and enter the verification code."
                return
            }
        }
        busy = true
        error = null
        scope.launch {
            val result = if (hasPassword) {
                AppGraph.api.setPassword(next, currentPassword = current)
            } else {
                AppGraph.api.setPassword(next, verificationCode = code)
            }
            busy = false
            if (result.ok) {
                onDone()
            } else {
                error = result.message ?: "Could not update the password."
            }
        }
    }

    SettingsDialog(
        title = if (hasPassword) "Change password" else "Set a password",
        onClose = onClose,
        busy = busy,
        error = error,
        confirmLabel = if (busy) "Saving..." else "Save",
        onConfirm = { submit() },
        confirmEnabled = !busy,
    ) {
        Text(
            if (hasPassword) {
                "Changing your password signs you out everywhere else."
            } else if (hasContact) {
                "A verification code will be sent to ${contactLabel ?: "your contact channel"}."
            } else {
                "Add an email or phone first so we can verify this change."
            },
            style = ArtaTypography.bodySmall,
            color = arta.textHandle,
        )
        Spacer(Modifier.height(10.dp))

        if (hasPassword) {
            DialogField(
                value = current,
                onValueChange = { current = it; error = null },
                label = "Current password",
                enabled = !busy,
                secret = true,
                visible = visible,
                onToggleVisible = { visible = !visible },
            )
            Spacer(Modifier.height(8.dp))
        } else if (!codeSent) {
            Text(
                "Send a code",
                style = ArtaTypography.labelLarge,
                color = if (hasContact) arta.accentText else arta.textHandle,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(enabled = hasContact && !busy) { sendCode() }
                    .padding(horizontal = 8.dp, vertical = 6.dp),
            )
            Spacer(Modifier.height(4.dp))
        } else {
            DialogField(
                value = code,
                onValueChange = { code = it.take(6); error = null },
                label = "Verification code",
                enabled = !busy,
                keyboard = KeyboardType.Number,
            )
            Spacer(Modifier.height(6.dp))
            Text(
                "Resend code",
                style = ArtaTypography.labelMedium,
                color = arta.accentText,
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .clickable(enabled = !busy) { sendCode() }
                    .padding(horizontal = 6.dp, vertical = 4.dp),
            )
            Spacer(Modifier.height(6.dp))
        }

        DialogField(
            value = next,
            onValueChange = { next = it; error = null },
            label = "New password",
            enabled = !busy,
            secret = true,
            visible = visible,
            onToggleVisible = { visible = !visible },
        )
        Spacer(Modifier.height(8.dp))
        DialogField(
            value = confirm,
            onValueChange = { confirm = it; error = null },
            label = "Confirm new password",
            enabled = !busy,
            secret = true,
            visible = visible,
            onToggleVisible = { visible = !visible },
        )
    }
}

// ── Dialog primitives ─────────────────────────────────────────────────────

@Composable
internal fun SettingsDialog(
    title: String,
    onClose: () -> Unit,
    busy: Boolean,
    error: String?,
    confirmLabel: String,
    onConfirm: () -> Unit,
    confirmEnabled: Boolean,
    content: @Composable ColumnScope.() -> Unit,
) {
    val arta = LocalArta.current
    AlertDialog(
        onDismissRequest = { if (!busy) onClose() },
        containerColor = if (arta.isDark) Color(0xFF18181B) else Color(0xFFFFFFFF),
        titleContentColor = arta.textPrimary,
        title = {
            Text(title, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        },
        text = {
            Column {
                content()
                if (error != null) {
                    Spacer(Modifier.height(10.dp))
                    Text(
                        error,
                        style = ArtaTypography.bodySmall,
                        color = arta.danger,
                    )
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onConfirm, enabled = confirmEnabled) {
                Text(
                    confirmLabel,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (confirmEnabled) arta.accentText else arta.textHandle,
                )
            }
        },
        dismissButton = {
            TextButton(onClick = onClose, enabled = !busy) {
                Text("Cancel", fontSize = 14.sp, color = arta.textHandle)
            }
        },
    )
}

@Composable
internal fun DialogField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    enabled: Boolean,
    keyboard: KeyboardType = KeyboardType.Text,
    secret: Boolean = false,
    visible: Boolean = false,
    onToggleVisible: () -> Unit = {},
) {
    val arta = LocalArta.current
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        singleLine = true,
        enabled = enabled,
        label = { Text(label, fontSize = 12.sp) },
        keyboardOptions = KeyboardOptions(
            keyboardType = if (secret) KeyboardType.Password else keyboard,
        ),
        visualTransformation = if (secret && !visible) {
            PasswordVisualTransformation()
        } else {
            VisualTransformation.None
        },
        trailingIcon = if (secret) {
            {
                IconButton(onClick = onToggleVisible, enabled = enabled) {
                    Icon(
                        imageVector = if (visible) ArtaIcons.eyeOff else ArtaIcons.eye,
                        contentDescription = if (visible) "Hide password" else "Show password",
                        tint = arta.textHandle,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        } else {
            null
        },
        textStyle = TextStyle(
            fontSize = 15.sp,
            color = arta.textPrimary,
        ),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = arta.accent,
            unfocusedBorderColor = arta.border,
            focusedLabelColor = arta.accentText,
            unfocusedLabelColor = arta.textHandle,
            cursorColor = arta.accent,
            focusedTextColor = arta.textPrimary,
            unfocusedTextColor = arta.textPrimary,
            focusedContainerColor = arta.fieldSurface,
            unfocusedContainerColor = arta.fieldSurface,
            disabledContainerColor = arta.fieldSurface,
        ),
        modifier = Modifier.fillMaxWidth(),
    )
}
