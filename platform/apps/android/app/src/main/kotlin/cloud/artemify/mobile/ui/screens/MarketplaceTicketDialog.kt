package cloud.artemify.mobile.ui

import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import cloud.artemify.mobile.data.MarketplaceTicketData
import cloud.artemify.mobile.data.MarketplaceTicketManager
import cloud.artemify.mobile.data.TicketComment
import cloud.artemify.mobile.ui.ArtaColors
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.loadSelfUsername
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private data class TicketBadge(
    val label: String,
    val color: Color,
)

private fun resolveStatusBadge(rawStatus: String): TicketBadge {
    return when (rawStatus.lowercase().trim()) {
        "open" -> TicketBadge("STATUS: OPEN", Color(0xFF3B82F6))
        "in_progress", "pending" -> TicketBadge("STATUS: IN PROGRESS", Color(0xFFF59E0B))
        "resolved", "approved" -> TicketBadge("STATUS: RESOLVED", Color(0xFF10B981))
        "closed" -> TicketBadge("STATUS: CLOSED", Color(0xFF94A3B8))
        "rejected" -> TicketBadge("STATUS: REJECTED", Color(0xFFEF4444))
        else -> TicketBadge("STATUS: ${rawStatus.uppercase().trim()}", Color(0xFFF59E0B))
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun MarketplaceTicketDialog(
    onDismiss: () -> Unit,
    onOpenSupportChat: () -> Unit = {},
    arta: ArtaColors,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val username = remember { loadSelfUsername(context).orEmpty().ifBlank { "me" } }

    var existingApp by remember { mutableStateOf(MarketplaceTicketManager.getApplication(context, username)) }
    var comments by remember { mutableStateOf<List<TicketComment>>(emptyList()) }
    var showChatView by remember { mutableStateOf(false) }

    var shopName by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("Fashion & Apparel") }
    var phone by remember { mutableStateOf("") }
    var goal by remember { mutableStateOf("") }
    var bio by remember { mutableStateOf("") }
    var isSubmitting by remember { mutableStateOf(false) }

    var newCommentText by remember { mutableStateOf("") }
    var isSendingComment by remember { mutableStateOf(false) }

    val categories = remember {
        listOf(
            "Fashion & Apparel",
            "Digital & Gadgets",
            "Art & Design",
            "Handmade & Crafts",
            "Gaming & Tech",
            "Other Products",
        )
    }

    // 1. Initial sync of existing ticket from backend
    LaunchedEffect(username) {
        val serverApp = MarketplaceTicketManager.fetchExistingApplication(context, username)
        if (serverApp != null) {
            existingApp = serverApp
        }
    }

    // 2. Real-time poll of ticket comments every 3.5 seconds
    val activeTicketId = existingApp?.id
    LaunchedEffect(activeTicketId) {
        val tId = activeTicketId ?: return@LaunchedEffect
        while (true) {
            val list = MarketplaceTicketManager.fetchTicketComments(tId)
            comments = list
            delay(3500)
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = if (arta.isDark) Color(0xFF17161D) else Color(0xFFFFFFFF),
            border = androidx.compose.foundation.BorderStroke(
                1.dp,
                if (arta.isDark) Color(0xFF282733) else Color(0xFFE4E4E7),
            ),
            modifier = Modifier
                .fillMaxWidth(0.94f)
                .padding(vertical = 20.dp),
            shadowElevation = 16.dp,
        ) {
            val app = existingApp
            if (app != null && (app.id != null || app.status.lowercase() !in listOf("closed", "rejected"))) {
                if (showChatView) {
                    // ══════════════════════════════════════════════════════════════
                    // TICKET LIVE SUPPORT CONVERSATION CHAT
                    // ══════════════════════════════════════════════════════════════
                    TicketChatView(
                        app = app,
                        comments = comments,
                        newCommentText = newCommentText,
                        onNewCommentChange = { newCommentText = it },
                        isSending = isSendingComment,
                        onSend = {
                            val text = newCommentText.trim()
                            val tId = app.id ?: return@TicketChatView
                            if (text.isBlank() || isSendingComment) return@TicketChatView
                            isSendingComment = true
                            scope.launch {
                                val res = MarketplaceTicketManager.sendTicketComment(tId, text)
                                isSendingComment = false
                                if (res.isSuccess) {
                                    newCommentText = ""
                                    res.getOrNull()?.let { comments = comments + it }
                                } else {
                                    Toast.makeText(context, "Failed to send comment", Toast.LENGTH_SHORT).show()
                                }
                            }
                        },
                        onBack = { showChatView = false },
                        onDismiss = onDismiss,
                        arta = arta,
                    )
                } else {
                    // ══════════════════════════════════════════════════════════════
                    // ALREADY SUBMITTED SUMMARY SCREEN
                    // ══════════════════════════════════════════════════════════════
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                            .padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        // Header Icon
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(52.dp)
                                .clip(CircleShape)
                                .background(arta.accent.copy(alpha = 0.14f))
                                .border(1.2.dp, arta.accent.copy(alpha = 0.45f), CircleShape),
                        ) {
                            Icon(
                                imageVector = ArtaIcons.cartPlus,
                                contentDescription = "Marketplace Seller Application",
                                tint = arta.accent,
                                modifier = Modifier.size(26.dp),
                            )
                        }

                        Spacer(Modifier.height(10.dp))

                        Text(
                            text = "Seller Application",
                            style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = arta.textPrimary,
                            fontSize = 18.sp,
                            textAlign = TextAlign.Center,
                        )

                        Spacer(Modifier.height(4.dp))

                        Text(
                            text = "Your seller application has been recorded",
                            style = ArtaTypography.bodySmall,
                            color = arta.textHandle,
                            fontSize = 12.5.sp,
                            textAlign = TextAlign.Center,
                        )

                        Spacer(Modifier.height(14.dp))

                        val badge = resolveStatusBadge(app.status)

                        // Status Badge
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(badge.color.copy(alpha = 0.15f))
                                .border(1.dp, badge.color.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
                                .padding(horizontal = 14.dp, vertical = 6.dp),
                        ) {
                            Text(
                                text = badge.label,
                                style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = badge.color,
                                fontSize = 11.5.sp,
                            )
                        }

                        Spacer(Modifier.height(14.dp))

                        // Summary Card
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (arta.isDark) Color(0xFF1E1D26) else Color(0xFFF4F4F5))
                                .border(
                                    1.dp,
                                    if (arta.isDark) Color(0xFF2C2B38) else Color(0xFFE4E4E7),
                                    RoundedCornerShape(14.dp),
                                )
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            ApplicationDetailRow("Store Name:", app.shopName, arta)
                            ApplicationDetailRow("Category:", app.category, arta)
                            ApplicationDetailRow("Phone:", app.phone, arta)
                            ApplicationDetailRow("Sales Goal:", app.goal, arta)
                            if (app.bio.isNotBlank()) {
                                ApplicationDetailRow("Portfolio / Notes:", app.bio, arta)
                            }
                            if (!app.id.isNullOrBlank()) {
                                ApplicationDetailRow("Ticket ID:", "#${app.id.take(8)}", arta)
                            }
                        }

                        // Support response preview banner (if comments exist)
                        if (comments.isNotEmpty()) {
                            Spacer(Modifier.height(12.dp))
                            val lastComment = comments.last()
                            val isLastStaff = !app.userId.isNullOrBlank() && !lastComment.authorId.isNullOrBlank() &&
                                !lastComment.authorId.equals(app.userId, ignoreCase = true)
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFF0F172A))
                                    .border(1.dp, arta.accent.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                                    .padding(12.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = if (isLastStaff) "Latest Support Reply" else "Latest Message",
                                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                        color = if (isLastStaff) Color(0xFF60A5FA) else arta.accent,
                                        fontSize = 11.5.sp,
                                    )
                                    Text(
                                        text = "${comments.size} message(s)",
                                        style = ArtaTypography.labelSmall,
                                        color = Color(0xFF94A3B8),
                                        fontSize = 10.5.sp,
                                    )
                                }
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = lastComment.content,
                                    style = ArtaTypography.bodyMedium,
                                    color = Color.White,
                                    fontSize = 13.sp,
                                )
                            }
                        }

                        Spacer(Modifier.height(18.dp))

                        // Action 1: Open Ticket Support Chat
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(46.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(arta.accent)
                                .clickable { showChatView = true },
                        ) {
                            Text(
                                text = if (comments.isNotEmpty()) "Contact Support (${comments.size} Messages)" else "Contact Support",
                                style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = Color.White,
                                fontSize = 13.5.sp,
                            )
                        }

                        Spacer(Modifier.height(8.dp))

                        // Action 2: Reset / Edit Application
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(40.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (arta.isDark) Color(0xFF22212C) else Color(0xFFEBEBEF))
                                .clickable {
                                    MarketplaceTicketManager.cancelApplication(context, username)
                                    existingApp = null
                                    Toast.makeText(context, "Application reset. You can submit again.", Toast.LENGTH_SHORT).show()
                                },
                        ) {
                            Text(
                                text = "Edit Application",
                                style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = arta.textPrimary,
                                fontSize = 12.5.sp,
                            )
                        }

                        Spacer(Modifier.height(6.dp))

                        // Action 3: Close
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(38.dp)
                                .clickable { onDismiss() },
                        ) {
                            Text("Close", style = ArtaTypography.labelSmall, color = arta.textHandle)
                        }
                    }
                }
            } else {
                // ══════════════════════════════════════════════════════════════
                // NEW APPLICATION FORM (100% ENGLISH, ZERO EMOJIS)
                // ══════════════════════════════════════════════════════════════
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(52.dp)
                            .clip(CircleShape)
                            .background(arta.accent.copy(alpha = 0.14f))
                            .border(1.2.dp, arta.accent.copy(alpha = 0.45f), CircleShape),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.cartPlus,
                            contentDescription = "Marketplace Seller Application",
                            tint = arta.accent,
                            modifier = Modifier.size(26.dp),
                        )
                    }

                    Spacer(Modifier.height(10.dp))

                    Text(
                        text = "Seller Application",
                        style = ArtaTypography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = arta.textPrimary,
                        fontSize = 18.sp,
                        textAlign = TextAlign.Center,
                    )

                    Spacer(Modifier.height(4.dp))

                    Text(
                        text = "Complete the form below to register as an Artemify seller",
                        style = ArtaTypography.bodySmall,
                        color = arta.textHandle,
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center,
                    )

                    Spacer(Modifier.height(18.dp))

                    // 1. Shop Name Field
                    TicketInputField(
                        label = "Store / Brand Name (Required)",
                        value = shopName,
                        onValueChange = { shopName = it },
                        placeholder = "e.g. Artemis Boutique",
                        arta = arta,
                    )

                    Spacer(Modifier.height(12.dp))

                    // 2. Category Selection Chips
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Text(
                            text = "Product Category:",
                            style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = arta.textPrimary,
                            fontSize = 12.5.sp,
                        )
                        Spacer(Modifier.height(6.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            categories.forEach { cat ->
                                val selected = selectedCategory == cat
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(
                                            if (selected) arta.accent.copy(alpha = 0.18f)
                                            else (if (arta.isDark) Color(0xFF22212C) else Color(0xFFF1F1F4)),
                                        )
                                        .border(
                                            1.dp,
                                            if (selected) arta.accent else Color.Transparent,
                                            RoundedCornerShape(8.dp),
                                        )
                                        .clickable { selectedCategory = cat }
                                        .padding(horizontal = 10.dp, vertical = 6.dp),
                                ) {
                                    Text(
                                        text = cat,
                                        style = ArtaTypography.labelSmall.copy(
                                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                                        ),
                                        color = if (selected) arta.accent else arta.textPrimary,
                                        fontSize = 11.5.sp,
                                    )
                                }
                            }
                        }
                    }

                    Spacer(Modifier.height(12.dp))

                    // 3. Phone Number Field (REQUIRED)
                    TicketInputField(
                        label = "Contact Phone Number (Required)",
                        value = phone,
                        onValueChange = { phone = it },
                        placeholder = "+1 234 567 8900",
                        keyboardType = KeyboardType.Phone,
                        arta = arta,
                    )

                    Spacer(Modifier.height(12.dp))

                    // 4. Sales Goal Field
                    TicketInputField(
                        label = "Sales Goal & Vision (Required)",
                        value = goal,
                        onValueChange = { goal = it },
                        placeholder = "Describe products, targets, and expected volume...",
                        arta = arta,
                    )

                    Spacer(Modifier.height(12.dp))

                    // 5. Bio / Extra Links
                    TicketInputField(
                        label = "Portfolio & Social Links (Optional)",
                        value = bio,
                        onValueChange = { bio = it },
                        placeholder = "Instagram, website, or past stores...",
                        singleLine = false,
                        arta = arta,
                    )

                    Spacer(Modifier.height(20.dp))

                    // Submit Button
                    val isValid = shopName.isNotBlank() && phone.isNotBlank() && goal.isNotBlank()
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(46.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                if (isValid) arta.accent
                                else (if (arta.isDark) Color(0xFF2C2A36) else Color(0xFFE4E4E7)),
                            )
                            .clickable(enabled = isValid && !isSubmitting) {
                                isSubmitting = true
                                scope.launch {
                                    val res = MarketplaceTicketManager.submitApplication(
                                        context = context,
                                        username = username,
                                        shopName = shopName,
                                        category = selectedCategory,
                                        phone = phone,
                                        goal = goal,
                                        bio = bio,
                                    )
                                    isSubmitting = false
                                    if (res.isSuccess) {
                                        Toast.makeText(
                                            context,
                                            "Application submitted successfully",
                                            Toast.LENGTH_LONG,
                                        ).show()
                                        existingApp = res.getOrNull()
                                    } else {
                                        Toast.makeText(
                                            context,
                                            "Failed to submit application. Please try again.",
                                            Toast.LENGTH_SHORT,
                                        ).show()
                                    }
                                }
                            },
                    ) {
                        if (isSubmitting) {
                            CircularProgressIndicator(
                                color = Color.White,
                                modifier = Modifier.size(20.dp),
                                strokeWidth = 2.dp,
                            )
                        } else {
                            Text(
                                text = "Submit Application",
                                style = ArtaTypography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = if (isValid) Color.White else arta.textHandle,
                                fontSize = 13.5.sp,
                            )
                        }
                    }

                    Spacer(Modifier.height(8.dp))

                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(36.dp)
                            .clickable { onDismiss() },
                    ) {
                        Text("Cancel", style = ArtaTypography.labelSmall, color = arta.textHandle)
                    }
                }
            }
        }
    }
}

