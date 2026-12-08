package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile

/**
 * Dedicated Distinct Info/About card on ProfileScreen:
 * Followers & Following counts, Username with copy icon, Bio, and Birthday/Age.
 */
@Composable
internal fun ProfileInfoCard(
    person: SocialProfile?,
    isSelf: Boolean,
    failed: Boolean,
    editBusy: Boolean,
    onFollowersClick: () -> Unit,
    onFollowingClick: () -> Unit,
    onEditUsername: () -> Unit,
    onEditBio: () -> Unit,
    onEditBirthday: () -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val clipboard = LocalClipboardManager.current

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
            .shadow(
                elevation = 6.dp,
                shape = RoundedCornerShape(24.dp),
                spotColor = if (arta.isDark) Color.Black.copy(alpha = 0.45f) else Color.Black.copy(alpha = 0.06f),
                ambientColor = if (arta.isDark) Color.Black.copy(alpha = 0.3f) else Color.Black.copy(alpha = 0.03f),
            )
            .clip(RoundedCornerShape(24.dp))
            .background(if (arta.isDark) Color(0xFF161619) else Color(0xFFFFFFFF))
            .border(
                1.dp,
                if (arta.isDark) Color(0xFF27272C) else Color(0xFFE4E4E8),
                RoundedCornerShape(24.dp),
            )
            .padding(vertical = 4.dp),
    ) {
        // Followers & Following Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // Followers column (clickable)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(enabled = person != null && !failed) { onFollowersClick() }
                    .padding(vertical = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = (person?.followers ?: 0).toString(),
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold,
                    color = arta.textPrimary,
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "Followers",
                    fontSize = 12.sp,
                    color = arta.textHandle,
                )
            }

            // Vertical Divider
            Box(
                modifier = Modifier
                    .width(1.dp)
                    .height(28.dp)
                    .background(if (arta.isDark) Color(0xFF27272C) else Color(0xFFE4E4E8)),
            )

            // Following column (clickable)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(10.dp))
                    .clickable(enabled = person != null && !failed) { onFollowingClick() }
                    .padding(vertical = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = (person?.following ?: 0).toString(),
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold,
                    color = arta.textPrimary,
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "Following",
                    fontSize = 12.sp,
                    color = arta.textHandle,
                )
            }
        }

        FieldDivider()

        // Username item with copy button
        FieldRow(
            label = "Username",
            value = "@" + (person?.username.orEmpty()),
            trailing = {
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .clickable {
                            val handleText = person?.username.orEmpty()
                            if (handleText.isNotEmpty()) {
                                clipboard.setText(AnnotatedString("@$handleText"))
                                Toast.makeText(context, "Username copied", Toast.LENGTH_SHORT).show()
                            }
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = ArtaIcons.copy,
                        contentDescription = "Copy",
                        tint = arta.textHandle,
                        modifier = Modifier.size(16.dp),
                    )
                }
            },
            onClick = if (isSelf && !editBusy) {
                { onEditUsername() }
            } else {
                {
                    val handleText = person?.username.orEmpty()
                    if (handleText.isNotEmpty()) {
                        clipboard.setText(AnnotatedString("@$handleText"))
                        Toast.makeText(context, "Username copied", Toast.LENGTH_SHORT).show()
                    }
                }
            },
        )

        // Bio item
        val bioText = person?.bio?.trim().orEmpty()
        if (bioText.isNotEmpty() || isSelf) {
            FieldDivider()
            FieldRow(
                label = "Bio",
                value = if (bioText.isNotEmpty()) bioText else "Add a short bio...",
                muted = bioText.isEmpty(),
                onClick = if (isSelf && !editBusy) { { onEditBio() } } else null,
            )
        }

        // Birthday / Age item
        val birthDate = person?.birthDate
        val hasBirth = !birthDate.isNullOrBlank()
        val hasAge = person?.age != null
        if (hasBirth || hasAge || isSelf) {
            FieldDivider()
            FieldRow(
                label = if (hasBirth || isSelf) "Birthday" else "Age",
                value = when {
                    hasBirth -> formatBirthLabel(birthDate!!)
                    hasAge -> "${person!!.age} years old"
                    else -> "Add your birthday"
                },
                muted = !hasBirth && !hasAge,
                onClick = if (isSelf && !editBusy) { { onEditBirthday() } } else null,
            )
        }
    }
}
