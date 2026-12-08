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
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.CmsActionType
import cloud.artemify.mobile.data.CmsBlock
import cloud.artemify.mobile.data.CmsBlockType
import cloud.artemify.mobile.data.CmsRepository
import cloud.artemify.mobile.data.StorefrontRepository
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.storefront.MOCK_INSTAGRAM_PRODUCTS
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.store.onboarding.LuxuryInputField
import cloud.artemify.mobile.ui.storefront.rememberShopColors
import coil.compose.AsyncImage
import kotlinx.coroutines.launch
import java.io.File
import java.io.IOException

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CmsBlockInspectorSheet(
    block: CmsBlock,
    onDismiss: () -> Unit,
    onSave: (CmsBlock) -> Unit,
    onDelete: (String) -> Unit,
) {
    val colors = rememberShopColors()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var title by remember { mutableStateOf(block.title) }
    var subtitle by remember { mutableStateOf(block.subtitle) }
    var mediaUrl by remember { mutableStateOf(block.mediaUrl) }
    var videoUrl by remember { mutableStateOf(block.videoUrl ?: "") }
    var targetSlug by remember { mutableStateOf(block.targetSlug) }
    var actionType by remember { mutableStateOf(block.actionType) }
    var actionTarget by remember { mutableStateOf(block.effectiveTarget()) }
    var ctaText by remember { mutableStateOf(block.ctaText) }
    var mediaUrls by remember { mutableStateOf(if (block.mediaUrls.isNotEmpty()) block.mediaUrls else if (block.mediaUrl.isNotBlank()) listOf(block.mediaUrl) else emptyList()) }
    var isUploadingSlide by remember { mutableStateOf(false) }
    var isUploadingMedia by remember { mutableStateOf(false) }

    val slidePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        scope.launch {
            isUploadingSlide = true
            val staged = File(context.cacheDir, "cms-slide-${System.currentTimeMillis()}.jpg")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read chosen image")

                val remoteUrl = AppGraph.api.uploadSpaceAvatar(staged)
                if (!remoteUrl.isNullOrBlank()) {
                    mediaUrls = mediaUrls + remoteUrl
                    if (mediaUrl.isBlank()) mediaUrl = remoteUrl
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Slide image uploaded successfully", Toast.LENGTH_SHORT).show()
                    }
                } else {
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Upload failed. Please try again.", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (e: Exception) {
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    Toast.makeText(context, e.message ?: "Upload failed", Toast.LENGTH_SHORT).show()
                }
            } finally {
                staged.delete()
                isUploadingSlide = false
            }
        }
    }

    val mediaPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        // Immediate local preview so the user sees the image right away
        mediaUrl = uri.toString()
        scope.launch {
            isUploadingMedia = true
            val staged = File(context.cacheDir, "cms-block-${System.currentTimeMillis()}.jpg")
            try {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    staged.outputStream().use { input.copyTo(it) }
                } ?: throw IOException("Could not read chosen image")

                val remoteUrl = AppGraph.api.uploadSpaceAvatar(staged)
                if (!remoteUrl.isNullOrBlank()) {
                    mediaUrl = remoteUrl
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Image uploaded successfully", Toast.LENGTH_SHORT).show()
                    }
                } else {
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        Toast.makeText(context, "Upload failed. Please try again.", Toast.LENGTH_SHORT).show()
                    }
                }
            } catch (e: Exception) {
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    Toast.makeText(context, e.message ?: "Upload failed", Toast.LENGTH_SHORT).show()
                }
            } finally {
                staged.delete()
                isUploadingMedia = false
            }
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = colors.surfaceElevated,
        dragHandle = null,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(20.dp)
                .verticalScroll(rememberScrollState()),
        ) {
            // ── Top Header ──────────────────────────────────────────
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column {
                    Text(
                        text = "BLOCK INSPECTOR",
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            fontFamily = FontFamily.Monospace,
                        ),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = block.type.label,
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = colors.textPrimary,
                    )
                }

                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(colors.surface)
                        .border(1.dp, colors.border, RoundedCornerShape(8.dp))
                        .clickable { onDismiss() },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("✕", fontSize = 14.sp, color = colors.textSecondary)
                }
            }

            Spacer(Modifier.height(18.dp))

            // ── Form Inputs ─────────────────────────────────────────
            // ── Per-Block Form Inputs (Strapi-style Dynamic Zone) ───
            when (block.type) {
                CmsBlockType.ANNOUNCEMENT_TICKER -> {
                    LuxuryInputField(
                        label = "ANNOUNCEMENT BAR TEXT",
                        value = title,
                        onValueChange = { title = it },
                        placeholder = "e.g. FREE EXPRESS SHIPPING ON ALL ORDERS",
                    )
                }

                CmsBlockType.HERO_SLIDER -> {
                    LuxuryInputField(
                        label = "BANNER MAIN TITLE",
                        value = title,
                        onValueChange = { title = it },
                        placeholder = "e.g. Welcome to Our Official Studio",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "SUBTITLE / TAGLINE",
                        value = subtitle,
                        onValueChange = { subtitle = it },
                        placeholder = "e.g. Handcrafted bespoke hardware",
                    )
                    Spacer(Modifier.height(14.dp))

                    Text(
                        text = "SLIDER CAROUSEL SLIDES (${mediaUrls.size})",
                        style = ArtaTypography.labelSmall.copy(
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                        ),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(8.dp))

                    if (mediaUrls.isNotEmpty()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            mediaUrls.forEachIndexed { idx, url ->
                                Box(
                                    modifier = Modifier
                                        .size(110.dp, 80.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                                        .background(colors.surface),
                                ) {
                                    AsyncImage(
                                        model = url,
                                        contentDescription = "Slide ${idx + 1}",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize(),
                                    )
                                    Box(
                                        modifier = Modifier
                                            .align(Alignment.BottomStart)
                                            .background(Color.Black.copy(0.75f))
                                            .padding(horizontal = 6.dp, vertical = 2.dp),
                                    ) {
                                        Text("Slide #${idx + 1}", color = Color.White, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                                    }
                                    Box(
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .padding(4.dp)
                                            .size(22.dp)
                                            .clip(CircleShape)
                                            .background(Color.Black.copy(0.75f))
                                            .clickable {
                                                mediaUrls = mediaUrls.filterIndexed { i, _ -> i != idx }
                                                if (mediaUrl == url) {
                                                    mediaUrl = mediaUrls.firstOrNull() ?: ""
                                                }
                                            },
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text("✕", color = Color.White, fontSize = 10.sp)
                                    }
                                }
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                            .clickable(enabled = !isUploadingSlide) {
                                slidePicker.launch("image/*")
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (isUploadingSlide) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(16.dp),
                                    strokeWidth = 2.dp,
                                    color = colors.accent,
                                )
                                Spacer(Modifier.width(8.dp))
                                Text("Uploading Slide Image...", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = colors.textPrimary)
                            }
                        } else {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(imageVector = ArtaIcons.plus, contentDescription = "Add Slide", tint = colors.accent, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("+ Add Another Slide Image", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = colors.textPrimary)
                            }
                        }
                    }
                }

                CmsBlockType.FEATURED_PRODUCTS -> {
                    LuxuryInputField(
                        label = "SHELF TITLE",
                        value = title,
                        onValueChange = { title = it },
                        placeholder = "e.g. Featured Products",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "SHELF SUBTITLE",
                        value = subtitle,
                        onValueChange = { subtitle = it },
                        placeholder = "e.g. Curated selection from our workshop",
                    )
                    Spacer(Modifier.height(12.dp))
                    Text(
                        text = "LIVE CATALOG SYNC (${StorefrontRepository.storeProducts.size} Products Active)",
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "This showcase dynamically presents products from your Saleor-Rust store catalog.",
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                        color = colors.textSecondary,
                    )
                }

                CmsBlockType.CATEGORY_GRID -> {
                    LuxuryInputField(
                        label = "GRID HEADING",
                        value = title,
                        onValueChange = { title = it },
                        placeholder = "e.g. Shop By Category",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "SUBTITLE",
                        value = subtitle,
                        onValueChange = { subtitle = it },
                        placeholder = "e.g. Browse curated collections",
                    )
                }

                CmsBlockType.PROMO_BANNER, CmsBlockType.BRAND_STORY -> {
                    val isStory = block.type == CmsBlockType.BRAND_STORY
                    LuxuryInputField(
                        label = if (isStory) "STORY HEADING" else "CAMPAIGN HEADLINE",
                        value = title,
                        onValueChange = { title = it },
                        placeholder = if (isStory) "e.g. Craftsmanship & Ethos" else "e.g. Limited Edition Drop",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = if (isStory) "STORY / MANIFESTO TEXT" else "PROMOTION DESCRIPTION",
                        value = subtitle,
                        onValueChange = { subtitle = it },
                        placeholder = if (isStory) "Write the story, heritage, and philosophy behind your products..." else "Details of the offer...",
                        singleLine = false,
                    )
                    Spacer(Modifier.height(14.dp))

                    Text(
                        text = "COVER IMAGE",
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(6.dp))

                    if (mediaUrl.isNotBlank()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(130.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                                .background(colors.surface),
                        ) {
                            AsyncImage(
                                model = mediaUrl,
                                contentDescription = "Cover Preview",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize(),
                            )
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(8.dp)
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(Color.Black.copy(alpha = 0.65f))
                                    .clickable { mediaUrl = "" },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("✕", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                            .clickable(enabled = !isUploadingMedia) {
                                mediaPicker.launch("image/*")
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (isUploadingMedia) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = colors.accent)
                                Spacer(Modifier.width(8.dp))
                                Text("Uploading Image...", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = colors.textPrimary)
                            }
                        } else {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(imageVector = ArtaIcons.photoImg, contentDescription = "Upload", tint = colors.accent, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(if (mediaUrl.isBlank()) "Upload Image from Device" else "Change Image from Device", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = colors.textPrimary)
                            }
                        }
                    }
                }

                CmsBlockType.VIDEO_REEL -> {
                    LuxuryInputField(
                        label = "REEL TITLE",
                        value = title,
                        onValueChange = { title = it },
                        placeholder = "e.g. Workshop Test Run",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "CAPTION / NOTES",
                        value = subtitle,
                        onValueChange = { subtitle = it },
                        placeholder = "Behind the scenes validation...",
                    )
                    Spacer(Modifier.height(10.dp))
                    LuxuryInputField(
                        label = "VIDEO STREAM URL (MP4 / HLS)",
                        value = videoUrl,
                        onValueChange = { videoUrl = it },
                        placeholder = "https://.../video.mp4",
                        prefix = "video://",
                    )
                    Spacer(Modifier.height(14.dp))

                    Text(
                        text = "POSTER / COVER IMAGE",
                        style = ArtaTypography.labelSmall.copy(fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace),
                        color = colors.textSecondary,
                    )
                    Spacer(Modifier.height(6.dp))

                    if (mediaUrl.isNotBlank()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(130.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .border(1.dp, colors.border, RoundedCornerShape(12.dp))
                                .background(colors.surface),
                        ) {
                            AsyncImage(model = mediaUrl, contentDescription = "Poster Preview", contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(8.dp)
                                    .size(26.dp)
                                    .clip(CircleShape)
                                    .background(Color.Black.copy(alpha = 0.65f))
                                    .clickable { mediaUrl = "" },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("✕", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(42.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.surface)
                            .border(1.dp, colors.border, RoundedCornerShape(10.dp))
                            .clickable(enabled = !isUploadingMedia) { mediaPicker.launch("image/*") },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (isUploadingMedia) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = colors.accent)
                                Spacer(Modifier.width(8.dp))
                                Text("Uploading Cover...", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = colors.textPrimary)
                            }
                        } else {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(imageVector = ArtaIcons.photoImg, contentDescription = "Upload", tint = colors.accent, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(8.dp))
                                Text("Upload Poster Thumbnail", style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold), color = colors.textPrimary)
                            }
                        }
                    }
                }
            }

            Spacer(Modifier.height(14.dp))

            // ── Tap Action & Relation Designer ───────────────────────
            Text(
                text = "ACTION & RELATION",
                style = ArtaTypography.labelSmall.copy(
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace,
                ),
                color = colors.textSecondary,
            )
            Spacer(Modifier.height(6.dp))

            // Action Type Selector Chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                CmsActionType.values().forEach { type ->
                    val isSelected = actionType == type
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(if (isSelected) colors.accent else colors.surface)
                            .border(1.dp, if (isSelected) colors.accent else colors.border, RoundedCornerShape(8.dp))
                            .clickable {
                                actionType = type
                                if (type == CmsActionType.NAVIGATE_PAGE && actionTarget.isBlank()) {
                                    actionTarget = "home"
                                }
                            }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    ) {
                        Text(
                            text = type.label,
                            style = ArtaTypography.labelSmall.copy(fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal),
                            color = if (isSelected) colors.onAccent else colors.textPrimary,
                        )
                    }
                }
            }

            Spacer(Modifier.height(10.dp))

            when (actionType) {
                CmsActionType.NAVIGATE_PAGE -> {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Link to Page:",
                            style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                            color = colors.textSecondary,
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            val availablePages = CmsRepository.pages.map { it.slug } + listOf("search", "about")
                            availablePages.distinct().forEach { slug ->
                                val isSelected = actionTarget == slug
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(if (isSelected) colors.surfaceElevated else colors.surface)
                                        .border(1.dp, if (isSelected) colors.accent else colors.border, RoundedCornerShape(6.dp))
                                        .clickable { actionTarget = slug }
                                        .padding(horizontal = 8.dp, vertical = 5.dp),
                                ) {
                                    Text(
                                        text = "/$slug",
                                        style = ArtaTypography.labelSmall.copy(fontFamily = FontFamily.Monospace, fontSize = 11.sp),
                                        color = if (isSelected) colors.accent else colors.textPrimary,
                                    )
                                }
                            }
                        }
                        LuxuryInputField(
                            label = "CUSTOM PAGE SLUG",
                            value = actionTarget,
                            onValueChange = { actionTarget = it.trim().lowercase().replace(" ", "-") },
                            placeholder = "e.g. lookbook",
                            prefix = "/@",
                        )
                    }
                }
                CmsActionType.OPEN_PRODUCT -> {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = "Select Product to Open:",
                            style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                            color = colors.textSecondary,
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            val prods = StorefrontRepository.storeProducts.ifEmpty { MOCK_INSTAGRAM_PRODUCTS }
                            prods.forEach { prod ->
                                val isSelected = actionTarget == prod.id
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(if (isSelected) colors.surfaceElevated else colors.surface)
                                        .border(1.dp, if (isSelected) colors.accent else colors.border, RoundedCornerShape(6.dp))
                                        .clickable { actionTarget = prod.id }
                                        .padding(horizontal = 8.dp, vertical = 5.dp),
                                ) {
                                    Text(
                                        text = prod.title,
                                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                                        color = if (isSelected) colors.accent else colors.textPrimary,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                }
                CmsActionType.OPEN_CHAT -> {
                    Text(
                        text = "Direct Action: Tapping this block will immediately open a direct chat conversation with your store.",
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                        color = colors.accent,
                    )
                }
                CmsActionType.OPEN_URL -> {
                    LuxuryInputField(
                        label = "EXTERNAL DESTINATION URL",
                        value = actionTarget,
                        onValueChange = { actionTarget = it.trim() },
                        placeholder = "https://example.com/collection",
                        prefix = "https://",
                    )
                }
                CmsActionType.OPEN_CART -> {
                    Text(
                        text = "Instant Action: Opens the unified cart & checkout bottom sheet directly.",
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                        color = colors.textSecondary,
                    )
                }
                CmsActionType.OPEN_SEARCH -> {
                    Text(
                        text = "Instant Action: Navigates directly to the live catalog search tab.",
                        style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                        color = colors.textSecondary,
                    )
                }
                CmsActionType.FILTER_CATEGORY -> {
                    LuxuryInputField(
                        label = "CATEGORY FILTER NAME",
                        value = actionTarget,
                        onValueChange = { actionTarget = it.trim() },
                        placeholder = "e.g. Aero Elements, Battlestations",
                    )
                }
            }

            Spacer(Modifier.height(12.dp))

            LuxuryInputField(
                label = "BUTTON TEXT / CTA LABEL",
                value = ctaText,
                onValueChange = { ctaText = it },
                placeholder = "e.g. View Collection",
            )

            Spacer(Modifier.height(20.dp))

            // ── Live Mini Preview ───────────────────────────────────
            Text(
                text = "PREVIEW",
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
                    .height(110.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.border, RoundedCornerShape(12.dp)),
            ) {
                if (mediaUrl.isNotBlank()) {
                    AsyncImage(
                        model = mediaUrl,
                        contentDescription = null,
                        modifier = Modifier.fillMaxSize(),
                        contentScale = ContentScale.Crop,
                    )
                    Box(modifier = Modifier.fillMaxSize().background(Color.Black.copy(0.45f)))
                }
                Column(
                    modifier = Modifier.padding(12.dp).align(Alignment.BottomStart),
                ) {
                    Text(
                        text = title.ifBlank { block.type.label },
                        style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = if (mediaUrl.isNotBlank()) Color.White else colors.textPrimary,
                    )
                    if (subtitle.isNotBlank()) {
                        Text(
                            text = subtitle,
                            style = ArtaTypography.bodySmall.copy(fontSize = 11.sp),
                            color = if (mediaUrl.isNotBlank()) Color(0xFFC0C0C8) else colors.textSecondary,
                            maxLines = 1,
                        )
                    }
                }
            }

            Spacer(Modifier.height(24.dp))

            // ── Action Buttons (Clean, within card boundaries) ──────
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.accent)
                        .clickable {
                            onSave(
                                block.copy(
                                    title = title.trim(),
                                    subtitle = subtitle.trim(),
                                    mediaUrl = mediaUrl.trim(),
                                    mediaUrls = mediaUrls.filter { it.isNotBlank() },
                                    videoUrl = videoUrl.trim().ifBlank { null },
                                    targetSlug = actionTarget.trim(),
                                    actionTarget = actionTarget.trim(),
                                    actionType = actionType,
                                    ctaText = ctaText.trim().ifBlank { "Explore" },
                                    isVisible = block.isVisible,
                                )
                            )
                            onDismiss()
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Save Changes", color = colors.onAccent, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(colors.surface)
                        .border(1.dp, Color(0xFFE57373).copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                        .clickable {
                            onDelete(block.id)
                            onDismiss()
                        },
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Delete Block", color = Color(0xFFE57373), fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                }
            }
        }
    }
}
