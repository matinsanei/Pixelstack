package cloud.artemify.mobile.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.SpaceBanEntry

// ── Bans Sheet ─────────────────────────────────────────────────────────────

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun SpaceBansSheet(
    kind: String,
    slug: String,
    bans: List<SpaceBanEntry>,
    isDark: Boolean,
    accent: Color,
    onDismiss: () -> Unit,
    onUnban: (String) -> Unit,
) {
    val theme = chatTheme(isDark)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = theme.panel,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
        ) {
            Text("Banned Members", style = ArtaTypography.titleMedium, color = theme.ink)
            Spacer(Modifier.height(12.dp))
            if (bans.isEmpty()) {
                Text("No banned members.", style = ArtaTypography.bodyMedium, color = theme.inkSoft)
            } else {
                bans.forEach { ban ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(theme.panel)
                            .border(1.dp, theme.hairline, RoundedCornerShape(12.dp))
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text("@" + ban.username, style = ArtaTypography.bodyMedium, color = theme.ink)
                            if (!ban.reason.isNullOrEmpty()) {
                                Text(ban.reason, style = ArtaTypography.labelMedium, color = theme.inkSoft)
                            }
                        }
                        TextButton(onClick = { onUnban(ban.username) }) { Text("Unban", color = accent) }
                    }
                    Spacer(Modifier.height(6.dp))
                }
            }
            Spacer(Modifier.height(32.dp))
        }
    }
}