@Composable
private fun TicketChatView(
    app: MarketplaceTicketData,
    comments: List<TicketComment>,
    newCommentText: String,
    onNewCommentChange: (String) -> Unit,
    isSending: Boolean,
    onSend: () -> Unit,
    onBack: () -> Unit,
    onDismiss: () -> Unit,
    arta: ArtaColors,
) {
    val listState = rememberLazyListState()

    // Auto-scroll to latest comment when list updates
    LaunchedEffect(comments.size) {
        if (comments.isNotEmpty()) {
            listState.animateScrollToItem(comments.size)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .height(530.dp)
            .padding(14.dp),
    ) {
        // Chat Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.clickable { onBack() },
            ) {
                Text(
                    text = "< Back",
                    style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = arta.accent,
                    fontSize = 13.sp,
                )
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = "Support Discussion",
                    style = ArtaTypography.titleSmall.copy(fontWeight = FontWeight.Bold),
                    color = arta.textPrimary,
                    fontSize = 14.5.sp,
                )
                if (!app.id.isNullOrBlank()) {
                    Text(
                        text = "Ticket #${app.id.take(8)}",
                        style = ArtaTypography.labelSmall,
                        color = arta.textHandle,
                        fontSize = 11.sp,
                    )
                }
            }

            Text(
                text = "Close",
                style = ArtaTypography.labelSmall,
                color = arta.textHandle,
                modifier = Modifier.clickable { onDismiss() },
            )
        }

        Spacer(Modifier.height(10.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(if (arta.isDark) Color(0xFF282733) else Color(0xFFE4E4E7)),
        )
        Spacer(Modifier.height(8.dp))

        // Message Thread
        LazyColumn(
            state = listState,
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            reverseLayout = false,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            // First item: Original Vendor Application
            item(key = "root-app") {
                val badge = resolveStatusBadge(app.status)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (arta.isDark) Color(0xFF1E1D26) else Color(0xFFF1F1F4))
                        .border(1.dp, if (arta.isDark) Color(0xFF2E2D3B) else Color(0xFFE2E2E6), RoundedCornerShape(12.dp))
                        .padding(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(
                            text = "Your Application Details",
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = arta.accent,
                            fontSize = 11.sp,
                        )
                        Text(
                            text = badge.label,
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = badge.color,
                            fontSize = 10.5.sp,
                        )
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Store: ${app.shopName} (${app.category})\nGoal: ${app.goal}\nPhone: ${app.phone}",
                        style = ArtaTypography.bodySmall,
                        color = arta.textPrimary,
                        fontSize = 12.sp,
                    )
                }
            }

            // Ticket Comments (Admin & User)
            items(comments, key = { it.id }) { comment ->
                // Distinguish between User and Staff
                val isMine = when {
                    !app.userId.isNullOrBlank() && !comment.authorId.isNullOrBlank() ->
                        comment.authorId.equals(app.userId, ignoreCase = true)
                    comment.authorName.isNullOrBlank() -> true
                    else -> false
                }

                val displayName = if (isMine) {
                    "You"
                } else {
                    val raw = comment.authorName.orEmpty().trim()
                    val parts = raw.split(Regex("\\s+"))
                    if (parts.size == 2 && parts[0].equals(parts[1], ignoreCase = true)) {
                        parts[0]
                    } else if (raw.isNotBlank()) {
                        raw
                    } else {
                        "Support Team"
                    }
                }

                Box(
                    modifier = Modifier.fillMaxWidth(),
                    contentAlignment = if (isMine) Alignment.CenterEnd else Alignment.CenterStart,
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth(0.85f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                if (isMine) {
                                    arta.accent.copy(alpha = 0.22f)
                                } else {
                                    if (arta.isDark) Color(0xFF1B2234) else Color(0xFFEFF6FF)
                                },
                            )
                            .border(
                                1.dp,
                                if (isMine) arta.accent.copy(alpha = 0.5f) else Color(0xFF3B82F6).copy(alpha = 0.45f),
                                RoundedCornerShape(12.dp),
                            )
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                    ) {
                        Text(
                            text = displayName,
                            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = if (isMine) arta.accent else Color(0xFF60A5FA),
                            fontSize = 11.sp,
                        )
                        Spacer(Modifier.height(3.dp))
                        Text(
                            text = comment.content,
                            style = ArtaTypography.bodyMedium,
                            color = arta.textPrimary,
                            fontSize = 13.sp,
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(10.dp))

        // Message Input Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(if (arta.isDark) Color(0xFF1E1D26) else Color(0xFFF4F4F5))
                .border(1.dp, if (arta.isDark) Color(0xFF2C2B38) else Color(0xFFE4E4E7), RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .padding(vertical = 4.dp),
            ) {
                if (newCommentText.isEmpty()) {
                    Text(
                        text = "Reply to support...",
                        style = ArtaTypography.bodyMedium,
                        color = arta.textHandle.copy(alpha = 0.7f),
                        fontSize = 13.sp,
                    )
                }
                BasicTextField(
                    value = newCommentText,
                    onValueChange = onNewCommentChange,
                    maxLines = 3,
                    textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary, fontSize = 13.sp),
                    cursorBrush = SolidColor(arta.accent),
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Spacer(Modifier.width(8.dp))

            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(if (newCommentText.isNotBlank()) arta.accent else Color.Gray.copy(alpha = 0.3f))
                    .clickable(enabled = newCommentText.isNotBlank() && !isSending) { onSend() },
            ) {
                if (isSending) {
                    CircularProgressIndicator(color = Color.White, modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                } else {
                    Text(
                        text = "Send",
                        style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        color = Color.White,
                        fontSize = 10.5.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun ApplicationDetailRow(label: String, value: String, arta: ArtaColors) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = label, style = ArtaTypography.labelSmall, color = arta.textHandle, fontSize = 12.sp)
        Text(
            text = value,
            style = ArtaTypography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
            color = arta.textPrimary,
            fontSize = 12.sp,
        )
    }
}

@Composable
private fun TicketInputField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    singleLine: Boolean = true,
    keyboardType: KeyboardType = KeyboardType.Text,
    arta: ArtaColors,
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Text(
            text = label,
            style = ArtaTypography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
            color = arta.textPrimary,
            fontSize = 12.5.sp,
        )
        Spacer(Modifier.height(5.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(if (arta.isDark) Color(0xFF1E1D26) else Color(0xFFF4F4F5))
                .border(
                    1.dp,
                    if (arta.isDark) Color(0xFF2C2B38) else Color(0xFFE4E4E7),
                    RoundedCornerShape(10.dp),
                )
                .padding(horizontal = 12.dp, vertical = if (singleLine) 10.dp else 12.dp),
        ) {
            if (value.isEmpty()) {
                Text(
                    text = placeholder,
                    style = ArtaTypography.bodyMedium,
                    color = arta.textHandle.copy(alpha = 0.7f),
                    fontSize = 13.sp,
                )
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = singleLine,
                maxLines = if (singleLine) 1 else 3,
                keyboardOptions = KeyboardOptions(keyboardType = keyboardType),
                textStyle = ArtaTypography.bodyMedium.copy(color = arta.textPrimary, fontSize = 13.sp),
                cursorBrush = SolidColor(arta.accent),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
