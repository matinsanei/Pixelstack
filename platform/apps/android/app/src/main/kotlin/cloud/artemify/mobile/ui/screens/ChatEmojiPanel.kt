package cloud.artemify.mobile.ui

import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.ChatUiTheme
import cloud.artemify.mobile.ui.StickerFavoritesManager

enum class SymbolTab {
    EMOJI,
    STICKERS,
    GIFS,
}

enum class StickerFilter {
    ALL,
    FAVORITES,
    RECENT,
}

@Composable
internal fun ChatEmojiPanel(
    emojiOpen: Boolean,
    onEmojiOpenChange: (Boolean) -> Unit,
    stickerOpen: Boolean,
    onStickerOpenChange: (Boolean) -> Unit,
    keyboardHeight: Dp,
    theme: ChatUiTheme,
    arta: ArtaColors,
    onSelectEmoji: (String) -> Unit,
    onBackspaceEmoji: () -> Unit,
    stickerFiles: Map<String, String>,
    onSelectSticker: (String) -> Unit,
    onSelectGif: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    if (!emojiOpen && !stickerOpen) return

    val context = LocalContext.current
    LaunchedEffect(Unit) {
        StickerFavoritesManager.init(context)
    }

    var activeTab by remember(emojiOpen, stickerOpen) {
        mutableStateOf(if (stickerOpen) SymbolTab.STICKERS else SymbolTab.EMOJI)
    }
    var searchQuery by remember { mutableStateOf("") }
    var stickerFilter by remember { mutableStateOf(StickerFilter.ALL) }
    var gifCategory by remember { mutableStateOf("All") }

    val savedStickers = StickerFavoritesManager.savedStickersState.value
    val recentStickers = StickerFavoritesManager.recentStickersState.value

    Column(
        modifier = modifier
            .fillMaxWidth()
            .height(keyboardHeight)
            .background(theme.panel),
    ) {
        // ── Single Unified Search & Backspace Bar (No duplicate search!) ────
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 6.dp),
        ) {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = {
                    val hint = when (activeTab) {
                        SymbolTab.EMOJI -> "Search emojis…"
                        SymbolTab.STICKERS -> "Search stickers…"
                        SymbolTab.GIFS -> "Search GIFs…"
                    }
                    Text(hint, style = ArtaTypography.bodySmall, color = theme.inkSoft)
                },
                singleLine = true,
                shape = RoundedCornerShape(20.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = theme.hairline.copy(alpha = 0.5f),
                    unfocusedContainerColor = theme.hairline.copy(alpha = 0.3f),
                    focusedBorderColor = arta.accent.copy(alpha = 0.6f),
                    unfocusedBorderColor = Color.Transparent,
                    focusedTextColor = theme.ink,
                    unfocusedTextColor = theme.ink,
                ),
                leadingIcon = {
                    Icon(
                        imageVector = ArtaIcons.search,
                        contentDescription = null,
                        tint = theme.inkSoft,
                        modifier = Modifier.size(16.dp),
                    )
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Clear",
                            tint = theme.inkSoft,
                            modifier = Modifier
                                .size(16.dp)
                                .clickable { searchQuery = "" },
                        )
                    }
                },
                modifier = Modifier
                    .weight(1f)
                    .height(42.dp),
            )

            Spacer(Modifier.width(8.dp))

            // Delete / Backspace key
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(theme.hairline.copy(alpha = 0.4f))
                    .clickable(onClick = onBackspaceEmoji),
            ) {
                Text("⌫", fontSize = 18.sp, color = theme.ink)
            }
        }

        // ── Main Content Area ───────────────────────────────────────────────
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
            when (activeTab) {
                SymbolTab.EMOJI -> {
                    // Full categorized Unicode Emoji catalog with Recents & search
                    EnterpriseEmojiPicker(
                        theme = theme,
                        accent = arta.accent,
                        onEmojiSelected = onSelectEmoji,
                        onBackspace = onBackspaceEmoji,
                        externalQuery = searchQuery,
                        showSearchBar = false,
                    )
                }

                SymbolTab.STICKERS -> {
                    // Stickers with Saved (⭐), Recent (🕒), and All Packs (🔥)
                    Column(Modifier.fillMaxSize()) {
                        // Sub-filter chips row
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 10.dp, vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            StickerChip(
                                label = "⭐ Saved (${savedStickers.size})",
                                selected = stickerFilter == StickerFilter.FAVORITES,
                                accent = arta.accent,
                                theme = theme,
                                onClick = { stickerFilter = StickerFilter.FAVORITES },
                            )
                            StickerChip(
                                label = "🕒 Recent",
                                selected = stickerFilter == StickerFilter.RECENT,
                                accent = arta.accent,
                                theme = theme,
                                onClick = { stickerFilter = StickerFilter.RECENT },
                            )
                            StickerChip(
                                label = "🔥 All Packs",
                                selected = stickerFilter == StickerFilter.ALL,
                                accent = arta.accent,
                                theme = theme,
                                onClick = { stickerFilter = StickerFilter.ALL },
                            )
                        }

                        // Filtered sticker list
                        val displayedEntries = remember(stickerFilter, stickerFiles, savedStickers, recentStickers, searchQuery) {
                            val baseList = when (stickerFilter) {
                                StickerFilter.FAVORITES -> {
                                    savedStickers.mapNotNull { slug ->
                                        val file = stickerFiles[slug] ?: "https://media.artemify.cloud/gifts/v2/models/$slug.json"
                                        slug to file
                                    }
                                }
                                StickerFilter.RECENT -> {
                                    recentStickers.mapNotNull { slug ->
                                        val file = stickerFiles[slug] ?: "https://media.artemify.cloud/gifts/v2/models/$slug.json"
                                        slug to file
                                    }
                                }
                                StickerFilter.ALL -> {
                                    stickerFiles.entries.map { it.key to it.value }.sortedBy { it.first }
                                }
                            }
                            if (searchQuery.isNotBlank()) {
                                val q = searchQuery.trim().lowercase()
                                baseList.filter { it.first.lowercase().contains(q) }
                            } else {
                                baseList
                            }
                        }

                        if (displayedEntries.isEmpty()) {
                            Box(
                                modifier = Modifier.fillMaxSize().padding(24.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                val emptyMsg = when (stickerFilter) {
                                    StickerFilter.FAVORITES -> "No saved stickers yet.\nLong-press any sticker to save it to favorites! ⭐"
                                    StickerFilter.RECENT -> "No recent stickers sent yet."
                                    StickerFilter.ALL -> "No stickers matching \"$searchQuery\""
                                }
                                Text(
                                    emptyMsg,
                                    color = theme.inkSoft,
                                    style = ArtaTypography.bodySmall,
                                    textAlign = TextAlign.Center,
                                )
                            }
                        } else {
                            LazyVerticalGrid(
                                columns = GridCells.Fixed(4),
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.fillMaxSize(),
                            ) {
                                items(
                                    items = displayedEntries,
                                    key = { it.first },
                                ) { (slug, file) ->
                                    val isFavorited = savedStickers.contains(slug)

                                    Box(
                                        contentAlignment = Alignment.Center,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .aspectRatio(1f)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(
                                                if (theme.dark) theme.hairline.copy(alpha = 0.25f)
                                                else Color.Black.copy(alpha = 0.04f),
                                            )
                                            .combinedClickable(
                                                onClick = {
                                                    StickerFavoritesManager.pushRecent(context, slug)
                                                    onSelectSticker(slug)
                                                },
                                                onLongClick = {
                                                    val saved = StickerFavoritesManager.toggleSave(context, slug)
                                                    Toast.makeText(
                                                        context,
                                                        if (saved) "⭐ Sticker saved to Favorites!" else "Removed from Favorites",
                                                        Toast.LENGTH_SHORT,
                                                    ).show()
                                                },
                                            ),
                                    ) {
                                        GiftSticker(
                                            url = if (file.startsWith("http")) file else giftSrc(file),
                                            raw = slug.substringAfterLast("__"),
                                            theme = theme,
                                            size = 68.dp,
                                            replayOnTap = false,
                                            animate = false,
                                        )

                                        // Star badge if favorited
                                        if (isFavorited) {
                                            Box(
                                                modifier = Modifier
                                                    .align(Alignment.TopEnd)
                                                    .padding(4.dp)
                                                    .size(16.dp)
                                                    .clip(CircleShape)
                                                    .background(Color(0xFFEAB308)),
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                Text("★", fontSize = 10.sp, color = Color.Black)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                SymbolTab.GIFS -> {
                    // Dedicated GIFs Panel (Reaction GIFs & Search)
                    Column(Modifier.fillMaxSize()) {
                        // Category Chips Row
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState())
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            val categories = listOf("All", "Laugh 😂", "Love 😍", "Cry 😭", "Party 🥳", "Dance 💃", "Wow 😲", "Cats 🐱")
                            categories.forEach { cat ->
                                val cleanCat = cat.substringBefore(" ").trim()
                                val selected = (cat == "All" && gifCategory == "All") || (cleanCat == gifCategory)
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(if (selected) arta.accent.copy(alpha = 0.18f) else theme.hairline.copy(alpha = 0.3f))
                                        .border(
                                            1.dp,
                                            if (selected) arta.accent.copy(alpha = 0.5f) else Color.Transparent,
                                            RoundedCornerShape(12.dp),
                                        )
                                        .clickable {
                                            gifCategory = if (cat == "All") "All" else cleanCat
                                        }
                                        .padding(horizontal = 10.dp, vertical = 5.dp),
                                ) {
                                    Text(
                                        cat,
                                        style = ArtaTypography.labelSmall,
                                        color = if (selected) arta.accentText else theme.ink,
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                                    )
                                }
                            }
                        }

                        // GIF items
                        val filteredGifs = remember(gifCategory, searchQuery) {
                            CURATED_GIFS.filter { item ->
                                val matchesCategory = gifCategory == "All" || item.category.equals(gifCategory, ignoreCase = true)
                                val matchesSearch = searchQuery.isBlank() || item.title.lowercase().contains(searchQuery.trim().lowercase())
                                matchesCategory && matchesSearch
                            }
                        }

                        LazyVerticalGrid(
                            columns = GridCells.Fixed(3),
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(filteredGifs, key = { it.url }) { gif ->
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .aspectRatio(1.15f)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(theme.hairline.copy(alpha = 0.3f))
                                        .clickable {
                                            onSelectGif(gif.url)
                                        },
                                ) {
                                    AsyncImage(
                                        model = gif.url,
                                        contentDescription = gif.title,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize(),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // ── Bottom Telegram-style Tab Bar: [😀 Emoji] [🏷️ Stickers] [GIF GIFs] ──
        Box(
            Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(theme.hairline),
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
        ) {
            // Tab 1: Emoji
            TabButton(
                title = "Emoji",
                selected = activeTab == SymbolTab.EMOJI,
                theme = theme,
                icon = {
                    Text("😀", fontSize = 18.sp)
                },
                onClick = {
                    activeTab = SymbolTab.EMOJI
                    onEmojiOpenChange(true)
                    onStickerOpenChange(false)
                },
                modifier = Modifier.weight(1f),
            )

            Spacer(Modifier.width(6.dp))

            // Tab 2: Stickers (Lucide sticker SVG icon)
            TabButton(
                title = "Stickers",
                selected = activeTab == SymbolTab.STICKERS,
                theme = theme,
                icon = {
                    Icon(
                        imageVector = ArtaIcons.sticker,
                        contentDescription = "Stickers",
                        modifier = Modifier.size(18.dp),
                        tint = if (activeTab == SymbolTab.STICKERS) theme.ink else theme.inkSoft,
                    )
                },
                onClick = {
                    activeTab = SymbolTab.STICKERS
                    onStickerOpenChange(true)
                    onEmojiOpenChange(false)
                },
                modifier = Modifier.weight(1f),
            )

            Spacer(Modifier.width(6.dp))

            // Tab 3: GIFs
            TabButton(
                title = "GIFs",
                selected = activeTab == SymbolTab.GIFS,
                theme = theme,
                icon = {
                    Text(
                        "GIF",
                        style = ArtaTypography.labelSmall,
                        fontWeight = FontWeight.ExtraBold,
                        color = if (activeTab == SymbolTab.GIFS) theme.ink else theme.inkSoft,
                        fontSize = 12.sp,
                    )
                },
                onClick = {
                    activeTab = SymbolTab.GIFS
                    onStickerOpenChange(true)
                    onEmojiOpenChange(false)
                },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun StickerChip(
    label: String,
    selected: Boolean,
    accent: Color,
    theme: ChatUiTheme,
    onClick: () -> Unit,
) {
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) accent.copy(alpha = 0.18f) else theme.hairline.copy(alpha = 0.3f))
            .border(
                1.dp,
                if (selected) accent.copy(alpha = 0.5f) else Color.Transparent,
                RoundedCornerShape(12.dp),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp),
    ) {
        Text(
            label,
            style = ArtaTypography.labelSmall,
            color = if (selected) accent else theme.ink,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
        )
    }
}

@Composable
private fun TabButton(
    title: String,
    selected: Boolean,
    theme: ChatUiTheme,
    icon: @Composable () -> Unit,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(
                if (selected) {
                    if (theme.dark) theme.hairline.copy(alpha = 0.5f)
                    else Color.Black.copy(alpha = 0.08f)
                } else Color.Transparent,
            )
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
    ) {
        icon()
        Spacer(Modifier.width(6.dp))
        Text(
            title,
            style = ArtaTypography.labelMedium,
            color = if (selected) theme.ink else theme.inkSoft,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
        )
    }
}

private data class GifModel(val title: String, val category: String, val url: String)

private val CURATED_GIFS = listOf(
    GifModel("Laughing Tears", "Laugh", "https://artemify.cloud/emoji/animated/44214-laugh.gif"),
    GifModel("Sobbing Cry", "Cry", "https://artemify.cloud/emoji/animated/85136-sob.gif"),
    GifModel("Heart Eyes", "Love", "https://artemify.cloud/emoji/animated/29364-hearteyes.gif"),
    GifModel("In Love", "Love", "https://artemify.cloud/emoji/animated/61731-inlove.gif"),
    GifModel("Wink Smile", "Laugh", "https://artemify.cloud/emoji/animated/25729-wink.gif"),
    GifModel("Kiss Blow", "Love", "https://artemify.cloud/emoji/animated/98717-kiss.gif"),
    GifModel("Scream Shock", "Wow", "https://artemify.cloud/emoji/animated/98791-scream.gif"),
    GifModel("Nerd Glasses", "Funny", "https://artemify.cloud/emoji/animated/28021-nerd.gif"),
    GifModel("Thinking", "Funny", "https://artemify.cloud/emoji/animated/46858-think.gif"),
    GifModel("Smirk", "Funny", "https://artemify.cloud/emoji/animated/11438-smirk.gif"),
    GifModel("Yum Delicious", "Party", "https://artemify.cloud/emoji/animated/1352-yum.gif"),
    GifModel("Party Hat", "Party", "https://artemify.cloud/emoji/animated/13961-party.gif"),
    GifModel("Sleeping", "Sad", "https://artemify.cloud/emoji/animated/83447-sleep.gif"),
    GifModel("Money Face", "Trending", "https://artemify.cloud/emoji/animated/95835-money.gif"),
    GifModel("Starstruck", "Trending", "https://artemify.cloud/emoji/animated/96566-starstruck.gif"),
    GifModel("Mind Blown", "Wow", "https://artemify.cloud/emoji/animated/69855-mindblown.gif"),
    GifModel("Anxious Sweat", "Cry", "https://artemify.cloud/emoji/animated/49113-anxious.gif"),
    GifModel("Nervous Grimace", "Funny", "https://artemify.cloud/emoji/animated/67648-nervous.gif"),
    GifModel("Sad Frown", "Cry", "https://artemify.cloud/emoji/animated/68034-sad.gif"),
    GifModel("Freaky Crazy", "Funny", "https://artemify.cloud/emoji/animated/6153-freaky-2.gif"),
    GifModel("Skull Dead", "Trending", "https://artemify.cloud/emoji/animated/60341-skull.gif"),
    GifModel("Shy Blush", "Love", "https://artemify.cloud/emoji/animated/7091-shy.gif"),
    GifModel("Applause Clap", "Trending", "https://media.giphy.com/media/nbvFVPiEiJh6Q/giphy.gif"),
    GifModel("Leonardo Cheers", "Trending", "https://media.giphy.com/media/GCLlQnV7dXZ2E/giphy.gif"),
    GifModel("Popcorn Eating", "Funny", "https://media.giphy.com/media/t3dLl0TGHCxTG/giphy.gif"),
    GifModel("Cat Vibing", "Cats", "https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/giphy.gif"),
    GifModel("Dancing Happy", "Dance", "https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif"),
    GifModel("Mind Explode", "Wow", "https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif"),
    GifModel("Cute Cat Wave", "Cats", "https://media.giphy.com/media/BzyTuYCmvSORqs1ABM/giphy.gif"),
    GifModel("Dance Party", "Dance", "https://media.giphy.com/media/l3vRlT2k2L35Cnn5C/giphy.gif"),
)
