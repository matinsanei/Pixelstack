package cloud.artemify.mobile.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

internal val PanelShape = RoundedCornerShape(26.dp)
internal val FieldShape = RoundedCornerShape(16.dp)
internal val SlotShape = RoundedCornerShape(14.dp)
internal val ButtonShape = RoundedCornerShape(16.dp)

/** Identifier input: icon + text on a well surface, accent ring on focus. */
@Composable
internal fun IdentifierField(
    value: String,
    onValueChange: (String) -> Unit,
    arta: ArtaColors,
    enabled: Boolean,
    placeholder: String = "Email or phone",
    icon: androidx.compose.ui.graphics.vector.ImageVector = ArtaIcons.mail,
    keyboardType: KeyboardType = KeyboardType.Email,
    keyboardAction: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var focused by remember { mutableStateOf(false) }
    val ring = animateFloatAsState(if (focused) 1f else 0f, animationSpec = tween(240), label = "ring")
    Box(
        modifier = modifier
            .fillMaxWidth()
            .onFocusChanged { focused = it.isFocused }
            .then(
                if (ring.value > 0.02f) {
                    Modifier.shadow(
                        elevation = 10.dp * ring.value,
                        shape = FieldShape,
                        clip = false,
                        ambientColor = Color.Transparent,
                        spotColor = arta.accent.copy(alpha = 0.30f * ring.value),
                    )
                } else {
                    Modifier
                }
            )
            .clip(FieldShape)
            .background(arta.fieldSurface)
            .border(1.dp, lerp(arta.border, arta.accent, ring.value * 0.85f), FieldShape)
            .padding(horizontal = 14.dp)
            .heightIn(min = 56.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = true,
            textStyle = ArtaTypography.bodyLarge.copy(color = arta.textPrimary),
            cursorBrush = SolidColor(arta.accent),
            keyboardOptions = KeyboardOptions(
                keyboardType = keyboardType,
                imeAction = ImeAction.Done,
            ),
            keyboardActions = KeyboardActions(onDone = { keyboardAction() }),
            decorationBox = { inner ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = if (focused) arta.accentText else arta.textHandle,
                        modifier = Modifier.size(18.dp),
                    )
                    Spacer(Modifier.width(10.dp))
                    Box(Modifier.weight(1f)) {
                        if (value.isEmpty()) {
                            Text(
                                placeholder,
                                style = ArtaTypography.bodyLarge,
                                color = arta.textHandle,
                            )
                        }
                        inner()
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

/** Password input with a visibility toggle; accent ring on focus. */
@Composable
internal fun PasswordField(
    value: String,
    onValueChange: (String) -> Unit,
    visible: Boolean,
    onToggleVisible: () -> Unit,
    arta: ArtaColors,
    enabled: Boolean,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var focused by remember { mutableStateOf(false) }
    val ring = animateFloatAsState(if (focused) 1f else 0f, animationSpec = tween(240), label = "pwRing")
    Box(
        modifier = modifier
            .fillMaxWidth()
            .onFocusChanged { focused = it.isFocused }
            .then(
                if (ring.value > 0.02f) {
                    Modifier.shadow(
                        elevation = 10.dp * ring.value,
                        shape = FieldShape,
                        clip = false,
                        ambientColor = Color.Transparent,
                        spotColor = arta.accent.copy(alpha = 0.30f * ring.value),
                    )
                } else {
                    Modifier
                }
            )
            .clip(FieldShape)
            .background(arta.fieldSurface)
            .border(1.dp, lerp(arta.border, arta.accent, ring.value * 0.85f), FieldShape)
            .padding(horizontal = 14.dp)
            .heightIn(min = 56.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Icon(
                imageVector = ArtaIcons.lock,
                contentDescription = null,
                tint = if (focused) arta.accentText else arta.textHandle,
                modifier = Modifier.size(18.dp),
            )
            Spacer(Modifier.width(10.dp))
            Box(Modifier.weight(1f)) {
                if (value.isEmpty()) {
                    Text("Password", style = ArtaTypography.bodyLarge, color = arta.textHandle)
                }
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    enabled = enabled,
                    singleLine = true,
                    textStyle = ArtaTypography.bodyLarge.copy(color = arta.textPrimary),
                    cursorBrush = SolidColor(arta.accent),
                    visualTransformation = if (visible) {
                        androidx.compose.ui.text.input.VisualTransformation.None
                    } else {
                        androidx.compose.ui.text.input.PasswordVisualTransformation()
                    },
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Password,
                        imeAction = ImeAction.Done,
                    ),
                    keyboardActions = KeyboardActions(onDone = { onSubmit() }),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(onClick = onToggleVisible),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = if (visible) ArtaIcons.eyeOff else ArtaIcons.eye,
                    contentDescription = if (visible) "Hide password" else "Show password",
                    tint = arta.textHandle,
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    }
}

/** Six fixed slots over one transparent field — tap anywhere to focus. */
@Composable
internal fun OtpField(
    code: String,
    onCodeChange: (String) -> Unit,
    arta: ArtaColors,
    enabled: Boolean,
    onSubmit: () -> Unit,
) {
    val focusRequester = remember { FocusRequester() }
    var focused by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        delay(240)
        runCatching { focusRequester.requestFocus() }
    }

    Box(Modifier.fillMaxWidth()) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .height(58.dp)
                .clearAndSetSemantics {},
        ) {
            repeat(6) { i ->
                val digit = code.getOrNull(i)
                val active = focused && i == code.length.coerceAtMost(5)
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clip(SlotShape)
                        .background(arta.fieldSurface)
                        .border(
                            if (active) 1.5.dp else 1.dp,
                            when {
                                active -> arta.accent
                                digit != null -> lerp(arta.border, arta.accent, 0.35f)
                                else -> arta.border
                            },
                            SlotShape,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    if (digit != null) {
                        Text(
                            digit.toString(),
                            style = ArtaTypography.titleLarge.copy(fontSize = 20.sp, lineHeight = 24.sp),
                            color = arta.textPrimary,
                        )
                    } else if (active) {
                        Box(
                            Modifier
                                .width(2.dp)
                                .height(20.dp)
                                .clip(RoundedCornerShape(1.dp))
                                .background(arta.accent),
                        )
                    }
                }
            }
        }
        BasicTextField(
            value = code,
            onValueChange = { raw -> onCodeChange(raw.filter { it.isDigit() }.take(6)) },
            enabled = enabled,
            singleLine = true,
            textStyle = ArtaTypography.titleLarge.copy(color = Color.Transparent),
            cursorBrush = SolidColor(Color.Transparent),
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.NumberPassword,
                imeAction = ImeAction.Done,
            ),
            keyboardActions = KeyboardActions(onDone = { onSubmit() }),
            modifier = Modifier
                .fillMaxWidth()
                .height(58.dp)
                .focusRequester(focusRequester)
                .onFocusChanged { focused = it.isFocused },
        )
    }
}

/** Primary (accent fill) and secondary (outlined) action, 52dp tall. */
@Composable
internal fun PrimaryButton(
    label: String,
    enabled: Boolean,
    arta: ArtaColors,
    filled: Boolean = true,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val active = filled && enabled
    Box(
        modifier = modifier
            .fillMaxWidth()
            .then(
                if (active) {
                    Modifier.shadow(
                        elevation = 12.dp,
                        shape = ButtonShape,
                        clip = false,
                        ambientColor = Color.Transparent,
                        spotColor = arta.accent.copy(alpha = 0.40f),
                    )
                } else {
                    Modifier
                }
            )
            .clip(ButtonShape)
            .background(
                when {
                    active -> arta.accent
                    filled -> arta.fieldSurface
                    else -> arta.cardSurface
                }
            )
            .then(
                if (active) Modifier else Modifier.border(1.dp, arta.border, ButtonShape)
            )
            .clickable(enabled = enabled, onClick = onClick)
            .heightIn(min = 52.dp)
            .padding(horizontal = 16.dp, vertical = 15.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            label,
            style = ArtaTypography.labelLarge.copy(fontSize = 14.sp),
            color = when {
                active -> arta.onAccent
                filled -> arta.textHandle
                else -> arta.textPrimary
            },
        )
    }
}
