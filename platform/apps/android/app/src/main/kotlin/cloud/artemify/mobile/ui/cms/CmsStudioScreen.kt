package cloud.artemify.mobile.ui.cms

import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.data.CmsRepository
import cloud.artemify.mobile.data.StoreThemeTone
import cloud.artemify.mobile.data.StorefrontLayout
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.store.onboarding.LuxuryInputField
import cloud.artemify.mobile.ui.storefront.ShopThemeColors
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import java.io.File
import java.io.IOException

@Composable
fun CmsStudioScreen(
    store: StorefrontLayout,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    onBack: () -> Unit = {},
    onLivePreview: () -> Unit = {},
) {
    val colors = rememberShopColors()
    var activeTab by remember { mutableStateOf("Profile") } // Profile | Builder | Pages | Theme
    var selectedActionBlock by remember { mutableStateOf<Pair<CmsBlock, Int>?>(null) }
    var inspectingBlock by remember { mutableStateOf<CmsBlock?>(null) }
    var showPreviewSheet by remember { mutableStateOf(false) }
    var showAddBlockModal by remember { mutableStateOf(false) }

    val activePage = CmsRepository.activePage

    androidx.compose.runtime.LaunchedEffect(store.storeHandle) {
        CmsRepository.restoreLocally(store.storeHandle)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.background)
            .statusBarsPadding(),
    ) {
        // ── Top App Bar ─────────────────────────────────────────────
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(
                    top = 6.dp,
                    start = 14.dp,
                    end = 14.dp,
                    bottom = 8.dp,
                ),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(colors.surfaceElevated)
                        .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                        .clickable { onBack() },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("‹", fontSize = 22.sp, color = colors.textPrimary, fontWeight = FontWeight.Bold)
                }

                Spacer(Modifier.width(10.dp))

                Column {
                    Text(
                        text = "STORE SETTINGS",
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold, letterSpacing = 0.5.sp),
                        color = colors.textPrimary,
                    )
                    Text(
                        text = "artemify.cloud/@${store.storeHandle}",
                        style = ArtaTypography.labelSmall.copy(fontSize = 11.sp, fontFamily = FontFamily.Monospace),
                        color = colors.textSecondary,
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                // Light / Dark Mode Toggle Icon Button
                val isLight = colors.isLight
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(colors.surfaceElevated)
                        .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                        .clickable { CmsRepository.toggleLightMode(!isLight) },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = if (isLight) ArtaIcons.moon else ArtaIcons.sun,
                        contentDescription = "Theme",
                        tint = colors.textPrimary,
                        modifier = Modifier.size(17.dp),
                    )
                }

                // Backend Sync Button (Saleor-Rust)
                val isSyncing = CmsRepository.isSyncing
                val syncMsg = CmsRepository.lastSyncMessage
                Box(
                    modifier = Modifier
                        .height(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (isSyncing) colors.surfaceElevated else colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                        .clickable(enabled = !isSyncing) {
                            CmsRepository.saveToBackend(vendorSlug = store.storeHandle)
                        }
                        .padding(horizontal = 10.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (isSyncing) "Saving..." else (syncMsg ?: "Sync"),
                        style = ArtaTypography.labelSmall.copy(fontSize = 11.sp, fontWeight = FontWeight.Bold),
                        color = if (syncMsg == "Synced to Cloud") Color(0xFF4CAF50) else colors.textPrimary,
                        maxLines = 1,
                        softWrap = false,
                    )
                }

                // Live Preview Button
                Box(
                    modifier = Modifier
                        .height(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(colors.accent)
                        .clickable { showPreviewSheet = true }
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "Preview",
                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 11.5.sp),
                        color = colors.onAccent,
                        maxLines = 1,
                        softWrap = false,
                    )
                }
            }
        }

        // ── Tab Navigation ──────────────────────────────────────────
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 6.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(colors.surfaceElevated)
                .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                .padding(3.dp),
        ) {
            CmsNavTab("Profile", isSelected = activeTab == "Profile", colors = colors, modifier = Modifier.weight(1f)) {
                activeTab = "Profile"
            }
            CmsNavTab("Blocks", isSelected = activeTab == "Builder", colors = colors, modifier = Modifier.weight(1f)) {
                activeTab = "Builder"
            }
            CmsNavTab("Pages", isSelected = activeTab == "Pages", colors = colors, modifier = Modifier.weight(1f)) {
                activeTab = "Pages"
            }
            CmsNavTab("Theme", isSelected = activeTab == "Theme", colors = colors, modifier = Modifier.weight(1f)) {
                activeTab = "Theme"
            }
        }

        // ── Tab Content ─────────────────────────────────────────────
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when (activeTab) {
                "Profile" -> {
                    StoreProfileTab(store = store, colors = colors)
                }
                "Builder" -> {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(14.dp),
                    ) {
                        // Section Header & Add Block Button
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = "STOREFRONT BLOCKS",
                                style = ArtaTypography.labelSmall.copy(
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                ),
                                color = Color(0xFF888894),
                            )

                            // Opens gorgeous Block Archetype Modal with Skeletons!
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(Color.White)
                                    .clickable { showAddBlockModal = true }
                                    .padding(horizontal = 12.dp, vertical = 6.dp),
                            ) {
                                Text(
                                    text = "+ Add Block",
                                    style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = Color(0xFF09090C),
                                )
                            }
                        }

                        Spacer(Modifier.height(12.dp))

                        // Dynamic Blocks List
                        val blocks = activePage?.blocks ?: emptyList()
                        LazyColumn(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            itemsIndexed(
                                items = blocks,
                                key = { _, b -> b.id },
                                contentType = { _, b -> b.type.name },
                            ) { index, block ->
                                CmsBlockItemRow(
                                    block = block,
                                    index = index,
                                    totalBlocks = blocks.size,
                                    onMoveUp = { CmsRepository.moveBlock(index, index - 1) },
                                    onMoveDown = { CmsRepository.moveBlock(index, index + 1) },
                                    onToggleVisibility = { CmsRepository.toggleBlockVisibility(block.id) },
                                    onTap = { selectedActionBlock = Pair(block, index) },
                                )
                            }
                        }
                    }
                }
                "Pages" -> {
                    CmsPagesManagerTab(storeHandle = store.storeHandle)
                }
                "Nav" -> {
                    CmsNavManagerTab()
                }
                "Theme" -> {
                    ThemeCustomizerTab(colors = colors)
                }
            }
        }
    }

    // ── Block Archetype Skeleton Modal Sheet ────────────────────────
    if (showAddBlockModal) {
        CmsAddBlockModalSheet(
            onDismiss = { showAddBlockModal = false },
            onSelectBlock = { type ->
                CmsRepository.addBlockToActivePage(type)
            },
        )
    }

    // ── Block Action Sheet (What would you like to do?) ─────────────
    selectedActionBlock?.let { (block, index) ->
        val totalBlocks = activePage?.blocks?.size ?: 0
        CmsBlockActionSheet(
            block = block,
            index = index,
            totalBlocks = totalBlocks,
            onDismiss = { selectedActionBlock = null },
            onEdit = {
                inspectingBlock = block
                selectedActionBlock = null
            },
            onMoveUp = { CmsRepository.moveBlock(index, index - 1) },
            onMoveDown = { CmsRepository.moveBlock(index, index + 1) },
            onToggleVisibility = { CmsRepository.toggleBlockVisibility(block.id) },
            onDuplicate = { CmsRepository.duplicateBlock(block.id) },
            onDelete = { CmsRepository.deleteBlock(block.id) },
            onCopyToPage = { targetPageId -> CmsRepository.copyBlockToPage(block.id, targetPageId) },
        )
    }

    // ── Inspector Sheet Drawer ──────────────────────────────────────
    inspectingBlock?.let { block ->
        CmsBlockInspectorSheet(
            block = block,
            onDismiss = { inspectingBlock = null },
            onSave = { updated ->
                CmsRepository.updateBlock(updated)
                inspectingBlock = null
            },
            onDelete = { blockId ->
                CmsRepository.deleteBlock(blockId)
                inspectingBlock = null
            },
        )
    }

    // ── Live Preview Modal Sheet ────────────────────────────────────
    if (showPreviewSheet && activePage != null) {
        CmsLivePreviewSheet(
            page = activePage,
            storeHandle = store.storeHandle,
            onDismiss = { showPreviewSheet = false },
        )
    }
}

