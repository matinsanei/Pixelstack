package cloud.artemify.mobile.ui

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.DeviceSession
import cloud.artemify.mobile.data.parseIso
import cloud.artemify.mobile.data.timeAgo
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.LocalArta
import java.util.Locale

@Composable
internal fun SectionLabel(text: String) {
    val arta = LocalArta.current
    Text(
        text.uppercase(),
        fontSize = 10.sp,
        fontWeight = FontWeight(660),
        letterSpacing = 0.9.sp,
        color = arta.textHandle,
        modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 12.dp, bottom = 0.dp),
    )
}

@Composable
internal fun SettingsCard(content: @Composable ColumnScope.() -> Unit) {
    val arta = LocalArta.current
    val shape = RoundedCornerShape(18.dp)
    Column(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp)
            .clip(shape)
            .background(if (arta.isDark) arta.surfaceMuted else arta.cardSurface)
            .border(
                1.dp,
                if (arta.isDark) Color.White.copy(alpha = 0.07f) else arta.border,
                shape,
            ),
        content = content,
    )
}

@Composable
internal fun StatusRow(
    icon: ImageVector,
    title: String,
    detail: String,
    done: Boolean,
) {
    val arta = LocalArta.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 11.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (done) arta.textPrimary else arta.textHandle,
            modifier = Modifier.size(16.dp),
        )
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 14.sp, color = arta.textPrimary)
            Text(
                detail,
                fontSize = 12.sp,
                color = arta.textHandle,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        val accent = if (done) arta.accentText else arta.danger
        Text(
            if (done) "Done" else "Action needed",
            fontSize = 10.sp,
            fontWeight = FontWeight(620),
            color = accent,
            modifier = Modifier
                .clip(RoundedCornerShape(7.dp))
                .background(accent.copy(alpha = 0.12f))
                .padding(horizontal = 7.dp, vertical = 3.dp),
        )
    }
}

@Composable
internal fun AccountRow(
    icon: ImageVector,
    title: String,
    value: String,
    muted: Boolean,
    onClick: () -> Unit,
) {
    val arta = LocalArta.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 13.dp),
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(arta.accent.copy(alpha = 0.12f)),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = arta.accentText,
                modifier = Modifier.size(17.dp),
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(
                title,
                fontSize = 15.sp,
                fontWeight = FontWeight(560),
                color = arta.textPrimary,
            )
            Text(
                value,
                fontSize = 12.sp,
                color = if (muted) arta.textHandle else arta.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Icon(
            imageVector = ArtaIcons.chevronRight,
            contentDescription = null,
            tint = arta.textHandle,
            modifier = Modifier.size(15.dp),
        )
    }
}

@Composable
internal fun SessionRow(
    session: DeviceSession,
    busy: Boolean,
    onRevoke: () -> Unit,
) {
    val arta = LocalArta.current
    val meta = buildList {
        val relative = timeAgo(session.lastUsedAt ?: "")
        if (relative.isNotEmpty()) {
            add(if (relative == "now") "active now" else "active ${relative} ago")
        }
        session.authMethod?.takeIf { it.isNotBlank() && it != "unknown" }?.let {
            add("via " + it.replaceFirstChar { c -> c.uppercase() })
        }
        session.ipAddress?.takeIf { it.isNotBlank() }?.let { add(it) }
    }.joinToString(" · ")

    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 12.dp),
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(
                    if (session.isCurrent) {
                        arta.accent.copy(alpha = 0.12f)
                    } else {
                        arta.textPrimary.copy(alpha = 0.06f)
                    },
                ),
        ) {
            Icon(
                imageVector = ArtaIcons.smartphone,
                contentDescription = null,
                tint = if (session.isCurrent) arta.accentText else arta.textHandle,
                modifier = Modifier.size(17.dp),
            )
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    deviceLabel(session.userAgent),
                    fontSize = 14.sp,
                    color = arta.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false),
                )
                if (session.isCurrent) {
                    Spacer(Modifier.width(8.dp))
                    Text(
                        "This device",
                        fontSize = 10.sp,
                        fontWeight = FontWeight(620),
                        color = arta.accentText,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(arta.accent.copy(alpha = 0.12f))
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
            }
            Text(
                meta,
                fontSize = 11.sp,
                color = arta.textHandle,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (!session.isCurrent) {
            Spacer(Modifier.width(8.dp))
            Text(
                if (busy) "Signing out..." else "Sign out",
                fontSize = 11.sp,
                fontWeight = FontWeight(620),
                color = arta.danger,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .border(1.dp, arta.danger.copy(alpha = 0.35f), RoundedCornerShape(8.dp))
                    .clickable(enabled = !busy, onClick = onRevoke)
                    .padding(horizontal = 9.dp, vertical = 6.dp),
            )
        }
    }
}

/** Current session first, then most recent activity; duplicates collapsed. */
internal fun collapseSessions(rows: List<DeviceSession>): List<DeviceSession> {
    val seen = HashSet<String>()
    return rows
        .sortedWith(
            compareByDescending<DeviceSession> { it.isCurrent }
                .thenByDescending { parseIso(it.lastUsedAt ?: "") ?: 0L },
        )
        .filter { seen.add(it.ipAddress.orEmpty() + "|" + it.userAgent.orEmpty()) }
}

/** "Chrome on Android" / "App" — best effort from the stored user agent. */
internal fun deviceLabel(userAgent: String?): String {
    val ua = userAgent.orEmpty()
    if (ua.isBlank()) return "Unknown device"
    val browser = when {
        ua.contains("Edg/") -> "Edge"
        ua.contains("OPR/") || ua.contains("Opera") -> "Opera"
        ua.contains("Firefox/") -> "Firefox"
        ua.contains("Chrome/") -> "Chrome"
        ua.contains("Safari/") -> "Safari"
        ua.contains("okhttp") -> "Artemify"
        else -> "Browser"
    }
    val os = when {
        ua.contains("Android") -> "Android"
        ua.contains("iPhone") || ua.contains("iPad") -> "iOS"
        ua.contains("Windows") -> "Windows"
        ua.contains("Mac OS X") -> "macOS"
        ua.contains("Linux") -> "Linux"
        else -> ""
    }
    return if (os.isEmpty()) browser else "$browser on $os"
}

internal fun calculateCacheSize(context: Context): String {
    val bytes = runCatching {
        context.cacheDir.walkTopDown().filter { it.isFile }.map { it.length() }.sum()
    }.getOrDefault(0L)
    val mb = bytes / (1024.0 * 1024.0)
    return String.format(Locale.US, "%.1f MB", mb.coerceAtLeast(0.1))
}
