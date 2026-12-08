package cloud.artemify.mobile.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
internal fun ChatNotJoinedCard(
    avatarUrl: String,
    title: String,
    isChannel: Boolean,
    theme: ChatUiTheme,
    arta: ArtaColors,
    onJoin: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding(),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .clip(RoundedCornerShape(32.dp)),
        ) {
            // Frosted glass card
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(if (theme.dark) Color(0xFF18181C).copy(alpha = 0.95f) else Color(0xFFFFFFFF).copy(alpha = 0.95f))
                    .border(
                        width = 1.dp,
                        color = if (theme.dark) Color.White.copy(alpha = 0.12f) else Color.Black.copy(alpha = 0.08f),
                        shape = RoundedCornerShape(32.dp),
                    )
                    .padding(horizontal = 28.dp, vertical = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                // Avatar with smooth circular ambient halo
                Box(
                    modifier = Modifier
                        .size(116.dp)
                        .background(
                            Brush.radialGradient(
                                listOf(
                                    arta.accent.copy(alpha = 0.38f),
                                    arta.accent.copy(alpha = 0.12f),
                                    Color.Transparent,
                                ),
                            ),
                            shape = CircleShape,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    ChatAvatar(
                        url = avatarUrl,
                        name = title,
                        size = 80.dp,
                        theme = theme,
                        onClick = null,
                    )
                }
                Spacer(Modifier.height(18.dp))
                Text(
                    title,
                    style = ArtaTypography.titleLarge.copy(fontWeight = FontWeight.Bold, fontSize = 20.sp),
                    color = theme.ink,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    if (isChannel)
                        "Subscribe to this channel to view posts and updates."
                    else
                        "Join this group to participate in discussions.",
                    style = ArtaTypography.bodyMedium.copy(fontSize = 13.sp),
                    color = theme.inkSoft,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 8.dp),
                )
                Spacer(Modifier.height(24.dp))
                // CTA button — sleek rounded accent pill
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(RoundedCornerShape(24.dp))
                        .background(arta.accent)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                            onClick = onJoin,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        if (isChannel) "Subscribe to Channel" else "Join Group",
                        color = Color.White,
                        style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold, fontSize = 15.sp),
                    )
                }
            }
        }
    }
}

@Composable
internal fun ChatReadOnlyChannelBar(
    theme: ChatUiTheme,
    arta: ArtaColors,
    doodleTheme: ChatUiTheme,
    doodleTile: ImageBitmap,
    doodleTint: Color?,
    doodleEnabled: Boolean,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 14.dp, vertical = 8.dp)
            .clip(RoundedCornerShape(24.dp)),
    ) {
        // Blur backdrop
        Canvas(
            Modifier
                .matchParentSize()
                .blur(20.dp),
        ) {
            drawDoodleTile(
                base = doodleTheme.wall,
                tile = doodleTile,
                tint = doodleTint,
                enabled = doodleEnabled,
            )
        }
        // Frosted glass surface
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .background(theme.panel.copy(alpha = 0.84f))
                .border(
                    width = 1.dp,
                    color = Color.White.copy(alpha = if (theme.dark) 0.12f else 0.45f),
                    shape = RoundedCornerShape(24.dp),
                )
                .padding(horizontal = 18.dp, vertical = 12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(arta.accent.copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.channels,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                    tint = arta.accent,
                )
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    "Channel Broadcast",
                    style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.SemiBold, fontSize = 14.sp),
                    color = theme.ink,
                )
                Text(
                    "Only administrators can post messages",
                    style = ArtaTypography.labelMedium.copy(fontSize = 12.sp),
                    color = theme.inkSoft,
                )
            }
            Spacer(Modifier.width(8.dp))
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(theme.hairline.copy(alpha = 0.4f))
                    .padding(horizontal = 10.dp, vertical = 5.dp),
            ) {
                Text(
                    "Read Only",
                    style = ArtaTypography.labelMedium.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium),
                    color = theme.inkSoft,
                )
            }
        }
    }
}