@Composable
private fun ThemeCustomizerTab(colors: ShopThemeColors) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
    ) {
        Text(
            text = "STORE APPEARANCE & PALETTE",
            style = ArtaTypography.labelSmall.copy(
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
            ),
            color = colors.textSecondary,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = "Configure Theme & Color Mode",
            style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
            color = colors.textPrimary,
        )

        Spacer(Modifier.height(16.dp))

        // Dark / Light Mode Selector Card (ZERO EMOJIS)
        val isLight = colors.isLight
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(colors.surfaceElevated)
                .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column {
                Text("Color Mode", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = colors.textPrimary)
                Text(
                    text = if (isLight) "Active: Light Mode" else "Active: Dark Mode",
                    fontSize = 11.sp,
                    color = colors.textSecondary,
                )
            }

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(colors.accent)
                    .clickable { CmsRepository.toggleLightMode(!isLight) }
                    .padding(horizontal = 12.dp, vertical = 6.dp),
            ) {
                Text(
                    text = if (isLight) "Switch to Dark" else "Switch to Light",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = colors.onAccent,
                )
            }
        }

        Spacer(Modifier.height(16.dp))

        Text(
            text = "PALETTE PRESETS",
            style = ArtaTypography.labelSmall.copy(
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
            ),
            color = colors.textSecondary,
        )

        Spacer(Modifier.height(10.dp))

        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            StoreThemeTone.values().forEach { tone ->
                val isSelected = tone == CmsRepository.activeThemeTone
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isSelected) colors.surfaceElevated else colors.surface)
                        .border(
                            1.dp,
                            if (isSelected) colors.accent else colors.border,
                            RoundedCornerShape(12.dp),
                        )
                        .clickable { CmsRepository.activeThemeTone = tone }
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(Color(tone.bgHex))
                            .border(2.dp, Color(tone.accentHex), CircleShape),
                    )

                    Spacer(Modifier.width(14.dp))

                    Column(modifier = Modifier.weight(1f)) {
                        Text(tone.title, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = colors.textPrimary)
                        Text(tone.description, fontSize = 11.sp, color = colors.textSecondary)
                    }

                    if (isSelected) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(colors.accent)
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        ) {
                            Text("ACTIVE", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = colors.onAccent)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun CmsNavTab(
    title: String,
    isSelected: Boolean,
    colors: ShopThemeColors,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(if (isSelected) colors.surface else Color.Transparent)
            .clickable { onClick() }
            .padding(vertical = 7.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = title,
            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 11.sp),
            color = if (isSelected) colors.textPrimary else colors.textSecondary,
        )
    }
}

