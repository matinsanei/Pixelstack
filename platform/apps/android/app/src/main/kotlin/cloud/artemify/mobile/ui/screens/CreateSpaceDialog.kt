package cloud.artemify.mobile.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import cloud.artemify.mobile.data.AppGraph
import kotlinx.coroutines.launch

/**
 * Fixed create dialog: name, optional custom slug and public/private
 * visibility. Server generates a slug from the name when left blank.
 */
@Composable
internal fun CreateSpaceDialog(
    kind: String,
    onDismiss: () -> Unit,
    onCreated: (String) -> Unit,
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var slug by remember { mutableStateOf("") }
    var isPublic by remember { mutableStateOf(true) }
    var busy by remember { mutableStateOf(false) }
    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        title = { Text("New " + if (kind == "groups") "group" else "channel", color = LocalArta.current.textPrimary) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    singleLine = true,
                    label = { Text("Name") },
                    enabled = !busy,
                )
                // Private handles are server-generated (unguessable, short)
                // — the field only shows for public spaces.
                if (isPublic) {
                    OutlinedTextField(
                        value = slug,
                        onValueChange = { slug = it.lowercase().replace(Regex("[^a-z0-9-]"), "") },
                        singleLine = true,
                        label = { Text("Link handle (optional)") },
                        enabled = !busy,
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        if (isPublic) "Public" else "Private",
                        style = ArtaTypography.bodyMedium,
                        color = LocalArta.current.textPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    Switch(
                        checked = isPublic,
                        onCheckedChange = { isPublic = it },
                        enabled = !busy,
                        colors = SwitchDefaults.colors(checkedTrackColor = LocalArta.current.accent),
                    )
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = !busy && name.isNotBlank(),
                onClick = {
                    busy = true
                    scope.launch {
                        try {
                            android.util.Log.d("ExploreScreen", "Creating $kind with name='$name', slug='$slug', isPublic=$isPublic")
                            val createdRef = if (kind == "groups") {
                                AppGraph.api.createGroup(name, slug.ifBlank { null }, if (isPublic) "public" else "private")?.slug?.let { "g:$it" }
                            } else {
                                AppGraph.api.createChannel(name, slug.ifBlank { null }, if (isPublic) "public" else "private")?.slug?.let { "c:$it" }
                            }
                            android.util.Log.d("ExploreScreen", "Result createdRef: $createdRef")
                            if (createdRef != null) {
                                onCreated(createdRef)
                            } else {
                                android.util.Log.e("ExploreScreen", "Failed: createdRef is null")
                                android.widget.Toast.makeText(context, "Create failed: empty response", android.widget.Toast.LENGTH_SHORT).show()
                            }
                        } catch (err: Exception) {
                            android.util.Log.e("ExploreScreen", "Exception creating $kind: ${err.message}", err)
                            android.widget.Toast.makeText(context, err.message ?: "Create failed", android.widget.Toast.LENGTH_LONG).show()
                        } finally {
                            busy = false
                        }
                    }
                },
            ) { Text("Create", color = LocalArta.current.accent) }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("Cancel", color = LocalArta.current.textPrimary) }
        },
    )
}
