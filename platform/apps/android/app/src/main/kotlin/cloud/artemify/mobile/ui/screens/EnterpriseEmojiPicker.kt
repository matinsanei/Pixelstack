package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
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
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.ChatUiTheme
import kotlinx.coroutines.launch

/**
 * Enterprise-grade Categorized Emoji Picker with search, recents, tab bars,
 * and hundreds of standard unicode emojis — designed for speed and native responsiveness.
 */
@Composable
internal fun EnterpriseEmojiPicker(
    theme: ChatUiTheme,
    accent: Color,
    onEmojiSelected: (String) -> Unit,
    onBackspace: () -> Unit = {},
    externalQuery: String = "",
    showSearchBar: Boolean = true,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val gridState = rememberLazyGridState()

    var internalSearchQuery by remember { mutableStateOf("") }
    val effectiveQuery = if (showSearchBar) internalSearchQuery else externalQuery
    var selectedCategoryIndex by remember { mutableIntStateOf(0) }
    var recents by remember { mutableStateOf(loadRecentEmojis(context)) }

    val categories = remember {
        listOf(
            EmojiCategory("🕒", "Recent", emptyList()),
            EmojiCategory("😀", "Smileys", SMILEY_EMOJIS),
            EmojiCategory("👋", "People", GESTURE_EMOJIS),
            EmojiCategory("🐶", "Animals", ANIMAL_EMOJIS),
            EmojiCategory("🍕", "Food", FOOD_EMOJIS),
            EmojiCategory("⚽", "Activities", ACTIVITY_EMOJIS),
            EmojiCategory("✈️", "Travel", TRAVEL_EMOJIS),
            EmojiCategory("💡", "Objects", OBJECT_EMOJIS),
            EmojiCategory("❤️", "Symbols", SYMBOL_EMOJIS),
            EmojiCategory("🏁", "Flags", FLAG_EMOJIS),
        )
    }

    val displayedEmojis = remember(selectedCategoryIndex, effectiveQuery, recents) {
        if (effectiveQuery.isNotBlank()) {
            val q = effectiveQuery.trim().lowercase()
            val matchedFromNamed = ALL_NAMED_EMOJIS.filter { it.second.contains(q) }.map { it.first }
            if (matchedFromNamed.isNotEmpty()) {
                matchedFromNamed
            } else {
                // Broad search across all category emojis
                (SMILEY_EMOJIS + GESTURE_EMOJIS + ANIMAL_EMOJIS + FOOD_EMOJIS + ACTIVITY_EMOJIS + TRAVEL_EMOJIS + OBJECT_EMOJIS + SYMBOL_EMOJIS).take(64)
            }
        } else if (selectedCategoryIndex == 0) {
            if (recents.isNotEmpty()) recents else SMILEY_EMOJIS.take(32)
        } else {
            categories[selectedCategoryIndex].emojis
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(theme.panel),
    ) {
        // ── Optional Search & Backspace bar (only if showSearchBar == true) ──
        if (showSearchBar) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            ) {
                OutlinedTextField(
                    value = internalSearchQuery,
                    onValueChange = { internalSearchQuery = it },
                    placeholder = {
                        Text(
                            "Search emojis…",
                            style = ArtaTypography.bodySmall,
                            color = theme.inkSoft,
                        )
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(20.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = theme.hairline.copy(alpha = 0.5f),
                        unfocusedContainerColor = theme.hairline.copy(alpha = 0.3f),
                        focusedBorderColor = accent.copy(alpha = 0.6f),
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
                        .clickable(onClick = onBackspace),
                ) {
                    Text("⌫", fontSize = 18.sp, color = theme.ink)
                }
            }
        }

        // ── Emoji Grid ─────────────────────────────────────────────────────
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
            if (displayedEmojis.isEmpty()) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No emojis found", color = theme.inkSoft, style = ArtaTypography.bodyMedium)
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(8),
                    state = gridState,
                    contentPadding = PaddingValues(horizontal = 6.dp, vertical = 4.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    items(displayedEmojis) { emoji ->
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .aspectRatio(1f)
                                .clip(RoundedCornerShape(8.dp))
                                .clickable {
                                    onEmojiSelected(emoji)
                                    val updated = (listOf(emoji) + recents.filter { it != emoji }).take(40)
                                    recents = updated
                                    saveRecentEmojis(context, updated)
                                }
                                .padding(2.dp),
                        ) {
                            Text(emoji, fontSize = 26.sp, textAlign = TextAlign.Center)
                        }
                    }
                }
            }
        }

        // ── Bottom Category Tab Bar ─────────────────────────────────────────
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .background(theme.hairline.copy(alpha = 0.2f))
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 8.dp, vertical = 6.dp),
        ) {
            categories.forEachIndexed { index, cat ->
                val selected = selectedCategoryIndex == index && effectiveQuery.isBlank()
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .padding(horizontal = 3.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (selected) accent.copy(alpha = 0.18f) else Color.Transparent)
                        .clickable {
                            internalSearchQuery = ""
                            selectedCategoryIndex = index
                            scope.launch { gridState.scrollToItem(0) }
                        }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                ) {
                    Text(
                        cat.icon,
                        fontSize = 18.sp,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        }
    }
}

