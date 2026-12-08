package cloud.artemify.mobile.ui

import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialApi
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography

@Composable
internal fun LoginClaimForm(
    claimUsername: String,
    onClaimUsernameChange: (String) -> Unit,
    claimBio: String,
    onClaimBioChange: (String) -> Unit,
    probe: SocialApi.UsernameProbe?,
    busy: Boolean,
    onSubmit: () -> Unit,
    onCancel: () -> Unit,
    arta: ArtaColors,
) {
    Column {
        IdentifierField(
            value = claimUsername,
            onValueChange = onClaimUsernameChange,
            arta = arta,
            enabled = !busy,
            placeholder = "username",
            icon = ArtaIcons.userStroke,
            keyboardType = KeyboardType.Ascii,
            keyboardAction = onSubmit,
        )
        Spacer(Modifier.height(6.dp))
        Text(
            when {
                claimUsername.isEmpty() -> "3-40 characters: a-z, 0-9, dot, dash, underscore"
                !HANDLE_RE.matches(claimUsername.trim().lowercase()) ->
                    "Only a-z, 0-9, dot, dash and underscore are allowed."
                probe == null -> "Checking availability…"
                probe.available -> "@" + claimUsername.trim() + " is available"
                probe.reason == "reserved" -> "That name is reserved."
                else -> "That username is taken."
            },
            fontSize = 12.sp,
            color = when {
                probe?.available == true -> arta.accentText
                claimUsername.isEmpty() -> arta.textHandle
                probe == null -> arta.textHandle
                else -> arta.danger
            },
            modifier = Modifier.padding(horizontal = 4.dp),
        )
        Spacer(Modifier.height(10.dp))
        IdentifierField(
            value = claimBio,
            onValueChange = onClaimBioChange,
            arta = arta,
            enabled = !busy,
            placeholder = "Bio (optional)",
            icon = ArtaIcons.pencil,
            keyboardType = KeyboardType.Text,
            keyboardAction = onSubmit,
        )
        Spacer(Modifier.height(14.dp))
        PrimaryButton(
            label = if (busy) "Saving…" else "Continue",
            enabled = probe?.available == true && !busy,
            arta = arta,
            onClick = onSubmit,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            "Cancel",
            style = ArtaTypography.labelLarge,
            color = arta.textHandle,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 44.dp)
                .clip(RoundedCornerShape(12.dp))
                .clickable(enabled = !busy, onClick = onCancel)
                .padding(vertical = 12.dp),
        )
    }
}

@Composable
internal fun LoginOtpForm(
    identifier: String,
    code: String,
    onCodeChange: (String) -> Unit,
    countdown: Int,
    busy: Boolean,
    onVerify: () -> Unit,
    onResend: () -> Unit,
    onUseAnotherMethod: () -> Unit,
    arta: ArtaColors,
) {
    Column {
        Text(
            identifier,
            style = ArtaTypography.titleSmall,
            color = arta.textPrimary,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 14.dp),
        )
        OtpField(
            code = code,
            onCodeChange = onCodeChange,
            arta = arta,
            enabled = !busy,
            onSubmit = onVerify,
        )
        Spacer(Modifier.height(14.dp))
        PrimaryButton(
            label = if (busy) "Verifying…" else "Verify",
            enabled = code.length == 6 && !busy,
            arta = arta,
            onClick = onVerify,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            if (countdown > 0) "Resend in " + countdown + "s" else "Resend code",
            style = ArtaTypography.labelLarge,
            color = if (countdown > 0) arta.textHandle else arta.accentText,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 44.dp)
                .clip(RoundedCornerShape(12.dp))
                .clickable(enabled = countdown == 0 && !busy, onClick = onResend)
                .padding(vertical = 12.dp),
        )
        Text(
            "Use another method",
            style = ArtaTypography.labelLarge,
            color = arta.textHandle,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 44.dp)
                .clip(RoundedCornerShape(12.dp))
                .clickable(enabled = !busy, onClick = onUseAnotherMethod)
                .padding(vertical = 12.dp),
        )
    }
}

