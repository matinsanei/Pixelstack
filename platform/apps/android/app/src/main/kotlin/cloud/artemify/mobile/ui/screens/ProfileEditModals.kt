package cloud.artemify.mobile.ui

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile

/**
 * Edit profile modal bottom sheet and field edit dialogs.
 */
@Composable
@OptIn(ExperimentalMaterial3Api::class)
internal fun ProfileEditModals(
    showEditSheet: Boolean,
    onDismissEditSheet: () -> Unit,
    person: SocialProfile?,
    onPickAvatar: () -> Unit,
    onPickCover: () -> Unit,
    onSelectEditField: (String) -> Unit,
    editField: String?,
    onDismissEditField: () -> Unit,
    editBusy: Boolean,
    onSaveEdit: (String, String) -> Unit,
    arta: ArtaColors,
) {
    if (showEditSheet && person != null) {
        ModalBottomSheet(
            onDismissRequest = onDismissEditSheet,
            containerColor = if (arta.isDark) Color(0xFF161619) else Color(0xFFFFFFFF),
            shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 32.dp),
            ) {
                Text(
                    "Edit Profile",
                    style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                )
                Spacer(Modifier.height(16.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(arta.surfaceMuted)
                            .clickable { onPickAvatar() }
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = ArtaIcons.photoImg,
                                contentDescription = null,
                                tint = arta.accent,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text("Change Avatar", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = arta.textPrimary)
                        }
                    }

                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(arta.surfaceMuted)
                            .clickable { onPickCover() }
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = ArtaIcons.photoImg,
                                contentDescription = null,
                                tint = arta.accent,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text("Change Cover", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = arta.textPrimary)
                        }
                    }
                }

                Spacer(Modifier.height(16.dp))

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(arta.surfaceMuted),
                ) {
                    FieldRow(
                        label = "Display Name",
                        value = person.displayName.ifEmpty { "Add your name" },
                        muted = person.displayName.isEmpty(),
                        onClick = { onSelectEditField("name") },
                    )
                    FieldDivider()
                    FieldRow(
                        label = "Username",
                        value = "@${person.username}",
                        onClick = { onSelectEditField("username") },
                    )
                    FieldDivider()
                    FieldRow(
                        label = "Bio",
                        value = person.bio.ifEmpty { "Add bio..." },
                        muted = person.bio.isEmpty(),
                        onClick = { onSelectEditField("bio") },
                    )
                    FieldDivider()
                    FieldRow(
                        label = "Birthday",
                        value = person.birthDate?.takeIf { it.isNotEmpty() }?.let { formatBirthLabel(it) } ?: "Add birthday",
                        muted = person.birthDate.isNullOrBlank(),
                        onClick = { onSelectEditField("birthday") },
                    )
                }
            }
        }
    }

    editField?.let { field ->
        val initial = when (field) {
            "name" -> person?.displayName.orEmpty()
            "bio" -> person?.bio.orEmpty()
            "birthday" -> person?.birthDate.orEmpty()
            else -> person?.username.orEmpty()
        }
        val title = when (field) {
            "name" -> "Edit name"
            "bio" -> "Edit bio"
            "birthday" -> "Edit birthday"
            else -> "Change username"
        }
        EditDialog(
            title = title,
            initial = initial,
            busy = editBusy,
            onDismiss = onDismissEditField,
            onSave = { onSaveEdit(field, it) },
        )
    }
}
