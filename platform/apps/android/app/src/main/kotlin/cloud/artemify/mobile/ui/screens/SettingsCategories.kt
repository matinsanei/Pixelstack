package cloud.artemify.mobile.ui.screens

import android.content.Context
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AccountSettings
import cloud.artemify.mobile.data.DeviceSession
import cloud.artemify.mobile.ui.AppThemeEngine
import cloud.artemify.mobile.ui.AradFont
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.DynamicFontManager
import cloud.artemify.mobile.ui.EmojiThemeManager
import cloud.artemify.mobile.ui.FontItem
import cloud.artemify.mobile.ui.LocalArta
import cloud.artemify.mobile.ui.PasscodeManager
import kotlinx.coroutines.launch

enum class SettingsCategory(val title: String) {
    OVERVIEW("Settings"),
    ACCOUNT_SECURITY("Account & Security"),
    PRIVACY_PASSCODE("Privacy & Passcode"),
    APPEARANCE_FONTS("Appearance & Fonts"),
    CHATS_STORAGE("Chats & Storage"),
    NOTIFICATIONS("Notifications & Sounds"),
}

@Composable
fun SettingsCard(content: @Composable ColumnScope.() -> Unit) {
    val arta = LocalArta.current
    val shape = RoundedCornerShape(18.dp)
    Column(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .clip(shape)
            .background(if (arta.isDark) arta.surfaceMuted else arta.cardSurface)
            .border(
                1.dp,
                if (arta.isDark) Color.White.copy(alpha = 0.07f) else arta.border,
                shape,
            ),
        content = content,
    )
}

@Composable
fun CategoryFolderRow(
    icon: ImageVector,
    iconBg: Color,
    iconTint: Color,
    title: String,
    subtitle: String,
    badgeText: String? = null,
    onClick: () -> Unit,
) {
    val arta = LocalArta.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 14.dp),
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(42.dp)
                .clip(RoundedCornerShape(13.dp))
                .background(iconBg),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = iconTint,
                modifier = Modifier.size(21.dp),
            )
        }
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text(
                title,
                fontSize = 15.sp,
                fontWeight = FontWeight.SemiBold,
                color = arta.textPrimary,
            )
            Text(
                subtitle,
                fontSize = 12.sp,
                color = arta.textHandle,
                maxLines = 1,
                overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
            )
        }
        if (badgeText != null) {
            Text(
                badgeText,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = arta.accentText,
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .background(arta.accent.copy(alpha = 0.12f))
                    .padding(horizontal = 8.dp, vertical = 3.dp),
            )
            Spacer(Modifier.width(6.dp))
        }
        Icon(
            imageVector = ArtaIcons.chevronRight,
            contentDescription = null,
            tint = arta.textHandle.copy(alpha = 0.6f),
            modifier = Modifier.size(16.dp),
        )
    }
}

/**
 * Chats & Storage sub-page.
 */
@Composable
fun ChatsStorageSection(
    arta: ArtaColors,
    cacheSize: String,
    onClearCache: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SettingsCard {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 14.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text("Device cache", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = arta.textPrimary)
                    Text("Images, voice cache and temp files ($cacheSize)", fontSize = 12.sp, color = arta.textHandle)
                }
                Text(
                    "Clear",
                    style = ArtaTypography.labelLarge,
                    color = arta.accentText,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(arta.accent.copy(alpha = 0.12f))
                        .border(1.dp, arta.accent.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                        .clickable(onClick = onClearCache)
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                )
            }
        }
    }
}

/**
 * Notifications & Sounds sub-page.
 */
@Composable
fun NotificationsSection(
    arta: ArtaColors,
    backgroundNotifications: Boolean,
    onBackgroundNotificationsChange: (Boolean) -> Unit,
    notifSound: Boolean,
    onNotifSoundChange: (Boolean) -> Unit,
    notifVibrate: Boolean,
    onNotifVibrateChange: (Boolean) -> Unit,
    onSendTest: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SettingsCard {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onBackgroundNotificationsChange(!backgroundNotifications) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Icon(imageVector = ArtaIcons.bell, contentDescription = null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Background delivery", fontSize = 14.sp, color = arta.textPrimary)
                    Text(
                        if (backgroundNotifications) "Messages arrive even when Artemify is closed"
                        else "Only while Artemify is open",
                        fontSize = 12.sp,
                        color = arta.textHandle,
                    )
                }
                Switch(
                    checked = backgroundNotifications,
                    onCheckedChange = onBackgroundNotificationsChange,
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onNotifSoundChange(!notifSound) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text("In-app sounds", fontSize = 14.sp, color = arta.textPrimary)
                    Text("Play sound for incoming messages", fontSize = 12.sp, color = arta.textHandle)
                }
                Switch(
                    checked = notifSound,
                    onCheckedChange = onNotifSoundChange,
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onNotifVibrateChange(!notifVibrate) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text("Vibration", fontSize = 14.sp, color = arta.textPrimary)
                    Text("Vibrate on new notifications", fontSize = 12.sp, color = arta.textHandle)
                }
                Switch(
                    checked = notifVibrate,
                    onCheckedChange = onNotifVibrateChange,
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            Text(
                "🔔 Send test notification",
                style = ArtaTypography.labelLarge,
                color = arta.accentText,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onSendTest)
                    .padding(horizontal = 14.dp, vertical = 13.dp),
            )
        }
    }
}
