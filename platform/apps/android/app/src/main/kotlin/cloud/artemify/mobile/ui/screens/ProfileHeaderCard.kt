package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.timeAgo

/**
 * The profile header card:
 * Cover banner, centered overlapping avatar, display name, verified badge,
 * online/last-seen status, role tags, and main CTA buttons (Edit/Settings or Message/Follow).
 */
@Composable
internal fun ProfileHeaderCard(
    person: SocialProfile?,
    isSelf: Boolean,
    viewUsername: String?,
    uploadBusy: Boolean,
    pickTarget: String?,
    onPickCover: () -> Unit,
    onClearCover: () -> Unit,
    onPickAvatar: () -> Unit,
    onBack: () -> Unit,
    onOpenEditSheet: () -> Unit,
    onOpenSettings: () -> Unit,
    onMessage: () -> Unit,
    onOpenStore: () -> Unit = {},
    onOpenMarketplaceTicket: () -> Unit = {},
    signedIn: Boolean,
    isFollowing: Boolean,
    followBusy: Boolean,
    onFollowTap: (String) -> Unit,
    arta: ArtaColors,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp)
            .shadow(
                elevation = 8.dp,
                shape = RoundedCornerShape(24.dp),
                spotColor = if (arta.isDark) Color.Black.copy(alpha = 0.5f) else Color.Black.copy(alpha = 0.08f),
                ambientColor = if (arta.isDark) Color.Black.copy(alpha = 0.35f) else Color.Black.copy(alpha = 0.04f),
            )
            .clip(RoundedCornerShape(24.dp))
            .background(arta.surfaceMuted)
            .border(1.dp, arta.border, RoundedCornerShape(24.dp))
            .padding(bottom = 14.dp),
    ) {
        // Cover Banner + Overlapping Avatar
        Box(
            modifier = Modifier.fillMaxWidth(),
            contentAlignment = Alignment.BottomCenter,
        ) {
            // Cover with seamless rounded top and smooth rounded bottom
            Box(
                Modifier
                    .fillMaxWidth()
                    .padding(bottom = 44.dp)
                    .height(130.dp)
                    .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp, bottomStart = 16.dp, bottomEnd = 16.dp))
                    .background(if (arta.isDark) Color(0xFF1A1A1D) else Color(0xFFE8E8EC)),
            ) {
                if (!person?.coverUrl.isNullOrEmpty()) {
                    AsyncImage(
                        model = person?.coverUrl,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                }

                if (uploadBusy && pickTarget == "cover") {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.55f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        CircularProgressIndicator(
                            color = Color.White,
                            modifier = Modifier.size(28.dp),
                            strokeWidth = 2.5.dp,
                        )
                    }
                }

                // Top Left: Back button
                if (viewUsername != null) {
                    coverChip(
                        enabled = true,
                        contentDescription = "Back",
                        icon = ArtaIcons.arrowLeft,
                        tint = Color.White,
                        onClick = onBack,
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(10.dp),
                    )
                }

                // Top Right: Cover change/remove for self
                if (isSelf) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(10.dp),
                    ) {
                        coverChip(
                            enabled = !uploadBusy,
                            contentDescription = "Change profile cover",
                            icon = ArtaIcons.pencil,
                            tint = Color(0xFFFFFFFF),
                            onClick = onPickCover,
                        )
                        if (!person?.coverUrl.isNullOrEmpty()) {
                            coverChip(
                                enabled = !uploadBusy,
                                contentDescription = "Remove profile cover",
                                icon = ArtaIcons.close,
                                tint = Color(0xFFFFFFFF),
                                onClick = onClearCover,
                            )
                        }
                    }
                }
            }

            // Avatar centered in its ring plate
            Box(
                Modifier
                    .size(90.dp)
                    .clip(CircleShape)
                    .background(if (arta.isDark) Color(0xFF161619) else Color(0xFFFFFFFF))
                    .padding(3.5.dp)
                    .clip(CircleShape)
                    .background(Color(0xFF000000))
                    .then(
                        if (isSelf) {
                            Modifier.clickable(enabled = !uploadBusy) { onPickAvatar() }
                        } else {
                            Modifier
                        }
                    ),
                contentAlignment = Alignment.Center,
            ) {
                if (person?.avatarUrl?.isNotEmpty() == true) {
                    AsyncImage(
                        model = person.avatarUrl,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                } else {
                    Text(
                        (((person?.displayName ?: "").ifBlank { person?.username ?: "" })
                            .firstOrNull { it.isLetterOrDigit() } ?: '?').uppercase(),
                        color = Color(0xFFFFFFFF),
                        fontSize = 28.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
            }
        }

        // Content immediately under avatar
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp)
                .padding(top = 8.dp),
        ) {
            // Display Name + Verified Badge
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp),
            ) {
                Text(
                    person?.displayName ?: "Loading…",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    color = arta.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (person?.verified == true) {
                    Spacer(Modifier.width(6.dp))
                    VerifiedBadge(size = 18)
                }
            }

            Spacer(Modifier.height(3.dp))

            // Online status / last seen
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (person?.online == true) {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF34C759)),
                    )
                    Spacer(Modifier.width(5.dp))
                    Text("online", fontSize = 12.5.sp, color = Color(0xFF34C759), fontWeight = FontWeight.SemiBold)
                } else if (!person?.lastSeen.isNullOrEmpty()) {
                    Text("last seen " + timeAgo(person?.lastSeen ?: ""), fontSize = 12.5.sp, color = arta.textHandle)
                } else {
                    Text("last seen recently", fontSize = 12.5.sp, color = arta.textHandle)
                }
            }

            Spacer(Modifier.height(14.dp))

            // Action buttons row
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (isSelf) {
                    // Edit Profile button
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(arta.accent.copy(alpha = 0.15f))
                            .border(1.dp, arta.accent.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
                            .clickable { onOpenEditSheet() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = ArtaIcons.pencil,
                                contentDescription = "Edit Profile",
                                tint = arta.accent,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                "Edit Profile",
                                style = ArtaTypography.labelLarge.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.5.sp,
                                    color = arta.accent,
                                ),
                            )
                        }
                    }

                    // Settings button
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF242429) else Color(0xFFECECEF))
                            .border(1.dp, arta.border, RoundedCornerShape(14.dp))
                            .clickable(onClick = onOpenSettings),
                        contentAlignment = Alignment.Center,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = ArtaIcons.settings,
                                contentDescription = "Settings",
                                tint = arta.textPrimary,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                "Settings",
                                style = ArtaTypography.labelLarge.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.5.sp,
                                    color = arta.textPrimary,
                                ),
                            )
                        }
                    }

                    // Store / Marketplace Seller Ticket Button (transforms when approved)
                    val isShopApproved = person?.vendorStatus == "approved"
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF242429) else Color(0xFFECECEF))
                            .border(1.dp, arta.border, RoundedCornerShape(14.dp))
                            .clickable {
                                if (isShopApproved) onOpenStore() else onOpenMarketplaceTicket()
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = if (isShopApproved) ArtaIcons.store else ArtaIcons.cartPlus,
                            contentDescription = if (isShopApproved) "Store" else "Marketplace Seller Request",
                            tint = if (isShopApproved) arta.textPrimary else arta.accent,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                } else if (person != null) {
                    // Message button
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (arta.isDark) Color(0xFF242429) else Color(0xFFECECEF))
                            .border(1.dp, arta.border, RoundedCornerShape(14.dp))
                            .clickable { onMessage() },
                        contentAlignment = Alignment.Center,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = ArtaIcons.messageCircle,
                                contentDescription = "Message",
                                tint = Color(0xFFFF6600),
                                modifier = Modifier.size(17.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                "Message",
                                style = ArtaTypography.labelLarge.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.5.sp,
                                    color = arta.textPrimary,
                                ),
                            )
                        }
                    }

                    // Follow button
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(42.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .then(
                                if (isFollowing) {
                                    Modifier
                                        .background(if (arta.isDark) Color(0xFF242429) else Color(0xFFECECEF))
                                        .border(1.dp, arta.border, RoundedCornerShape(14.dp))
                                } else {
                                    Modifier.background(arta.accent)
                                }
                            )
                            .clickable(enabled = !followBusy) { onFollowTap(person.username) },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = when {
                                !signedIn -> "Sign in"
                                isFollowing -> "Following"
                                else -> "Follow"
                            },
                            style = ArtaTypography.labelLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.5.sp,
                                color = if (isFollowing) arta.textHandle else Color.White,
                            ),
                        )
                    }

                    // Storefront Button (Standard button styling for all users visiting approved shop)
                    if (person.vendorStatus == "approved") {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (arta.isDark) Color(0xFF242429) else Color(0xFFECECEF))
                                .border(1.dp, arta.border, RoundedCornerShape(14.dp))
                                .clickable { onOpenStore() },
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = ArtaIcons.store,
                                contentDescription = "Store",
                                tint = arta.textPrimary,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}