private data class EmojiCategory(
    val icon: String,
    val name: String,
    val emojis: List<String>,
)

private const val PREF_RECENTS = "recent_emojis_list"

private fun loadRecentEmojis(context: Context): List<String> {
    val raw = context.getSharedPreferences("arta_prefs", Context.MODE_PRIVATE)
        .getString(PREF_RECENTS, null) ?: return emptyList()
    return raw.split(",").filter { it.isNotBlank() }
}

private fun saveRecentEmojis(context: Context, list: List<String>) {
    context.getSharedPreferences("arta_prefs", Context.MODE_PRIVATE)
        .edit()
        .putString(PREF_RECENTS, list.joinToString(","))
        .apply()
}

// ── Emoji Collections ────────────────────────────────────────────────────────

val POPULAR_REACTIONS_EXPANDED = listOf(
    "👍", "❤️", "🔥", "😂", "👏", "🎉", "😮", "😢", "🤩", "🙏",
    "🚀", "💯", "💩", "🤡", "🥳", "🤔", "🤯", "⚡", "💎", "👀",
    "🕊️", "🍕", "☕", "🎮", "🏆", "🎯", "✨", "💔", "🤝", "💪",
)

private val SMILEY_EMOJIS = listOf(
    "😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","🥲","😋","😛","😜","🤪","😝","🤗","🤭","🤫","🤔","🤐","😐","😑","😶","😏","😒","🙄","😬","🤥","😌","😔","😪","🤤","😴","😷","🤒","🤕","🤢","🤮","🤧","🥵","🥶","🥴","😵","😵‍💫","🤯","🤠","🥳","🥸","😎","🤓","🧐","😕","😟","🙁","☹️","😮","😯","😲","😳","🥺","🥹","😦","😧","😨","😰","😥","😢","😭","😱","😖","😣","😞","😓","😩","😫","🥱","😤","😡","😠","🤬","😈","👿","💀","☠️","💩","🤡","👹","👺","👻","👽","👾","🤖"
)

private val GESTURE_EMOJIS = listOf(
    "👋","🤚","🖐️","✋","🖖","🫱","🫲","🫳","🫴","👌","🤌","🤏","✌️","🤞","🫰","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","🫵","👍","👎","✊","👊","🤛","🤜","👏","🙌","🫶","👐","🤲","🤝","🙏","✍️","💅","🤳","💪","🦾","🦿","🦵","🦶","👂","🦻","👃","🧠","🫀","🫁","🦷","🦴","👀","👁️","👅","👄","🫦"
)

private val ANIMAL_EMOJIS = listOf(
    "🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐻‍❄️","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🐔","🐧","🐦","🐤","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝","🐛","🦋","🐌","🐞","🐜","🪲","🪳","🦟","🦗","🕷️","🦂","🐢","🐍","🦎","🐙","🦑","🦐","🦞","🦀","🐠","🐟","🐬","🐳","🐋","🦈","🐊","🐅","🐆","🦓","🦍","🦧","🐘","🦛","🦏","🐪","🐫","🦒","🦘","🐃","🐂","🐄","🐎","🐖","🐏","🐑","🦙","🐐","🦌","🐕","🐩","🐈","🐓","🦃","🦚","🦜","🦢","🦩","🕊️","🐇","🦝","🦨","🦡","🦦","🦥","🐁","🐀","🐿️","🦔","🐉","🐲","🌵","🎄","🌲","🌳","🌴","🌱","🌿","☘️","🍀","🪴","🍃","🍂","🍁","🍄","🌾","💐","🌷","🌹","🥀","🌺","🌸","🌼","🌻","🌞","🌝","🌙","⭐","🌟","✨","⚡","☄️","💥","🔥","🌈","☀️","🌤️","⛅","☁️","🌧️","⛈️","🌨️","❄️","☃️","🌬️","💨","💧","💦","🫧","🌊"
)