@Composable
internal fun LoginPasswordForm(
    identifier: String,
    onIdentifierChange: (String) -> Unit,
    password: String,
    onPasswordChange: (String) -> Unit,
    passwordVisible: Boolean,
    onTogglePasswordVisible: () -> Unit,
    busy: Boolean,
    canCode: Boolean,
    onSubmit: () -> Unit,
    onUseCode: () -> Unit,
    arta: ArtaColors,
) {
    Column {
        IdentifierField(
            value = identifier,
            onValueChange = onIdentifierChange,
            arta = arta,
            enabled = !busy,
            placeholder = "Email, phone or username",
            icon = ArtaIcons.userStroke,
            keyboardType = KeyboardType.Text,
            keyboardAction = onSubmit,
        )
        Spacer(Modifier.height(10.dp))
        PasswordField(
            value = password,
            onValueChange = onPasswordChange,
            visible = passwordVisible,
            onToggleVisible = onTogglePasswordVisible,
            arta = arta,
            enabled = !busy,
            onSubmit = onSubmit,
        )
        Spacer(Modifier.height(12.dp))
        PrimaryButton(
            label = if (busy) "Signing in…" else "Sign in",
            enabled = identifier.isNotBlank() && password.isNotBlank() && !busy,
            arta = arta,
            onClick = onSubmit,
        )
        if (canCode) {
            Spacer(Modifier.height(2.dp))
            Text(
                "Use a code instead",
                style = ArtaTypography.labelLarge,
                color = arta.textHandle,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(enabled = !busy, onClick = onUseCode)
                    .padding(vertical = 12.dp),
            )
        }
    }
}

@Composable
internal fun LoginEntryForm(
    identifier: String,
    onIdentifierChange: (String) -> Unit,
    rememberMe: Boolean,
    onToggleRememberMe: () -> Unit,
    busy: Boolean,
    countdown: Int,
    canEmail: Boolean,
    canOtp: Boolean,
    canCode: Boolean,
    canGoogle: Boolean,
    canPassword: Boolean,
    onInitiate: () -> Unit,
    onUsePassword: () -> Unit,
    arta: ArtaColors,
) {
    Column {
        if (!canCode) {
            Text(
                if (canGoogle) "Tap Continue with Google to sign in."
                else "Sign-in methods are unavailable. Please contact support.",
                style = ArtaTypography.bodyMedium,
                color = arta.textHandle,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
            )
            if (canPassword) {
                Text(
                    "Sign in with a password",
                    style = ArtaTypography.labelLarge,
                    color = arta.accentText,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .clickable(enabled = !busy, onClick = onUsePassword)
                        .padding(vertical = 12.dp),
                )
            }
        } else {
            IdentifierField(
                value = identifier,
                onValueChange = onIdentifierChange,
                arta = arta,
                enabled = !busy,
                placeholder = when {
                    canEmail && canOtp -> "Email or phone"
                    canEmail -> "Email address"
                    else -> "Phone number"
                },
                keyboardType = if (canEmail && canOtp) KeyboardType.Email else if (canEmail) KeyboardType.Email else KeyboardType.Phone,
                keyboardAction = onInitiate,
            )
            Spacer(Modifier.height(4.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .clickable(onClick = onToggleRememberMe)
                    .padding(horizontal = 2.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(20.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(if (rememberMe) arta.accent else Color.Transparent)
                        .border(
                            1.dp,
                            if (rememberMe) arta.accent else arta.border,
                            RoundedCornerShape(6.dp),
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    if (rememberMe) {
                        Canvas(Modifier.fillMaxSize().padding(3.dp)) {
                            val w = size.width
                            val h = size.height
                            drawPath(
                                Path().apply {
                                    moveTo(w * 0.10f, h * 0.55f)
                                    lineTo(w * 0.40f, h * 0.85f)
                                    lineTo(w * 0.92f, h * 0.10f)
                                },
                                color = arta.onAccent,
                                style = Stroke(
                                    width = w * 0.24f,
                                    cap = StrokeCap.Round,
                                    join = StrokeJoin.Round,
                                ),
                            )
                        }
                    }
                }
                Spacer(Modifier.width(10.dp))
                Text(
                    "Keep me signed in",
                    style = ArtaTypography.labelMedium,
                    color = arta.textHandle,
                )
            }
            Spacer(Modifier.height(10.dp))
            PrimaryButton(
                label = if (busy) "Sending code…" else "Continue",
                enabled = identifier.isNotBlank() && !busy && countdown == 0,
                arta = arta,
                onClick = onInitiate,
            )
            if (canPassword) {
                Spacer(Modifier.height(2.dp))
                Text(
                    "Sign in with a password",
                    style = ArtaTypography.labelLarge,
                    color = arta.textHandle,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .clickable(enabled = !busy, onClick = onUsePassword)
                        .padding(vertical = 12.dp),
                )
            }
        }
    }
}
