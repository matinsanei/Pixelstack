package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.SpaceInfo
import kotlinx.coroutines.launch

/**
 * Data holder for incoming invite target.
 */
data class IncomingSpaceInvite(
    val kind: String, // "groups" or "channels"
    val slug: String,
    val info: SpaceInfo,
    val inviteCode: String? = null,
)

/**
 * JoinSpaceDialog — modal bottom sheet displayed when the user opens an invite deep link
 * (e.g. `https://artemify.cloud/m664b7xkn5` or `artemify://...`).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JoinSpaceDialog(
    target: IncomingSpaceInvite,
    onDismiss: () -> Unit,
    onJoined: (roomRef: String) -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val arta = LocalArta.current
    val scope = rememberCoroutineScope()
    var isJoining by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val isGroup = target.kind == "groups" || target.kind == "g"
    val typeLabel = if (isGroup) "Group" else "Channel"

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color(0xFF141419),
        contentColor = Color.White,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .padding(bottom = 32.dp, top = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            // Space Avatar
            SocialAvatar(
                url = target.info.avatarUrl,
                username = target.slug,
                displayName = target.info.name,
                sizeDp = 76,
            )

            Spacer(Modifier.height(14.dp))

            // Space Name
            Text(
                text = target.info.name.ifBlank { target.slug },
                style = ArtaTypography.titleLarge.copy(
                    fontWeight = FontWeight.Bold,
                    fontSize = 20.sp,
                ),
                color = Color.White,
                textAlign = TextAlign.Center,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )

            Spacer(Modifier.height(4.dp))

            // Type badge & member count pill
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(Color(0x22FFFFFF))
                    .border(0.5.dp, Color(0x33FFFFFF), RoundedCornerShape(50))
                    .padding(horizontal = 10.dp, vertical = 4.dp),
            ) {
                Icon(
                    imageVector = if (isGroup) ArtaIcons.people else ArtaIcons.channels,
                    contentDescription = null,
                    tint = arta.accent,
                    modifier = Modifier.size(13.dp),
                )
                Spacer(Modifier.width(5.dp))
                Text(
                    text = "$typeLabel • ${target.info.memberCount} members",
                    style = ArtaTypography.labelMedium.copy(fontSize = 12.sp),
                    color = Color.White.copy(alpha = 0.85f),
                )
            }

            // Description
            if (target.info.description.isNotBlank()) {
                Spacer(Modifier.height(14.dp))
                Text(
                    text = target.info.description,
                    style = ArtaTypography.bodyMedium.copy(
                        fontSize = 13.5.sp,
                        lineHeight = 20.sp,
                    ),
                    color = Color.White.copy(alpha = 0.70f),
                    textAlign = TextAlign.Center,
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            if (errorMessage != null) {
                Spacer(Modifier.height(12.dp))
                Text(
                    text = errorMessage.orEmpty(),
                    color = Color(0xFFFF5252),
                    style = ArtaTypography.bodySmall,
                    textAlign = TextAlign.Center,
                )
            }

            Spacer(Modifier.height(24.dp))

            // Join Action Button
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(arta.accent)
                    .clickable(enabled = !isJoining) {
                        isJoining = true
                        errorMessage = null
                        scope.launch {
                            val success = try {
                                if (target.inviteCode != null) {
                                    if (isGroup) {
                                        AppGraph.api.joinGroupByCode(target.inviteCode)
                                    } else {
                                        AppGraph.api.joinChannelByCode(target.inviteCode)
                                    }
                                } else {
                                    if (isGroup) {
                                        AppGraph.api.joinGroup(target.slug)
                                    } else {
                                        AppGraph.api.joinChannel(target.slug)
                                    }
                                }
                            } catch (e: Exception) {
                                false
                            }

                            if (success) {
                                sheetState.hide()
                                onJoined(if (isGroup) "g:${target.slug}" else "c:${target.slug}")
                            } else {
                                isJoining = false
                                errorMessage = "Could not join $typeLabel. You may already be a member or the link expired."
                            }
                        }
                    },
                contentAlignment = Alignment.Center,
            ) {
                if (isJoining) {
                    CircularProgressIndicator(
                        color = Color.White,
                        modifier = Modifier.size(22.dp),
                        strokeWidth = 2.dp,
                    )
                } else {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = ArtaIcons.plus,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(18.dp),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Join $typeLabel",
                            style = ArtaTypography.titleSmall.copy(
                                fontWeight = FontWeight.Bold,
                                fontSize = 15.sp,
                            ),
                            color = Color.White,
                        )
                    }
                }
            }

            Spacer(Modifier.height(10.dp))

            // Cancel button
            Text(
                text = "Cancel",
                style = ArtaTypography.labelMedium.copy(fontSize = 13.sp),
                color = Color.White.copy(alpha = 0.50f),
                modifier = Modifier
                    .clip(CircleShape)
                    .clickable { onDismiss() }
                    .padding(horizontal = 16.dp, vertical = 8.dp),
            )
        }
    }
}