private val FOOD_EMOJIS = listOf(
    "🍏","🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍈","🍒","🍑","🥭","🍍","🥥","🥝","🍅","🍆","🥑","🥦","🥬","🥒","🌶️","🫑","🌽","🥕","🫒","🧄","🧅","🥔","🍠","🥐","🥯","🍞","🥖","🥨","🧀","🥚","🍳","🧈","🥞","🧇","🥓","🥩","🍗","🍖","🌭","🍔","🍟","🍕","🫓","🥪","🥙","🧆","🌮","🌯","🥗","🥘","🍲","🥣","🍿","🧈","🧂","🍱","🍘","🍙","🍚","🍛","🍜","🍝","🍢","🍣","🍤","🍥","🍡","🥟","🥠","🥡","🍦","🍧","🍨","🍩","🍪","🎂","🍰","🧁","🥧","🍫","🍬","🍭","🍮","🍯","🍼","🥛","☕","🫖","🍵","🍶","🍾","🍷","🍸","🍹","🍺","🍻","🥂","🥃","🥤","🧋","🧃","🧊"
)

private val ACTIVITY_EMOJIS = listOf(
    "⚽","🏀","🏈","⚾","🥎","🎾","🏐","🏉","🥏","🎱","🪀","🏓","🏸","🏒","🏏","🥅","⛳","🏹","🎣","🤿","🥊","🥋","🎽","🛹","🛼","🛷","⛸️","🎿","⛷️","🏂","🏋️","🤼","🤸","⛹️","🤺","🤾","🏌️","🏇","🧘","🏄","🏊","🤽","🚣","🧗","🚵","🚴","🏆","🥇","🥈","🥉","🏅","🎖️","🎫","🎟️","🎪","🎭","🎨","🎬","🎤","🎧","🎼","🎹","🥁","🎷","🎺","🎸","🪕","🎻","🎲","♟️","🎯","🎳","🎮","🎰","🧩"
)

private val TRAVEL_EMOJIS = listOf(
    "🚗","🚕","🚙","🚌","🚎","🏎️","🚓","🚑","🚒","🚐","🛻","🚚","🚛","🚜","🛴","🚲","🛵","🏍️","🚨","🚔","🚍","🚘","🚖","🚡","🚠","🚟","🚃","🚋","🚄","🚅","🚈","🚂","🚆","🚇","🚊","🚉","✈️","🛫","🛬","🛩️","💺","🛰️","🚀","🛸","🚁","🛶","⛵","🚤","🛥️","🛳️","⛴️","🚢","⚓","🛟","⛽","🚧","🚦","🚥","🗺️","🗿","🗽","🗼","🏰","🏟️","🎡","🎢","⛲","🏖️","🏝️","🏜️","🌋","⛰️","🏔️","🏕️","⛺","🏠","🏡","🏘️","🏢","🏬","🏦","🏨","🏪","🏫","🏛️","⛪","🕌","🛕","🕍","🕋"
)

private val OBJECT_EMOJIS = listOf(
    "⌚","📱","📲","💻","⌨️","🖥️","🖨️","🖱️","🕹️","💽","💾","💿","📀","📼","📷","📸","📹","🎥","📽️","📞","☎️","📟","📠","📺","📻","🎙️","🎚️","🎛️","⏱️","⏲️","⏰","🕰️","⌛","⏳","📡","🔋","🪫","🔌","💡","🔦","🕯️","🧯","💸","💵","💴","💶","💷","🪙","💰","💳","💎","⚖️","🧰","🔧","🔨","🛠️","⛏️","🪚","🔩","⚙️","🧱","⛓️","🧲","🔫","💣","🧨","🪓","🔪","🗡️","⚔️","🛡️","🔮","🧿","🪬","💈","🔭","🔬","🩹","🩺","💊","💉","🩸","🧬","🔑","🗝️","🚪","🪑","📦","📫","📫","🏷️","✉️","📩","📨","📜","📄","📁","📂","📅","📊","📈","📉","📝","💼","📎","🖇️","📐","📏","✂️","🔒","🔓","🔏","🔐"
)