@Composable
private fun StoreProfileTab(
    store: StorefrontLayout,
    colors: ShopThemeColors,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var storeName by remember { mutableStateOf(store.storeName) }
    var storeBio by remember { mutableStateOf(store.storeBio) }
    var bannerUrl by remember { mutableStateOf(store.bannerUrl) }
    var avatarUrl by remember { mutableStateOf(store.avatarUrl) }

    var isUploadingBanner by remember { mutableStateOf(false) }
    var isUploadingAvatar by remember { mutableStateOf(false) }
    var isSaving by remember { mutableStateOf(false) }

    val bannerPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        bannerUrl = uri.toString()
        scope.launch {
            isUploadingBanner = true
            val staged = File(context.cacheDir, "store-banner-${System.currentTimeMillis()}.jpg")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read selected banner")

                val remoteUrl = AppGraph.api.uploadSpaceAvatar(staged)
                if (!remoteUrl.isNullOrBlank()) {
                    bannerUrl = remoteUrl
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Banner uploaded successfully", Toast.LENGTH_SHORT).show()
                    }
                } else {
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Banner upload failed. Try again.", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (e: Exception) {
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    Toast.makeText(context, e.message ?: "Upload failed", Toast.LENGTH_SHORT).show()
                }
            } finally {
                staged.delete()
                isUploadingBanner = false
            }
        }
    }

    val avatarPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        avatarUrl = uri.toString()
        scope.launch {
            isUploadingAvatar = true
            val staged = File(context.cacheDir, "store-avatar-${System.currentTimeMillis()}.jpg")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read selected avatar")

                val remoteUrl = AppGraph.api.uploadSpaceAvatar(staged)
                if (!remoteUrl.isNullOrBlank()) {
                    avatarUrl = remoteUrl
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Logo uploaded successfully", Toast.LENGTH_SHORT).show()
                    }
                } else {
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Logo upload failed. Try again.", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (e: Exception) {
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    Toast.makeText(context, e.message ?: "Upload failed", Toast.LENGTH_SHORT).show()
                }
            } finally {
                staged.delete()
                isUploadingAvatar = false
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Banner Section
        Column {
            Text(
                text = "STORE BANNER",
                style = ArtaTypography.labelSmall.copy(
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                ),
                color = colors.textSecondary,
            )
            Spacer(Modifier.height(8.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(130.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(14.dp))
                    .clickable { bannerPicker.launch("image/*") },
                contentAlignment = Alignment.Center,
            ) {
                if (bannerUrl.isNotBlank()) {
                    AsyncImage(
                        model = bannerUrl,
                        contentDescription = "Store Banner",
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                }

                if (isUploadingBanner) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black.copy(alpha = 0.5f)),
                        contentAlignment = Alignment.Center,
                    ) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(28.dp),
                            color = Color.White,
                            strokeWidth = 2.dp,
                        )
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(10.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color.Black.copy(alpha = 0.65f))
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            Icon(
                                imageVector = ArtaIcons.camera,
                                contentDescription = "Change Banner",
                                tint = Color.White,
                                modifier = Modifier.size(14.dp),
                            )
                            Text(
                                text = if (bannerUrl.isNotBlank()) "Change Banner" else "Upload Banner",
                                style = ArtaTypography.labelSmall.copy(fontSize = 11.sp, fontWeight = FontWeight.Bold),
                                color = Color.White,
                            )
                        }
                    }
                }
            }
        }

        // Store Logo / Avatar Section
        Column {
            Text(
                text = "STORE LOGO / AVATAR",
                style = ArtaTypography.labelSmall.copy(
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                ),
                color = colors.textSecondary,
            )
            Spacer(Modifier.height(8.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(14.dp))
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(70.dp)
                        .clip(CircleShape)
                        .background(colors.surface)
                        .border(1.5.dp, colors.border, CircleShape)
                        .clickable { avatarPicker.launch("image/*") },
                    contentAlignment = Alignment.Center,
                ) {
                    if (avatarUrl.isNotBlank()) {
                        AsyncImage(
                            model = avatarUrl,
                            contentDescription = "Store Avatar",
                            modifier = Modifier.fillMaxSize(),
                            contentScale = ContentScale.Crop,
                        )
                    } else {
                        Icon(
                            imageVector = ArtaIcons.camera,
                            contentDescription = "Upload Avatar",
                            tint = colors.textSecondary,
                            modifier = Modifier.size(24.dp),
                        )
                    }

                    if (isUploadingAvatar) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color.Black.copy(alpha = 0.5f)),
                            contentAlignment = Alignment.Center,
                        ) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(22.dp),
                                color = Color.White,
                                strokeWidth = 2.dp,
                            )
                        }
                    }
                }

                Spacer(Modifier.width(16.dp))

                Column(modifier = Modifier.weight(1f)) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(colors.accent)
                            .clickable { avatarPicker.launch("image/*") }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                    ) {
                        Text(
                            text = if (avatarUrl.isNotBlank()) "Change Logo" else "Upload Logo",
                            style = ArtaTypography.labelSmall.copy(fontSize = 11.5.sp, fontWeight = FontWeight.Bold),
                            color = colors.onAccent,
                        )
                    }
                    Spacer(Modifier.height(5.dp))
                    Text(
                        text = "Square image (recommended 500x500px)",
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.5.sp),
                        color = colors.textSecondary,
                    )
                }
            }
        }

        // Store Handle (Merchant identifier)
        Column {
            Text(
                text = "STORE HANDLE",
                style = ArtaTypography.labelSmall.copy(
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                ),
                color = colors.textSecondary,
            )
            Spacer(Modifier.height(6.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.surfaceElevated)
                    .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                    .padding(horizontal = 14.dp, vertical = 12.dp),
            ) {
                Text(
                    text = "@${store.storeHandle}",
                    style = ArtaTypography.bodyMedium.copy(
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp,
                    ),
                    color = colors.textSecondary,
                )
            }
        }

        // Store Name input
        LuxuryInputField(
            label = "STORE NAME",
            value = storeName,
            onValueChange = { storeName = it },
            placeholder = "e.g. Vintage Vault",
        )

        // Store Bio input
        LuxuryInputField(
            label = "STORE BIO",
            value = storeBio,
            onValueChange = { storeBio = it },
            placeholder = "Describe your store, products and values...",
            singleLine = false,
            minHeight = 84,
        )

        Spacer(Modifier.height(4.dp))

        // Save Button
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(if (isSaving) colors.surfaceElevated else colors.accent)
                .clickable(enabled = !isSaving) {
                    isSaving = true
                    StorefrontRepository.updateStoreProfile(
                        name = storeName,
                        bio = storeBio,
                        avatarUrl = avatarUrl,
                        bannerUrl = bannerUrl,
                    ) { success ->
                        isSaving = false
                        android.os.Handler(android.os.Looper.getMainLooper()).post {
                            Toast.makeText(
                                context,
                                if (success) "Store settings saved successfully" else "Failed to update store settings",
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                },
            contentAlignment = Alignment.Center,
        ) {
            if (isSaving) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp),
                    color = colors.accent,
                    strokeWidth = 2.dp,
                )
            } else {
                Text(
                    text = "Save Store Settings",
                    style = ArtaTypography.labelMedium.copy(
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                    ),
                    color = colors.onAccent,
                )
            }
        }

        Spacer(Modifier.height(24.dp))
    }
}
