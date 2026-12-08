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
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.SocialProfile
import cloud.artemify.mobile.data.SocialPost
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.data.parseIso
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun LazyListScope.profileContentTabs(
    profileTab: String,
    onTabSelected: (String) -> Unit,
    isSelf: Boolean,
    failed: Boolean,
    person: SocialProfile?,
    posts: List<SocialPost>,
    savedPostsList: List<SocialPost>,
    loadingSavedPosts: Boolean,
    onVote: (String) -> Unit,
    onRemoveSaved: (String) -> Unit,
    onOpenProfile: (String) -> Unit,
    onOpenStoreStage: () -> Unit = {},
    onOpenStoreOnboarding: () -> Unit = {},
    onOpenStudio: () -> Unit = {},
    arta: ArtaColors,
) {
    // ── Posts / Store / Saved / About segmented switcher ────────────
    item {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp)
                .border(1.dp, arta.border, RoundedCornerShape(12.dp))
                .background(arta.surfaceMuted)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            val tabs = buildList {
                add("posts")
                if (person?.vendorStatus == "approved") add("store")
                if (isSelf) add("saved")
                add("about")
            }
            tabs.forEach { entry ->
                val active = profileTab == entry
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(36.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .then(
                            if (active) {
                                Modifier.background(
                                    if (arta.isDark) Color(0xFFFFFFFF) else Color(0xFF18181B),
                                )
                            } else {
                                Modifier
                            },
                        )
                        .clickable { onTabSelected(entry) },
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        entry.replaceFirstChar { it.uppercase() },
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = when {
                            active && arta.isDark -> Color(0xFF000000)
                            active -> Color(0xFFFFFFFF)
                            else -> arta.textHandle
                        },
                    )
                }
            }
        }
    }

    if (profileTab == "about" && person != null && !failed) {
        item {
            Column(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .border(1.dp, arta.border, RoundedCornerShape(12.dp))
                    .background(arta.surfaceMuted)
                    .padding(16.dp),
            ) {
                Text(
                    person.bio.ifEmpty { "No bio yet." },
                    fontSize = 14.sp,
                    color = arta.textPrimary,
                )
                person.age?.let { age ->
                    Text("Age $age", fontSize = 14.sp, color = arta.textPrimary, modifier = Modifier.padding(top = 4.dp))
                }
                if (isSelf && !person.birthDate.isNullOrBlank()) {
                    Text(
                        "Born " + formatBirthLabel(person.birthDate!!) + " (only you see this)",
                        fontSize = 14.sp,
                        color = arta.textPrimary,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
                person.createdAt.takeIf { it.isNotEmpty() }?.let { iso ->
                    parseIso(iso)?.let { epoch ->
                        Text(
                            "Joined " + SimpleDateFormat("MMMM yyyy", Locale.ENGLISH)
                                .format(Date(epoch)),
                            fontSize = 12.sp,
                            color = arta.textHandle,
                            modifier = Modifier.padding(top = 12.dp),
                        )
                    }
                }
            }
        }
    }

    if (profileTab == "store" && !failed) {
        val store = StorefrontRepository.currentStore
        if (store != null) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "${store.storeName} Official Storefront",
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                    )
                    if (isSelf) {
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color(0xFFFF2A85))
                                .clickable { onOpenStudio() }
                                .padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "CMS Studio",
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = Color.White,
                            )
                        }
                    }
                }
            }
            items(store.blocks, key = { it.id }) { block ->
                DynamicBlockRenderer(block = block)
            }
        } else {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 10.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(arta.surfaceMuted)
                        .border(1.dp, arta.border, RoundedCornerShape(16.dp))
                        .padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(
                        imageVector = ArtaIcons.store,
                        contentDescription = null,
                        tint = Color(0xFFFF2A85),
                        modifier = Modifier.size(38.dp),
                    )
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = if (isSelf) "Storefront Not Set Up Yet" else "Storefront Not Available",
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = if (isSelf) {
                            if (person?.vendorStatus == "approved") "You have been approved to launch your storefront. Tap below to begin setup."
                            else "Your seller account is pending approval before you can publish your storefront."
                        } else {
                            "This user has not published their official storefront yet."
                        },
                        style = ArtaTypography.bodySmall.copy(fontSize = 12.sp),
                        color = arta.textHandle,
                        textAlign = TextAlign.Center,
                    )
                    if (isSelf && person?.vendorStatus == "approved") {
                        Spacer(Modifier.height(14.dp))
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color(0xFFFF2A85))
                                .clickable { onOpenStoreOnboarding() }
                                .padding(horizontal = 18.dp, vertical = 9.dp),
                        ) {
                            Text(
                                text = "Setup Storefront",
                                style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = Color.White,
                            )
                        }
                    }
                }
            }
        }
    }

    if (profileTab == "posts" && !failed) {
        items(posts, key = { it.id }) { post ->
            PostCard(
                post = post,
                saved = false,
                onVote = { postId -> onVote(postId) },
                onSave = { },
                onOpenProfile = { username -> onOpenProfile(username) },
            )
        }
        if (person != null && posts.isEmpty()) {
            item {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .padding(20.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        "No posts yet.",
                        style = ArtaTypography.labelLarge,
                        color = arta.textHandle,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        }
    }

    if (profileTab == "saved" && !failed) {
        if (loadingSavedPosts) {
            item {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .padding(32.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    CircularProgressIndicator(color = arta.accent)
                }
            }
        } else if (savedPostsList.isEmpty()) {
            item {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(
                            imageVector = ArtaIcons.bookmark,
                            contentDescription = null,
                            tint = arta.textHandle,
                            modifier = Modifier.size(36.dp),
                        )
                        Spacer(Modifier.height(8.dp))
                        Text(
                            "No saved posts yet.",
                            style = ArtaTypography.titleSmall,
                            color = arta.textPrimary,
                            fontWeight = FontWeight.Bold,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            "Tap the bookmark icon on any post in your feed to save it here.",
                            style = ArtaTypography.bodySmall,
                            color = arta.textHandle,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }
        } else {
            items(savedPostsList, key = { it.id }) { post ->
                PostCard(
                    post = post,
                    saved = true,
                    onVote = { postId -> onVote(postId) },
                    onSave = { postId -> onRemoveSaved(postId) },
                    onOpenProfile = { username -> onOpenProfile(username) },
                )
            }
        }
    }
}