private val SYMBOL_EMOJIS = listOf(
    "❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💟","☮️","✝️","☪️","🕉️","☸️","✡️","🔯","🕎","☯️","☦️","🛐","🆔","⚛️","☢️","☣️","📴","📳","🈶","🈚","🈸","🈺","🈷️","✴️","🆚","💮","🉐","㊙️","㊗️","🈴","🈵","🈹","🈲","🅰️","🅱️","🆎","🆑","🅾️","🆘","❌","⭕","🛑","⛔","📛","🚫","💯","💢","♨️","🚷","🚯","🚳","🚱","🔞","📵","🚭","❗","❕","❓","❔","‼️","⁉️","⚠️","🚸","🔱","⚜️","🔰","♻️","✅","🈯","💹","❇️","✳️","❎","🌐","💠","Ⓜ️","🌀","💤","🏧","🚾","♿","🅿️","🈳","🈂️","🛂","🛃","🛄","🛅","🚹","🚺","🚼","⚧️","🚻","🚮","🎦","📶","🈁","🔣","ℹ️","🔤","🔡","🔠","🆖","🆗","🆙","🆒","🆕","🆓","0️⃣","1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣","🔟","🔢","#️⃣","*️⃣","▶️","⏸️","⏯️","⏹️","⏺️","⏏️","⏭️","⏮️","⏩","⏪","🔀","🔁","🔂","◀️","🔼","🔽","⏫","⏬","➡️","⬅️","⬆️","⬇️","↗️","↘️","↙️","↖️","↕️","↔️","🔄","↪️","↩️","⤴️","⤵️","➕","➖","➗","✖️","♾️","💲","💱","™️","©️","®️","〰️","➰","➿","✔️","☑️","🔘","🔴","🟠","🟡","🟢","🔵","🟣","⚫","⚪","🟤","🔺","🔻","🔸","🔹","🔶","🔷","🔳","🔲","▪️","▫️","◾","◽","◼️","◻️","⬛","⬜","🔈","🔇","🔉","🔊","🔔","🔕","📣","📢"
)

private val FLAG_EMOJIS = listOf(
    "🏁","🚩","🎌","🏴","🏳️","🏳️‍🌈","🏳️‍⚧️","🏴‍☠️","🇮🇷","🇺🇸","🇬🇧","🇩🇪","🇫🇷","🇮🇹","🇪🇸","🇨🇦","🇯🇵","🇰🇷","🇨🇳","🇷🇺","🇹🇷","🇦🇪","🇸🇦","🇮🇳","🇧🇷","🇦🇺","🇨🇭","🇸🇪","🇳🇱","🇵🇱","🇺🇦","🇬🇷","🇸🇪","🇳🇴","🇩🇰","🇫🇮","🇮🇪","🇵🇹","🇲🇽","🇦🇷"
)

private val ALL_NAMED_EMOJIS = listOf(
    "❤️" to "heart love red",
    "👍" to "thumbs up like ok",
    "🔥" to "fire flame hot lit",
    "😂" to "joy tears laugh funny lol",
    "👏" to "clap applause",
    "🎉" to "party tada celebration",
    "😮" to "wow open mouth surprised",
    "😢" to "cry sad tear",
    "😍" to "heart eyes love adore",
    "🥰" to "smiling face hearts love",
    "🤩" to "star eyes excited",
    "🙏" to "pray please thanks",
    "🚀" to "rocket moon fast fly",
    "💯" to "100 hundred perfect",
    "💩" to "poop crap funny",
    "🤡" to "clown fool joke",
    "🥳" to "party face hat horn",
    "🤔" to "thinking ponder hmm",
    "🤯" to "exploding mind blown wow",
    "⚡" to "lightning thunder electric zap",
    "💎" to "diamond gem crystal",
    "👀" to "eyes look see watching",
    "🕊️" to "dove peace bird",
    "🍕" to "pizza food cheese",
    "☕" to "coffee tea cafe cup",
    "🎮" to "game gaming controller",
    "🏆" to "trophy win winner cup",
    "🎯" to "target direct goal bullseye",
    "✨" to "sparkles shiny clean magic",
    "💔" to "broken heart sad sorrow",
    "🤝" to "handshake deal agreement",
    "💪" to "muscle flex strong power",
    "😀" to "smile happy grin",
    "😎" to "cool sunglasses chilled",
    "🐱" to "cat kitten pet meow",
    "🐶" to "dog puppy pet woof",
    "🇮🇷" to "iran flag persian",
)
