package cloud.artemify.mobile.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography

/**
 * Privacy & Passcode sub-page.
 */
@Composable
fun PrivacyPasscodeSection(
    arta: ArtaColors,
    passcodeLock: Boolean,
    onPasscodeToggle: (Boolean) -> Unit,
    onChangePasscode: () -> Unit,
    passcodeTimeoutSec: Int,
    onTimeoutChange: (Int) -> Unit,
    lastSeenPolicy: String,
    onOpenPrivacy: () -> Unit,
    photoPolicy: String,
    onPhotoPolicyToggle: () -> Unit,
    readReceipts: Boolean,
    onReadReceiptsChange: (Boolean) -> Unit,
    forwardLink: Boolean,
    onForwardLinkChange: (Boolean) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SettingsCard {
            // Passcode Lock Switch
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onPasscodeToggle(!passcodeLock) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Icon(imageVector = ArtaIcons.lock, contentDescription = null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Passcode lock", fontSize = 14.sp, color = arta.textPrimary)
                    Text("Require 4-digit PIN when opening Artemify", fontSize = 12.sp, color = arta.textHandle)
                }
                Switch(
                    checked = passcodeLock,
                    onCheckedChange = onPasscodeToggle,
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }

            if (passcodeLock) {
                Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(onClick = onChangePasscode)
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Change Passcode", fontSize = 14.sp, color = arta.textPrimary)
                        Text("Update your 4-digit security PIN", fontSize = 12.sp, color = arta.textHandle)
                    }
                    Text("Edit", style = ArtaTypography.labelLarge, color = arta.accentText)
                }
                Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            val next = when (passcodeTimeoutSec) {
                                0 -> 60
                                60 -> 300
                                else -> 0
                            }
                            onTimeoutChange(next)
                        }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("Auto-lock", fontSize = 14.sp, color = arta.textPrimary)
                        Text("Lock after background timeout", fontSize = 12.sp, color = arta.textHandle)
                    }
                    Text(
                        when (passcodeTimeoutSec) {
                            0 -> "Immediately"
                            60 -> "In 1 min"
                            else -> "In 5 min"
                        },
                        style = ArtaTypography.labelMedium,
                        color = arta.accentText,
                    )
                }
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            // Last Seen
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onOpenPrivacy)
                    .padding(horizontal = 14.dp, vertical = 13.dp),
            ) {
                Icon(imageVector = ArtaIcons.eye, contentDescription = null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Last seen", fontSize = 14.sp, color = arta.textPrimary)
                    Text(
                        when (lastSeenPolicy) {
                            "contacts" -> "My contacts"
                            "nobody" -> "Nobody"
                            else -> "Everybody"
                        },
                        fontSize = 12.sp,
                        color = arta.textHandle,
                    )
                }
                Icon(imageVector = ArtaIcons.chevronRight, contentDescription = null, tint = arta.textHandle, modifier = Modifier.size(15.dp))
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            // Profile Photo
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onPhotoPolicyToggle)
                    .padding(horizontal = 14.dp, vertical = 13.dp),
            ) {
                Icon(imageVector = ArtaIcons.userStroke, contentDescription = null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Profile photo", fontSize = 14.sp, color = arta.textPrimary)
                    Text(
                        when (photoPolicy) {
                            "nobody" -> "Nobody"
                            "contacts" -> "My contacts"
                            else -> "Everybody"
                        },
                        fontSize = 12.sp,
                        color = arta.textHandle,
                    )
                }
                Icon(imageVector = ArtaIcons.chevronRight, contentDescription = null, tint = arta.textHandle, modifier = Modifier.size(15.dp))
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            // Read receipts
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onReadReceiptsChange(!readReceipts) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Icon(imageVector = ArtaIcons.check, contentDescription = null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Read receipts", fontSize = 14.sp, color = arta.textPrimary)
                    Text("Show when you've read messages", fontSize = 12.sp, color = arta.textHandle)
                }
                Switch(
                    checked = readReceipts,
                    onCheckedChange = onReadReceiptsChange,
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }

            Box(Modifier.fillMaxWidth().height(1.dp).background(arta.border))

            // Forwarding link
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onForwardLinkChange(!forwardLink) }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Icon(imageVector = ArtaIcons.chevronRight, contentDescription = null, tint = arta.textPrimary, modifier = Modifier.size(17.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("Forwarding privacy", fontSize = 14.sp, color = arta.textPrimary)
                    Text("Include link to your profile in forwarded messages", fontSize = 12.sp, color = arta.textHandle)
                }
                Switch(
                    checked = forwardLink,
                    onCheckedChange = onForwardLinkChange,
                    colors = SwitchDefaults.colors(checkedThumbColor = arta.onAccent, checkedTrackColor = arta.accent),
                )
            }
        }
    }
}
