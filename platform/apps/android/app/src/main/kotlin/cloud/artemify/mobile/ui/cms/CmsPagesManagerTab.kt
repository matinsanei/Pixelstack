package cloud.artemify.mobile.ui.cms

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CmsPage
import cloud.artemify.mobile.data.CmsRepository
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.store.onboarding.LuxuryInputField
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors

@Composable
fun CmsPagesManagerTab(
    storeHandle: String,
    modifier: Modifier = Modifier,
) {
    val colors = rememberShopColors()
    var showCreateDialog by remember { mutableStateOf(false) }
    var newTitle by remember { mutableStateOf("") }
    var newSlug by remember { mutableStateOf("") }

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
    ) {
        // ── Header & Create Button ──────────────────────────────────
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column {
                Text(
                    text = "STORE PAGES & SLUGS",
                    style = ArtaTypography.labelSmall.copy(
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.sp,
                    ),
                    color = colors.textSecondary,
                )
                Text(
                    text = "${CmsRepository.pages.size} Configured Routes",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = colors.textPrimary,
                )
            }

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(colors.accent)
                    .clickable { showCreateDialog = true }
                    .padding(horizontal = 12.dp, vertical = 7.dp),
            ) {
                Text(
                    text = "+ New Page",
                    style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                    color = colors.onAccent,
                )
            }
        }

        Spacer(Modifier.height(16.dp))

        // ── Create New Page Inline Form ─────────────────────────────
        if (showCreateDialog) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(14.dp))
                    .padding(16.dp),
            ) {
                Column {
                    Text(
                        text = "NEW ROUTE SPECIFICATION",
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                        ),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "PAGE TITLE",
                        value = newTitle,
                        onValueChange = {
                            newTitle = it
                            if (newSlug.isBlank()) {
                                newSlug = it.lowercase().replace(" ", "-")
                            }
                        },
                        placeholder = "e.g. Lookbook 2026, Commissions",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "UNIQUE SLUG",
                        value = newSlug,
                        onValueChange = { newSlug = it.lowercase().replace(" ", "-") },
                        placeholder = "lookbook",
                        prefix = "/@",
                    )
                    Spacer(Modifier.height(14.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End,
                    ) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(colors.surface)
                                .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                                .clickable { showCreateDialog = false }
                                .padding(horizontal = 12.dp, vertical = 6.dp),
                        ) {
                            Text("Cancel", fontSize = 12.sp, color = colors.textSecondary)
                        }
                        Spacer(Modifier.width(8.dp))
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(colors.accent)
                                .clickable(enabled = newTitle.isNotBlank() && newSlug.isNotBlank()) {
                                    CmsRepository.createPage(newTitle, newSlug)
                                    newTitle = ""
                                    newSlug = ""
                                    showCreateDialog = false
                                }
                                .padding(horizontal = 14.dp, vertical = 6.dp),
                        ) {
                            Text("Create Page", fontSize = 12.sp, color = colors.onAccent, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
        }

        // ── Pages List ──────────────────────────────────────────────
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            items(CmsRepository.pages, key = { it.id }) { page ->
                val isActive = page.id == CmsRepository.activePageId
                PageRowItem(
                    page = page,
                    storeHandle = storeHandle,
                    isActive = isActive,
                    colors = colors,
                    onSelect = { CmsRepository.activePageId = page.id },
                    onTogglePublish = {
                        CmsRepository.updatePage(page.id, page.title, page.slug, !page.isPublished)
                    },
                    onDelete = { CmsRepository.deletePage(page.id) },
                )
            }
        }
    }
}

@Composable
private fun PageRowItem(
    page: CmsPage,
    storeHandle: String,
    isActive: Boolean,
    colors: ShopThemeColors,
    onSelect: () -> Unit,
    onTogglePublish: () -> Unit,
    onDelete: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (isActive) colors.surfaceElevated else colors.surface)
            .border(
                1.dp,
                if (isActive) colors.accent else colors.border,
                RoundedCornerShape(12.dp),
            )
            .clickable { onSelect() }
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = page.title,
                    style = ArtaTypography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                    color = colors.textPrimary,
                )
                Spacer(Modifier.width(8.dp))
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(if (page.isPublished) Color(0xFF1E281E) else Color(0xFF282020))
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                ) {
                    Text(
                        text = if (page.isPublished) "PUBLISHED" else "DRAFT",
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (page.isPublished) Color(0xFF81C784) else Color(0xFFE57373),
                    )
                }
            }

            Spacer(Modifier.height(4.dp))

            Text(
                text = "artemify.cloud/@$storeHandle/${page.slug} • ${page.blocks.size} blocks",
                style = ArtaTypography.labelSmall.copy(fontSize = 11.sp),
                color = colors.textSecondary,
            )
        }

        Spacer(Modifier.width(10.dp))

        // Toggle Publish, Duplicate & Delete Icons
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                    .clickable { CmsRepository.duplicatePage(page.id) },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.copy,
                    contentDescription = "Duplicate",
                    tint = colors.textPrimary,
                    modifier = Modifier.size(13.dp),
                )
            }

            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                    .clickable { onTogglePublish() },
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.link,
                    contentDescription = "Publish",
                    tint = if (page.isPublished) colors.textPrimary else colors.textSecondary.copy(alpha = 0.5f),
                    modifier = Modifier.size(14.dp),
                )
            }

            if (CmsRepository.pages.size > 1) {
                Box(
                    modifier = Modifier
                        .size(30.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(colors.surfaceElevated)
                        .border(1.dp, colors.border, RoundedCornerShape(6.dp))
                        .clickable { onDelete() },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("✕", fontSize = 11.sp, color = Color(0xFFE57373))
                }
            }
        }
    }
}
