package cloud.artemify.mobile.data

import java.time.Instant
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

// ── Formatting helpers (web parity) ────────────────────────────────────────

/** Compact relative-time label (`now` / `5m` / `2h` / `3d` / date). */
fun timeAgo(iso: String): String {
    val time = parseIso(iso) ?: return ""
    val seconds = ((System.currentTimeMillis() - time) / 1000).coerceAtLeast(0)
    return when {
        seconds < 60 -> "now"
        seconds < 3600 -> "${seconds / 60}m"
        seconds < 86_400 -> "${seconds / 3_600}h"
        seconds < 604_800 -> "${seconds / 86_400}d"
        else -> DateTimeFormatter
            .ofPattern("MMM d", Locale.ENGLISH)
            .format(Instant.ofEpochMilli(time).atZone(ZoneId.systemDefault()))
    }
}

/**
 * ISO parsing with the same leniency expectations as the web client:
 * `Instant`, `OffsetDateTime` (handles the `Z` suffix itself), and a
 * zone-suffixed plain datetime fallback.
 */
fun parseIso(iso: String): Long? {
    val candidate = if (' ' in iso && 'T' !in iso) iso.replace(' ', 'T') else iso
    return runCatching { Instant.parse(candidate).toEpochMilli() }
        .recoverCatching { OffsetDateTime.parse(candidate).toInstant().toEpochMilli() }
        .recoverCatching {
            LocalDateTime.parse(candidate).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()
        }
        .getOrNull()
}
