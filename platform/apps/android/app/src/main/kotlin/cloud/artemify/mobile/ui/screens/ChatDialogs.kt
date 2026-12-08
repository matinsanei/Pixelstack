package cloud.artemify.mobile.ui

import android.content.Context
import android.widget.Toast
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cloud.artemify.mobile.data.CinemaState

@Composable
internal fun CinemaRejoinPill(
    title: String,
    accent: Color,
    onRejoin: () -> Unit,
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 5.dp)
            .clickable { onRejoin() },
        shape = RoundedCornerShape(12.dp),
        color = Color(0xFF18181B),
        border = BorderStroke(1.dp, Color(0xFFE11D48).copy(alpha = 0.5f)),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(24.dp)
                    .clip(CircleShape)
                    .background(Color(0xFFE11D48)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ArtaIcons.clapperboard,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(13.dp),
                )
            }
            Text(
                text = "Cinema Active: " + title.ifBlank { "Live Stream" },
                style = ArtaTypography.labelMedium,
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Text(
                text = "Rejoin",
                style = ArtaTypography.labelMedium,
                color = Color(0xFFE11D48),
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
internal fun Modifier.messageEntrance(isNew: Boolean): Modifier {
    if (!isNew) return this
    val anim = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        anim.animateTo(
            targetValue = 1f,
            animationSpec = spring(
                dampingRatio = 0.78f,
                stiffness = Spring.StiffnessMediumLow,
            ),
        )
    }
    val progress = anim.value
    return this.graphicsLayer {
        alpha = progress.coerceIn(0f, 1f)
        val s = 0.88f + (0.12f * progress)
        scaleX = s
        scaleY = s
        translationY = (1f - progress) * 26.dp.toPx()
    }
}

@Composable
internal fun CompositionFormModal(
    kind: String,
    theme: ChatUiTheme,
    accent: Color,
    context: Context,
    onDismiss: () -> Unit,
    onSubmit: (String) -> Unit,
) {
    var pollQuestion by remember { mutableStateOf("") }
    var pollOptions by remember { mutableStateOf(listOf("", "", "", "")) }
    var checkTitle by remember { mutableStateOf("") }
    var checkItems by remember { mutableStateOf(listOf("", "", "", "", "")) }
    var dateIso by remember { mutableStateOf("") }
    var dateTitle by remember { mutableStateOf("") }
    var articleUrl by remember { mutableStateOf("") }
    var articleTitle by remember { mutableStateOf("") }
    var articleDesc by remember { mutableStateOf("") }

    fun formError(): String? = when (kind) {
        "poll" -> if (pollQuestion.isBlank() || pollOptions.map { it.trim() }.filter { it.isNotEmpty() }.size < 2) "Enter a question and at least 2 options" else null
        "check" -> if (checkTitle.isBlank() || checkItems.map { it.trim() }.filter { it.isNotEmpty() }.size < 1) "Enter a title and at least 1 item" else null
        "date" -> if (dateIso.isBlank() || dateTitle.isBlank()) "Pick a date and a title" else null
        else -> if (articleUrl.isBlank() || (articleTitle.isBlank() && articleDesc.isBlank())) "Enter a URL with a title or description" else null
    }

    fun submit() {
        val problem = formError()
        if (problem != null) {
            Toast.makeText(context, problem, Toast.LENGTH_SHORT).show()
            return
        }
        val body = when (kind) {
            "poll" -> encodePollBody(pollQuestion.trim(), pollOptions.map { it.trim() }.filter { it.isNotEmpty() })
            "check" -> encodeChecklistBody(checkTitle.trim(), checkItems.map { it.trim() }.filter { it.isNotEmpty() })
            "date" -> encodeDateBody(dateIso, dateTitle.trim())
            else -> encodeArticleBody(articleUrl.trim(), articleTitle.trim(), articleDesc.trim())
        }
        onSubmit(body)
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .clickable(
                indication = null,
                interactionSource = remember { MutableInteractionSource() },
            ) { onDismiss() },
    ) {
        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .padding(24.dp)
                .width(300.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(theme.panel)
                .border(1.dp, theme.hairline, RoundedCornerShape(14.dp))
                .padding(14.dp),
        ) {
            Text(
                when (kind) {
                    "poll" -> "New poll"
                    "check" -> "New checklist"
                    "date" -> "New date"
                    else -> "New article"
                },
                style = ArtaTypography.bodyMedium,
                color = theme.ink,
                modifier = Modifier.padding(bottom = 10.dp),
            )
            when (kind) {
                "poll" -> {
                    Text("Question", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    BasicTextField(
                        value = pollQuestion,
                        onValueChange = { pollQuestion = it },
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    )
                    pollOptions.forEachIndexed { i, v ->
                        Text("Option ${i + 1}", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                        BasicTextField(
                            value = v,
                            onValueChange = { pollOptions = pollOptions.toMutableList().also { l -> l[i] = it } },
                            singleLine = true,
                            textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                            modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                        )
                    }
                }
                "check" -> {
                    Text("Title", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    BasicTextField(
                        value = checkTitle,
                        onValueChange = { checkTitle = it },
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    )
                    checkItems.forEachIndexed { i, v ->
                        Text("Item ${i + 1}", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                        BasicTextField(
                            value = v,
                            onValueChange = { checkItems = checkItems.toMutableList().also { l -> l[i] = it } },
                            singleLine = true,
                            textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                            modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                        )
                    }
                }
                "date" -> {
                    Text("Date", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable {
                                val cal = java.util.Calendar.getInstance()
                                android.app.DatePickerDialog(
                                    context,
                                    { _, y, m, d ->
                                        dateIso = java.lang.String.format(java.util.Locale.US, "%04d-%02d-%02d", y, m + 1, d)
                                    },
                                    cal.get(java.util.Calendar.YEAR),
                                    cal.get(java.util.Calendar.MONTH),
                                    cal.get(java.util.Calendar.DAY_OF_MONTH),
                                ).show()
                            }
                            .padding(2.dp),
                    ) {
                        GlyphIcon(MenuGlyph.Poll, tint = theme.inkSoft)
                        Text(
                            dateIso.ifBlank { "Pick a date" },
                            style = ArtaTypography.bodyMedium,
                            color = if (dateIso.isBlank()) theme.inkSoft else theme.ink,
                        )
                    }
                    Text("Title", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    BasicTextField(
                        value = dateTitle,
                        onValueChange = { dateTitle = it },
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    )
                }
                else -> {
                    Text("URL", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    BasicTextField(
                        value = articleUrl,
                        onValueChange = { articleUrl = it },
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    )
                    Text("Title", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    BasicTextField(
                        value = articleTitle,
                        onValueChange = { articleTitle = it },
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    )
                    Text("Description", style = ArtaTypography.labelSmall, color = theme.inkSoft)
                    BasicTextField(
                        value = articleDesc,
                        onValueChange = { articleDesc = it },
                        singleLine = true,
                        textStyle = ArtaTypography.bodyMedium.copy(color = theme.ink),
                        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
                    )
                }
            }
            Row(
                horizontalArrangement = Arrangement.End,
                modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
            ) {
                Text(
                    "Cancel",
                    style = ArtaTypography.bodyMedium,
                    color = theme.inkSoft,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { onDismiss() }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                )
                Text(
                    "Send",
                    style = ArtaTypography.bodyMedium,
                    color = accent,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { submit() }
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                )
            }
        }
    }
}

@Composable
internal fun CinemaStartDialog(
    cinemaState: CinemaState?,
    cinemaUrlInput: String,
    onUrlChange: (String) -> Unit,
    cinemaTitleInput: String,
    onTitleChange: (String) -> Unit,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onStopSession: () -> Unit,
    onStartSession: (url: String, title: String) -> Unit,
) {
    val isRunning = cinemaState?.active == true
    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text("Cinema Mode (Watch Together)", color = theme.ink, fontWeight = FontWeight.Bold)
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (isRunning) {
                    Text("Cinema mode is currently active in this space:", color = theme.inkSoft, fontSize = 13.sp)
                    Text("Title: " + (cinemaState?.title ?: ""), color = theme.ink, fontWeight = FontWeight.SemiBold)
                    Text("Stream URL: " + (cinemaState?.url ?: ""), color = accent, fontSize = 12.sp, maxLines = 2)
                } else {
                    Text(
                        "Enter a direct video stream URL (.mp4, .m3u8) to watch synchronously with everyone. Note: Web pages (YouTube, Aparat) are not raw video files.",
                        color = theme.inkSoft,
                        fontSize = 12.sp,
                    )
                    OutlinedTextField(
                        value = cinemaUrlInput,
                        onValueChange = onUrlChange,
                        label = { Text("Direct Video URL (.mp4, .m3u8)") },
                        placeholder = { Text("https://example.com/movie.mp4") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                    OutlinedTextField(
                        value = cinemaTitleInput,
                        onValueChange = onTitleChange,
                        label = { Text("Movie / Video Title") },
                        placeholder = { Text("Movie title...") },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                    )
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth().padding(top = 2.dp),
                    ) {
                        Text("Try Sample:", fontSize = 11.sp, color = theme.inkSoft)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(accent.copy(alpha = 0.15f))
                            .clickable {
                                onUrlChange("https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4")
                                onTitleChange("Big Buck Bunny (Sample Movie)")
                            }
                            .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(
                                "▶ MP4 Movie",
                                fontSize = 11.sp,
                                color = accent,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(theme.panel)
                                .border(1.dp, theme.hairline, RoundedCornerShape(8.dp))
                                .clickable {
                                    onUrlChange("https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8")
                                    onTitleChange("Live Test Stream (HLS)")
                                }
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(
                                "▶ HLS Stream",
                                fontSize = 11.sp,
                                color = theme.ink,
                                fontWeight = FontWeight.Medium,
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (isRunning) {
                TextButton(onClick = onStopSession) {
                    Text("End Cinema Session", color = Color(0xFFEF4444), fontWeight = FontWeight.Bold)
                }
            } else {
                TextButton(
                    enabled = cinemaUrlInput.trim().isNotEmpty(),
                    onClick = { onStartSession(cinemaUrlInput.trim(), cinemaTitleInput.trim()) },
                ) {
                    Text("Start Synchronized Stream", color = accent, fontWeight = FontWeight.Bold)
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel", color = theme.inkSoft)
            }
        },
    )
}

@Composable
internal fun ChatSkeleton() {
    val shimmer = rememberShimmerBrush()
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .width(140.dp)
                .height(38.dp)
                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomEnd = 16.dp, bottomStart = 4.dp))
                .background(shimmer),
        )
        Box(
            modifier = Modifier
                .width(230.dp)
                .height(54.dp)
                .clip(RoundedCornerShape(topStart = 4.dp, topEnd = 16.dp, bottomEnd = 16.dp, bottomStart = 16.dp))
                .background(shimmer),
        )
        Box(
            modifier = Modifier
                .align(Alignment.End)
                .width(160.dp)
                .height(38.dp)
                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomStart = 16.dp, bottomEnd = 4.dp))
                .background(shimmer),
        )
        Box(
            modifier = Modifier
                .width(190.dp)
                .height(130.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(shimmer),
        )
        Box(
            modifier = Modifier
                .align(Alignment.End)
                .width(110.dp)
                .height(36.dp)
                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 4.dp, bottomStart = 16.dp, bottomEnd = 16.dp))
                .background(shimmer),
        )
        Box(
            modifier = Modifier
                .width(170.dp)
                .height(40.dp)
                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomEnd = 16.dp, bottomStart = 4.dp))
                .background(shimmer),
        )
        Box(
            modifier = Modifier
                .align(Alignment.End)
                .width(200.dp)
                .height(44.dp)
                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp, bottomStart = 16.dp, bottomEnd = 16.dp))
                .background(shimmer),
        )
    }
}
