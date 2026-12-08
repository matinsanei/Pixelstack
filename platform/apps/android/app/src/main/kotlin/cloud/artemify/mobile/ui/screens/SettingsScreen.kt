package cloud.artemify.mobile.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.RadioButton
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.AccountSettings
import cloud.artemify.mobile.data.AppGraph
import cloud.artemify.mobile.data.AuthException
import cloud.artemify.mobile.data.DeviceSession
import cloud.artemify.mobile.data.parseIso
import cloud.artemify.mobile.data.timeAgo
import kotlinx.coroutines.launch
import kotlinx.coroutines.delay


/**
 * Settings — mobile parity for the web dashboard "Account & security" area:
 * security posture, contact channels, password, and active devices.
 *
 * Reads GET /api/me/settings + GET /api/sessions/me and writes through the
 * verified flows only (email/phone code, current-password or recovery code
 * for the password). Every write refreshes both endpoints because the
 * password change also revokes the other sessions server-side.
 */
@Composable
fun SettingsScreen(
    contentPadding: PaddingValues,
    onBack: () -> Unit,
    onSignOut: () -> Unit,
    backgroundNotifications: Boolean,
    onBackgroundNotificationsChange: (Boolean) -> Unit,
) {
    val arta = LocalArta.current
    val scope = rememberCoroutineScope()
    val context = androidx.compose.ui.platform.LocalContext.current
    val prefs = remember { context.getSharedPreferences("arta_prefs", android.content.Context.MODE_PRIVATE) }

    var settings by remember { mutableStateOf<AccountSettings?>(null) }
    var sessions by remember { mutableStateOf<List<DeviceSession>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf<String?>(null) }
    var notice by remember { mutableStateOf<Pair<String, Boolean>?>(null) }

    var emailOpen by remember { mutableStateOf(false) }
    var phoneOpen by remember { mutableStateOf(false) }
    var passwordOpen by remember { mutableStateOf(false) }
    var privacyOpen by remember { mutableStateOf(false) }
    var photoPrivacyOpen by remember { mutableStateOf(false) }
    var lastSeenPolicy by remember { mutableStateOf("everybody") }
    var photoPolicy by remember { mutableStateOf(prefs.getString("pref_photo_privacy", "everybody") ?: "everybody") }
    var readReceipts by remember { mutableStateOf(prefs.getBoolean("pref_read_receipts", true)) }
    var forwardLink by remember { mutableStateOf(prefs.getBoolean("pref_forward_link", true)) }
    var passcodeLock by remember { mutableStateOf(cloud.artemify.mobile.ui.PasscodeManager.isEnabled(context)) }
    var passcodeSetupOpen by remember { mutableStateOf(false) }
    var passcodeTimeoutSec by remember { mutableStateOf(cloud.artemify.mobile.ui.PasscodeManager.getTimeoutSec(context)) }

    var notifSound by remember { mutableStateOf(prefs.getBoolean("pref_notif_sound", true)) }
    var notifVibrate by remember { mutableStateOf(prefs.getBoolean("pref_notif_vibrate", true)) }
    var notifPreview by remember { mutableStateOf(prefs.getBoolean("pref_notif_preview", true)) }

    var doodleEnabled by remember { mutableStateOf(prefs.getBoolean("pref_doodle_enabled", true)) }
    var doodleMode by remember { mutableStateOf(prefs.getString("pref_doodle_color_mode", "accent") ?: "accent") }
    var bubbleCorner by remember { mutableStateOf(prefs.getString("pref_bubble_corner", "16") ?: "16") }
    var selectedAccentHex by remember { mutableStateOf(prefs.getString("pref_accent_color", "#FF7A1A") ?: "#FF7A1A") }

    var cacheSize by remember { mutableStateOf(calculateCacheSize(context)) }

    LaunchedEffect(Unit) {
        runCatching { AppGraph.api.ownProfile() }.onSuccess { profile ->
            lastSeenPolicy = profile?.lastSeenPolicy ?: "everybody"
        }
    }

    suspend fun loadAll(showSpinner: Boolean) {
        if (showSpinner) loading = true
        loadError = null
        try {
            val fresh = AppGraph.api.accountSettings()
            val rows = runCatching { AppGraph.api.accountSessions() }.getOrDefault(sessions)
            settings = fresh
            sessions = collapseSessions(rows)
        } catch (err: AuthException) {
            onSignOut()
        } catch (err: Exception) {
            loadError = err.message ?: "Could not load your security settings."
        } finally {
            loading = false
        }
    }

    fun refresh() {
        scope.launch { loadAll(false) }
    }

    fun flash(text: String, isError: Boolean = false) {
        notice = text to isError
    }

    LaunchedEffect(Unit) { loadAll(true) }
    LaunchedEffect(notice) {
        if (notice != null) {
            delay(3600)
            notice = null
        }
    }

    val hasPassword = settings?.hasPassword == true
    val done = listOf(settings?.hasEmail == true, settings?.hasPhone == true, hasPassword).count { it }

    var activeCategory by remember { mutableStateOf(cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW) }
    BackHandler(enabled = activeCategory != cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW) {
        activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(arta.background)
            .padding(top = contentPadding.calculateTopPadding()),
    ) {
        // ── Top Header ─────────────────────────────────────────────────────────
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(40.dp)
                    .clip(CircleShape)
                    .background(arta.surfaceMuted)
                    .clickable {
                        if (activeCategory == cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW) onBack()
                        else activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW
                    },
            ) {
                Icon(
                    imageVector = ArtaIcons.arrowLeft,
                    contentDescription = "Back",
                    tint = arta.textPrimary,
                    modifier = Modifier.size(19.dp),
                )
            }
            Spacer(Modifier.width(12.dp))
            Column {
                Text(
                    if (activeCategory == cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW) "Settings" else activeCategory.title,
                    style = ArtaTypography.titleLarge,
                    color = arta.textPrimary,
                )
                Text(
                    when (activeCategory) {
                        cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW -> "Account, security, appearance and chats"
                        cloud.artemify.mobile.ui.screens.SettingsCategory.ACCOUNT_SECURITY -> "Manage personal details, email and sessions"
                        cloud.artemify.mobile.ui.screens.SettingsCategory.PRIVACY_PASSCODE -> "Security, app passcode and visibility"
                        cloud.artemify.mobile.ui.screens.SettingsCategory.APPEARANCE_FONTS -> "Themes, custom fonts and emoji styles"
                        cloud.artemify.mobile.ui.screens.SettingsCategory.CHATS_STORAGE -> "Chat folders and local cache data"
                        cloud.artemify.mobile.ui.screens.SettingsCategory.NOTIFICATIONS -> "Push alerts, ringtones and sounds"
                    },
                    fontSize = 12.sp,
                    color = arta.textHandle,
                )
            }
        }

        notice?.let { (text, isError) ->
            Text(
                text,
                style = ArtaTypography.labelLarge,
                color = if (isError) arta.danger else arta.accentText,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 4.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(arta.surfaceMuted)
                    .padding(horizontal = 14.dp, vertical = 10.dp),
            )
        }

        if (loading) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(
                    color = arta.accent,
                    strokeWidth = 2.dp,
                    modifier = Modifier.size(26.dp),
                )
            }
        } else if (loadError != null) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(horizontal = 12.dp, vertical = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(
                    loadError.orEmpty(),
                    style = ArtaTypography.bodyMedium,
                    color = arta.textHandle,
                )
                Spacer(Modifier.height(10.dp))
                Text(
                    "Try again",
                    style = ArtaTypography.labelLarge,
                    color = arta.accentText,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .clickable { scope.launch { loadAll(true) } }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                )
            }
        } else {
            AnimatedContent(
                targetState = activeCategory,
                transitionSpec = {
                    if (targetState != cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW) {
                        slideInHorizontally(tween(220)) { it } + fadeIn(tween(200)) togetherWith
                            slideOutHorizontally(tween(200)) { -it / 3 } + fadeOut(tween(180))
                    } else {
                        slideInHorizontally(tween(220)) { -it / 3 } + fadeIn(tween(200)) togetherWith
                            slideOutHorizontally(tween(200)) { it } + fadeOut(tween(180))
                    }
                },
                label = "settingsContentAnimation",
                modifier = Modifier.weight(1f),
            ) { category ->
                LazyColumn(
                    contentPadding = PaddingValues(bottom = contentPadding.calculateBottomPadding() + 24.dp, top = 6.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxSize(),
                ) {
                    when (category) {
                        cloud.artemify.mobile.ui.screens.SettingsCategory.OVERVIEW -> {
                            item {
                                val heroShape = RoundedCornerShape(18.dp)
                                Column(
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp)
                                        .clip(heroShape)
                                        .background(
                                            Brush.linearGradient(
                                                listOf(
                                                    arta.accent.copy(alpha = if (arta.isDark) 0.22f else 0.14f),
                                                    arta.accent.copy(alpha = if (arta.isDark) 0.05f else 0.03f),
                                                ),
                                            ),
                                        )
                                        .border(1.dp, arta.accent.copy(alpha = 0.30f), heroShape),
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 16.dp, vertical = 16.dp),
                                    ) {
                                        Box(
                                            contentAlignment = Alignment.Center,
                                            modifier = Modifier
                                                .size(42.dp)
                                                .clip(CircleShape)
                                                .background(arta.accent),
                                        ) {
                                            Icon(
                                                imageVector = ArtaIcons.shield,
                                                contentDescription = null,
                                                tint = arta.onAccent,
                                                modifier = Modifier.size(21.dp),
                                            )
                                        }
                                        Spacer(Modifier.width(14.dp))
                                        Column(Modifier.weight(1f)) {
                                            Text(
                                                "Account protection",
                                                fontSize = 16.sp,
                                                fontWeight = FontWeight(680),
                                                color = arta.textPrimary,
                                            )
                                            Text(
                                                if (done == 3) "All security steps are complete" else "$done of 3 steps complete",
                                                fontSize = 12.sp,
                                                color = arta.textHandle,
                                            )
                                        }
                                        Text(
                                            "$done/3",
                                            fontSize = 24.sp,
                                            fontWeight = FontWeight(720),
                                            color = if (done == 3) arta.accentText else arta.textPrimary,
                                        )
                                    }
                                    Row(
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(start = 16.dp, end = 16.dp, bottom = 16.dp),
                                    ) {
                                        repeat(3) { index ->
                                            Box(
                                                Modifier
                                                    .weight(1f)
                                                    .height(4.dp)
                                                    .clip(RoundedCornerShape(2.dp))
                                                    .background(
                                                        if (index < done) arta.accent
                                                        else arta.textPrimary.copy(alpha = if (arta.isDark) 0.12f else 0.08f),
                                                    ),
                                            )
                                        }
                                    }
                                }
                            }

                            item {
                                cloud.artemify.mobile.ui.screens.SettingsCard {
                                    cloud.artemify.mobile.ui.screens.CategoryFolderRow(
                                        icon = ArtaIcons.shield,
                                        iconBg = arta.accent.copy(alpha = 0.14f),
                                        iconTint = arta.accentText,
                                        title = "Account & Security",
                                        subtitle = "Email, phone number, password & active sessions",
                                        badgeText = "$done/3",
                                        onClick = { activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.ACCOUNT_SECURITY },
                                    )
                                    FieldDivider()
                                    cloud.artemify.mobile.ui.screens.CategoryFolderRow(
                                        icon = ArtaIcons.lock,
                                        iconBg = Color(0xFF10B981).copy(alpha = 0.14f),
                                        iconTint = Color(0xFF10B981),
                                        title = "Privacy & Passcode",
                                        subtitle = "Passcode lock, last seen, photo privacy",
                                        badgeText = if (passcodeLock) "Active" else null,
                                        onClick = { activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.PRIVACY_PASSCODE },
                                    )
                                    FieldDivider()
                                    cloud.artemify.mobile.ui.screens.CategoryFolderRow(
                                        icon = ArtaIcons.sun,
                                        iconBg = Color(0xFF8B5CF6).copy(alpha = 0.14f),
                                        iconTint = Color(0xFF8B5CF6),
                                        title = "Appearance & Fonts",
                                        subtitle = "Theme colors, custom fonts & emoji packs",
                                        badgeText = cloud.artemify.mobile.ui.DynamicFontManager.activeFontIdState.value.uppercase(),
                                        onClick = { activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.APPEARANCE_FONTS },
                                    )
                                    FieldDivider()
                                    cloud.artemify.mobile.ui.screens.CategoryFolderRow(
                                        icon = ArtaIcons.chatsStroke,
                                        iconBg = Color(0xFF3B82F6).copy(alpha = 0.14f),
                                        iconTint = Color(0xFF3B82F6),
                                        title = "Chats & Storage",
                                        subtitle = "Chat folders, local cache management ($cacheSize)",
                                        onClick = { activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.CHATS_STORAGE },
                                    )
                                    FieldDivider()
                                    cloud.artemify.mobile.ui.screens.CategoryFolderRow(
                                        icon = ArtaIcons.bell,
                                        iconBg = Color(0xFFF59E0B).copy(alpha = 0.14f),
                                        iconTint = Color(0xFFF59E0B),
                                        title = "Notifications & Sounds",
                                        subtitle = "Background push alerts, ringtones & vibration",
                                        onClick = { activeCategory = cloud.artemify.mobile.ui.screens.SettingsCategory.NOTIFICATIONS },
                                    )
                                }
                            }

                            item {
                                val shape = RoundedCornerShape(18.dp)
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp)
                                        .clip(shape)
                                        .background(arta.danger.copy(alpha = 0.09f))
                                        .border(1.dp, arta.danger.copy(alpha = 0.30f), shape)
                                        .clickable(onClick = onSignOut)
                                        .padding(horizontal = 16.dp, vertical = 15.dp),
                                ) {
                                    Icon(
                                        imageVector = ArtaIcons.logout,
                                        contentDescription = null,
                                        tint = arta.danger,
                                        modifier = Modifier.size(18.dp),
                                    )
                                    Spacer(Modifier.width(12.dp))
                                    Text(
                                        "Sign out",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight(620),
                                        color = arta.danger,
                                        modifier = Modifier.weight(1f),
                                    )
                                    Icon(
                                        imageVector = ArtaIcons.chevronRight,
                                        contentDescription = null,
                                        tint = arta.danger.copy(alpha = 0.6f),
                                        modifier = Modifier.size(14.dp),
                                    )
                                }
                            }
                        }

                        cloud.artemify.mobile.ui.screens.SettingsCategory.ACCOUNT_SECURITY -> {
                            item { SectionLabel("Account & Security") }
                            item {
                                cloud.artemify.mobile.ui.screens.SettingsCard {
                                    StatusRow(icon = ArtaIcons.mail, title = "Email", detail = settings?.email ?: "Not added", done = settings?.hasEmail == true)
                                    StatusRow(icon = ArtaIcons.smartphone, title = "Phone", detail = settings?.phone ?: "Not added", done = settings?.hasPhone == true)
                                    StatusRow(icon = ArtaIcons.lock, title = "Password", detail = if (hasPassword) "Password is set" else "No password yet", done = hasPassword)
                                }
                            }
                            item { SectionLabel("Sign-in channels") }
                            item {
                                cloud.artemify.mobile.ui.screens.SettingsCard {
                                    AccountRow(icon = ArtaIcons.mail, title = "Email", value = settings?.email ?: "Add an email address", muted = settings?.hasEmail != true) { emailOpen = true }
                                    FieldDivider()
                                    AccountRow(icon = ArtaIcons.smartphone, title = "Phone", value = settings?.phone ?: "Add a phone number", muted = settings?.hasPhone != true) { phoneOpen = true }
                                    FieldDivider()
                                    AccountRow(icon = ArtaIcons.lock, title = "Password", value = if (hasPassword) "Change your password" else "Set a password", muted = !hasPassword) { passwordOpen = true }
                                }
                            }
                            item { SectionLabel("Active devices") }
                            item {
                                cloud.artemify.mobile.ui.screens.SettingsCard {
                                    if (sessions.isEmpty()) {
                                        Text("No active sessions were found.", style = ArtaTypography.bodySmall, color = arta.textHandle, modifier = Modifier.padding(14.dp))
                                    } else {
                                        sessions.forEachIndexed { index, session ->
                                            SessionRow(
                                                session = session,
                                                busy = busy == "revoke:" + session.id,
                                                onRevoke = {
                                                    busy = "revoke:" + session.id
                                                    scope.launch {
                                                        val result = AppGraph.api.revokeSession(session.id)
                                                        busy = null
                                                        if (result.ok) flash("Device signed out.")
                                                        else flash(result.message ?: "Could not sign out device.", isError = true)
                                                        loadAll(false)
                                                    }
                                                },
                                            )
                                            if (index < sessions.lastIndex) FieldDivider()
                                        }
                                    }
                                }
                            }
                        }

                        cloud.artemify.mobile.ui.screens.SettingsCategory.PRIVACY_PASSCODE -> {
                            item {
                                cloud.artemify.mobile.ui.screens.PrivacyPasscodeSection(
                                    arta = arta,
                                    passcodeLock = passcodeLock,
                                    onPasscodeToggle = { v ->
                                        if (v) passcodeSetupOpen = true
                                        else {
                                            cloud.artemify.mobile.ui.PasscodeManager.disable(context)
                                            passcodeLock = false
                                            flash("Passcode lock disabled")
                                        }
                                    },
                                    onChangePasscode = { passcodeSetupOpen = true },
                                    passcodeTimeoutSec = passcodeTimeoutSec,
                                    onTimeoutChange = { next ->
                                        passcodeTimeoutSec = next
                                        cloud.artemify.mobile.ui.PasscodeManager.setTimeoutSec(context, next)
                                        flash("Auto-lock set to " + (if (next == 0) "Immediately" else if (next == 60) "1 minute" else "5 minutes"))
                                    },
                                    lastSeenPolicy = lastSeenPolicy,
                                    onOpenPrivacy = { privacyOpen = true },
                                    photoPolicy = photoPolicy,
                                    onPhotoPolicyToggle = {
                                        val next = when (photoPolicy) {
                                            "everybody" -> "contacts"
                                            "contacts" -> "nobody"
                                            else -> "everybody"
                                        }
                                        photoPolicy = next
                                        prefs.edit().putString("pref_photo_privacy", next).apply()
                                        flash("Photo visibility: $next")
                                    },
                                    readReceipts = readReceipts,
                                    onReadReceiptsChange = { v ->
                                        readReceipts = v
                                        prefs.edit().putBoolean("pref_read_receipts", v).apply()
                                    },
                                    forwardLink = forwardLink,
                                    onForwardLinkChange = { v ->
                                        forwardLink = v
                                        prefs.edit().putBoolean("pref_forward_link", v).apply()
                                    },
                                )
                            }
                        }

                        cloud.artemify.mobile.ui.screens.SettingsCategory.APPEARANCE_FONTS -> {
                            item {
                                cloud.artemify.mobile.ui.screens.AppearanceFontsSection(
                                    arta = arta,
                                    context = context,
                                    onFlash = { flash(it) },
                                )
                            }
                        }

                        cloud.artemify.mobile.ui.screens.SettingsCategory.CHATS_STORAGE -> {
                            item {
                                cloud.artemify.mobile.ui.screens.ChatsStorageSection(
                                    arta = arta,
                                    cacheSize = cacheSize,
                                    onClearCache = {
                                        runCatching {
                                            context.cacheDir.deleteRecursively()
                                            context.cacheDir.mkdirs()
                                            cloud.artemify.mobile.data.ChatCache.clear(context)
                                        }
                                        cacheSize = calculateCacheSize(context)
                                        flash("Cache cleared successfully!")
                                    },
                                )
                            }
                        }

                        cloud.artemify.mobile.ui.screens.SettingsCategory.NOTIFICATIONS -> {
                            item {
                                cloud.artemify.mobile.ui.screens.NotificationsSection(
                                    arta = arta,
                                    backgroundNotifications = backgroundNotifications,
                                    onBackgroundNotificationsChange = onBackgroundNotificationsChange,
                                    notifSound = notifSound,
                                    onNotifSoundChange = { v ->
                                        notifSound = v
                                        prefs.edit().putBoolean("pref_notif_sound", v).apply()
                                    },
                                    notifVibrate = notifVibrate,
                                    onNotifVibrateChange = { v ->
                                        notifVibrate = v
                                        prefs.edit().putBoolean("pref_notif_vibrate", v).apply()
                                    },
                                    onSendTest = {
                                        cloud.artemify.mobile.ui.NotificationCenter.sendTest(context)
                                        flash("Test notification sent!")
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    // ── Dialogs ───────────────────────────────────────────────────────────
    if (privacyOpen) {
        AlertDialog(
            onDismissRequest = { privacyOpen = false },
            title = { Text("Who can see my last seen?") },
            text = {
                Column {
                    listOf("everybody" to "Everybody", "contacts" to "My contacts", "nobody" to "Nobody").forEach { (policy, label) ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth().clickable {
                                privacyOpen = false
                                busy = "last-seen"
                                scope.launch {
                                    val ok = runCatching { AppGraph.api.setLastSeenPolicy(policy) }.getOrDefault(false)
                                    busy = null
                                    if (ok) { lastSeenPolicy = policy; flash("Last seen visibility updated.") }
                                    else flash("Could not update privacy.", isError = true)
                                }
                            }.padding(horizontal = 8.dp, vertical = 10.dp),
                        ) {
                            RadioButton(selected = lastSeenPolicy == policy, onClick = null)
                            Spacer(Modifier.width(10.dp))
                            Text(label, fontSize = 15.sp)
                        }
                    }
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { privacyOpen = false }) { Text("Cancel") } },
        )
    }
    if (emailOpen) {
        EmailChangeDialog(
            current = settings?.email,
            onClose = { emailOpen = false },
            onDone = {
                emailOpen = false
                flash("Email updated.")
                refresh()
            },
        )
    }
    if (phoneOpen) {
        PhoneChangeDialog(
            current = settings?.phone,
            onClose = { phoneOpen = false },
            onDone = {
                phoneOpen = false
                flash("Phone number updated.")
                refresh()
            },
        )
    }
    if (passwordOpen) {
        PasswordDialog(
            hasPassword = hasPassword,
            hasContact = settings?.hasEmail == true || settings?.hasPhone == true,
            contactLabel = when {
                settings?.hasEmail == true -> settings?.email ?: "your email"
                settings?.hasPhone == true -> settings?.phone ?: "your phone"
                else -> null
            },
            onClose = { passwordOpen = false },
            onDone = {
                passwordOpen = false
                flash("Password updated. Other devices were signed out.")
                refresh()
            },
        )
    }
    if (passcodeSetupOpen) {
        cloud.artemify.mobile.ui.SetPasscodeSheet(
            onDismiss = { passcodeSetupOpen = false },
            onSuccess = { pin ->
                cloud.artemify.mobile.ui.PasscodeManager.setPin(context, pin)
                passcodeLock = true
                passcodeSetupOpen = false
                flash("Passcode saved & lock enabled!")
            },
        )
    }
}

