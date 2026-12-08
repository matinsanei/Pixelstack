package cloud.artemify.mobile.ui

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.ui.LocalArta
import java.util.Locale

@Composable
internal fun FieldDivider() {
    val arta = LocalArta.current
    Box(
        Modifier
            .fillMaxWidth()
            .height(1.dp)
            // `arta.border` already carries the theme alpha (8% white on dark).
            // Copying a new alpha here used to turn that into a 55% white line.
            .background(arta.border),
    )
}

@Composable
internal fun FieldRow(
    label: String,
    value: String,
    muted: Boolean = false,
    trailing: (@Composable () -> Unit)? = null,
    onClick: (() -> Unit)? = null,
) {
    val arta = LocalArta.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .then(
                if (onClick != null) {
                    Modifier.clickable(onClick = onClick)
                } else {
                    Modifier
                },
            )
            .padding(horizontal = 16.dp, vertical = 11.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                value,
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
                color = if (muted) arta.textHandle else arta.textPrimary,
                lineHeight = 20.sp,
            )
            Spacer(Modifier.height(2.dp))
            Text(label, fontSize = 12.sp, color = arta.textHandle)
        }
        if (trailing != null) {
            trailing()
        }
    }
}


fun formatBirthLabel(iso: String): String {
    val parts = iso.split("-").mapNotNull { it.toIntOrNull() }
    if (parts.size != 3) return iso
    val calendar = java.util.Calendar.getInstance().apply { set(parts[0], parts[1] - 1, parts[2], 0, 0, 0) }
    return java.text.SimpleDateFormat("MMMM d, yyyy", java.util.Locale.ENGLISH).format(calendar.time)
}

/**
 * FollowListScreen — followers / following list for a profile.
 *
 * The BFF does not publish this endpoint yet: a missing network response
 * shows the honest "not available" state instead of an empty-looking list.
 */

internal fun mergeProfile(current: SocialProfile?, fresh: SocialProfile): SocialProfile {
    val base = current ?: fresh
    return base.copy(
        username = fresh.username.ifEmpty { base.username },
        displayName = fresh.displayName.ifEmpty { base.displayName },
        bio = fresh.bio,
        avatarUrl = fresh.avatarUrl.ifEmpty { base.avatarUrl },
        coverUrl = fresh.coverUrl ?: base.coverUrl,
        age = fresh.age ?: base.age,
        birthDate = fresh.birthDate ?: base.birthDate,
    )
}

/** Small translucent round chip used over the cover (change / remove). */

@Composable
internal fun coverChip(
    enabled: Boolean,
    contentDescription: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    tint: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val arta = LocalArta.current
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .width(32.dp)
            .height(32.dp)
            .clip(CircleShape)
            .background(Color(0x80000000))
            .clickable(enabled = enabled, onClick = onClick),
    ) {
        androidx.compose.material3.Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = tint,
            modifier = Modifier.size(14.dp),
        )
    }
}

/**
 * Inline edit dialog (name / bio / birthday / username). Confirm carries
 * the trimmed text; the busy flag blocks dismissal while the PATCH/POST
 * round-trip runs and server errors surface as toasts.
 */

@Composable
internal fun EditDialog(
    title: String,
    initial: String,
    busy: Boolean,
    onDismiss: () -> Unit,
    onSave: (String) -> Unit,
) {
    val arta = LocalArta.current
    var value by remember { mutableStateOf(initial) }

    androidx.compose.ui.window.Dialog(
        onDismissRequest = { if (!busy) onDismiss() },
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.65f))
                .clickable(
                    indication = null,
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                ) { if (!busy) onDismiss() },
            contentAlignment = Alignment.Center,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth(0.92f)
                    .clip(RoundedCornerShape(24.dp))
                    .background(if (arta.isDark) Color(0xFF161618) else Color(0xFFFFFFFF))
                    .border(1.dp, if (arta.isDark) Color(0xFF2C2C30) else Color(0xFFE4E4E7), RoundedCornerShape(24.dp))
                    .clickable(
                        indication = null,
                        interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    ) { /* prevent dismiss */ }
                    .padding(20.dp),
            ) {
                // Header
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(arta.accent.copy(alpha = 0.15f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.pencil,
                            contentDescription = null,
                            tint = arta.accent,
                            modifier = Modifier.size(18.dp),
                        )
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            title,
                            style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = arta.textPrimary,
                        )
                        Text(
                            "Update your profile details",
                            style = ArtaTypography.labelSmall,
                            color = arta.textHandle,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(if (arta.isDark) Color(0xFF242428) else Color(0xFFF4F4F5))
                            .clickable(enabled = !busy) { onDismiss() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Close",
                            tint = arta.textHandle,
                            modifier = Modifier.size(14.dp),
                        )
                    }
                }

                Spacer(Modifier.height(18.dp))

                // Input Field
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (arta.isDark) Color(0xFF1E1E22) else Color(0xFFF7F7F8))
                        .border(1.dp, if (arta.isDark) Color(0xFF333338) else Color(0xFFE0E0E4), RoundedCornerShape(16.dp))
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    androidx.compose.foundation.text.BasicTextField(
                        value = value,
                        onValueChange = { value = it },
                        singleLine = !title.contains("Bio", ignoreCase = true),
                        maxLines = if (title.contains("Bio", ignoreCase = true)) 4 else 1,
                        enabled = !busy,
                        textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary),
                        decorationBox = { inner ->
                            if (value.isEmpty()) {
                                Text("Enter $title…", style = ArtaTypography.bodyMedium, color = arta.textHandle)
                            }
                            inner()
                        },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                Spacer(Modifier.height(18.dp))

                // Action Buttons
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF222226) else Color(0xFFEDEDF0))
                            .clickable(enabled = !busy) { onDismiss() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text("Cancel", color = arta.textHandle, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    }
                    Box(
                        modifier = Modifier
                            .weight(1.3f)
                            .height(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(
                                if (value.trim().isNotEmpty() && !busy) arta.accent
                                else arta.accent.copy(alpha = 0.4f)
                            )
                            .clickable(enabled = !busy && value.trim().isNotEmpty()) {
                                onSave(value.trim())
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (busy) {
                            CircularProgressIndicator(color = Color.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        } else {
                            Text("Save", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        }
                    }
                }
            }
        }
    }
}







