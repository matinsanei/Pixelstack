package cloud.artemify.mobile.ui

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import cloud.artemify.mobile.ui.ArtaIcons
import cloud.artemify.mobile.ui.ArtaTypography
import cloud.artemify.mobile.ui.ChatUiTheme
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext

/**
 * Enterprise Voice Stage & Live Stream sheet.
 * Features live animated speaking rings, speaker stage, audience roster,
 * mic mute/unmute, deafen/speaker toggles, hand-raise, and disconnect controls.
 * Clean, vector-glyph based UI without emojis.
 */
@Composable
internal fun VoiceStageSheet(
    roomKey: String,
    roomTitle: String,
    parentSpaceTitle: String,
    members: List<RtFrame.VoiceMemberView>,
    isJoined: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    onDismiss: () -> Unit,
    onJoinVoice: () -> Unit,
    onLeaveVoice: () -> Unit,
    onOpenTextChat: () -> Unit,
) {
    val context = LocalContext.current
    var isMuted by remember { mutableStateOf(false) }
    var isDeafened by remember { mutableStateOf(false) }
    var handRaised by remember { mutableStateOf(false) }
    var localJoined by remember(roomKey) { mutableStateOf(isJoined) }
    var localSpeaking by remember { mutableStateOf(false) }

    LaunchedEffect(isJoined) {
        if (isJoined) localJoined = true
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            localJoined = true
            onJoinVoice()
        } else {
            Toast.makeText(context, "Microphone permission is required for voice stage", Toast.LENGTH_SHORT).show()
        }
    }

    val connectToVoice: () -> Unit = {
        val hasMicPermission = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED

        if (!hasMicPermission) {
            permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        } else {
            localJoined = true
            onJoinVoice()
        }
    }

    // Live local microphone audio activity monitor
    LaunchedEffect(localJoined, isMuted) {
        if (!localJoined || isMuted) {
            localSpeaking = false
            return@LaunchedEffect
        }
        val hasPerm = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO,
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasPerm) return@LaunchedEffect

        withContext(Dispatchers.IO) {
            val minBuf = AudioRecord.getMinBufferSize(
                16000,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
            )
            if (minBuf <= 0) return@withContext
            var recorder: AudioRecord? = null
            try {
                recorder = AudioRecord(
                    MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                    16000,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    minBuf,
                )
                recorder.startRecording()
                val buffer = ShortArray(minBuf)
                while (isActive) {
                    val read = recorder.read(buffer, 0, buffer.size)
                    if (read > 0) {
                        var sum = 0.0
                        for (i in 0 until read) sum += (buffer[i].toDouble() * buffer[i])
                        val rms = Math.sqrt(sum / read)
                        val speakingNow = rms > 1100.0
                        withContext(Dispatchers.Main) {
                            localSpeaking = speakingNow
                        }
                    }
                    delay(120)
                }
            } catch (_: Exception) {
            } finally {
                runCatching {
                    recorder?.stop()
                    recorder?.release()
                }
            }
        }
    }

    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
    val pulseScale by infiniteTransition.animateFloat(
        initialValue = 1f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(
            animation = tween(850, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulseScale",
    )

    val effectivelyJoined = localJoined || isJoined

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.96f)
                .fillMaxHeight(0.90f)
                .clip(RoundedCornerShape(28.dp)),
            color = theme.panel,
            border = androidx.compose.foundation.BorderStroke(1.dp, theme.hairline),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(20.dp),
            ) {
                // ── Top Bar ───────────────────────────────────────────────
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Column(Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(if (effectivelyJoined) Color(0xFF10B981) else Color(0xFFFF9100)),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                if (effectivelyJoined) "LIVE STAGE • CONNECTED" else "VOICE CHANNEL",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 0.8.sp,
                                color = if (effectivelyJoined) Color(0xFF10B981) else Color(0xFFFF9100),
                            )
                        }
                        Text(
                            roomTitle.ifBlank { "Voice Room" },
                            style = ArtaTypography.titleLarge,
                            color = theme.ink,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        if (parentSpaceTitle.isNotBlank()) {
                            Text(
                                parentSpaceTitle,
                                style = ArtaTypography.labelSmall,
                                color = theme.inkSoft,
                                maxLines = 1,
                            )
                        }
                    }

                    // Close Button
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(theme.hairline.copy(alpha = 0.5f))
                            .clickable(onClick = onDismiss),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.close,
                            contentDescription = "Close",
                            tint = theme.inkSoft,
                            modifier = Modifier.size(16.dp),
                        )
                    }
                }

                Spacer(Modifier.height(16.dp))

                // ── Speakers Stage Section ──────────────────────────────────
                val displayMembers = if (effectivelyJoined && members.none { it.user == "me" }) {
                    members + listOf(RtFrame.VoiceMemberView(user = "You", muted = isMuted, role = 2, speaking = localSpeaking))
                } else members

                Text(
                    "ON STAGE (${displayMembers.size})",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = theme.inkSoft,
                    letterSpacing = 0.7.sp,
                )

                Spacer(Modifier.height(10.dp))

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(20.dp))
                        .background(theme.hairline.copy(alpha = 0.2f))
                        .padding(12.dp),
                ) {
                    if (displayMembers.isEmpty()) {
                        Column(
                            modifier = Modifier.fillMaxSize(),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(72.dp)
                                    .clip(CircleShape)
                                    .background(accent.copy(alpha = 0.12f)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = ArtaIcons.volume,
                                    contentDescription = null,
                                    modifier = Modifier.size(36.dp),
                                    tint = accent,
                                )
                            }
                            Spacer(Modifier.height(14.dp))
                            Text(
                                "No one is on stage yet",
                                style = ArtaTypography.titleSmall,
                                color = theme.ink,
                            )
                            Spacer(Modifier.height(4.dp))
                            Text(
                                "Connect to be the first speaker",
                                style = ArtaTypography.bodySmall,
                                color = theme.inkSoft,
                            )
                        }
                    } else {
                        LazyVerticalGrid(
                            columns = GridCells.Fixed(2),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            items(displayMembers) { m ->
                                val speaking = if (m.user == "You") localSpeaking else m.speaking
                                val memberMuted = if (m.user == "You") isMuted else m.muted
                                Column(
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(theme.panel.copy(alpha = 0.92f))
                                        .border(
                                            if (speaking) 2.dp else 1.dp,
                                            if (speaking) Color(0xFF10B981) else theme.hairline,
                                            RoundedCornerShape(18.dp),
                                        )
                                        .padding(14.dp),
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        if (speaking) {
                                            Box(
                                                modifier = Modifier
                                                    .size(72.dp)
                                                    .scale(pulseScale)
                                                    .clip(CircleShape)
                                                    .background(Color(0xFF10B981).copy(alpha = 0.25f)),
                                            )
                                        }
                                        Box(
                                            contentAlignment = Alignment.Center,
                                            modifier = Modifier
                                                .size(62.dp)
                                                .clip(CircleShape)
                                                .background(accent.copy(alpha = 0.2f))
                                                .border(
                                                    2.dp,
                                                    if (speaking) Color(0xFF10B981) else Color.Transparent,
                                                    CircleShape,
                                                ),
                                        ) {
                                            val initial = m.user.take(1).let { if (it.isEmpty()) "?" else it.uppercase() }
                                            Text(
                                                initial,
                                                style = ArtaTypography.titleMedium,
                                                fontWeight = FontWeight.Bold,
                                                color = accent,
                                            )
                                        }
                                        if (memberMuted) {
                                            Box(
                                                contentAlignment = Alignment.Center,
                                                modifier = Modifier
                                                    .align(Alignment.BottomEnd)
                                                    .size(22.dp)
                                                    .clip(CircleShape)
                                                    .background(Color(0xFFEF4444)),
                                            ) {
                                                Icon(
                                                    imageVector = ArtaIcons.micOff,
                                                    contentDescription = "Muted",
                                                    tint = Color.White,
                                                    modifier = Modifier.size(12.dp),
                                                )
                                            }
                                        }
                                    }

                                    Spacer(Modifier.height(8.dp))

                                    Text(
                                        m.user,
                                        style = ArtaTypography.labelLarge,
                                        color = theme.ink,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        if (speaking) "Speaking…" else if (memberMuted) "Muted" else "Listening",
                                        style = ArtaTypography.labelSmall,
                                        color = if (speaking) Color(0xFF10B981) else theme.inkSoft,
                                    )
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // ── Secondary Actions (Text chat & Raise Hand) ─────────────
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(onClick = onOpenTextChat)
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                    ) {
                        Icon(
                            imageVector = ArtaIcons.messageCircle,
                            contentDescription = null,
                            tint = accent,
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(Modifier.width(6.dp))
                        Text("Open Chat", color = accent, style = ArtaTypography.labelMedium)
                    }

                    if (effectivelyJoined) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(20.dp))
                                .background(if (handRaised) accent.copy(alpha = 0.2f) else theme.hairline.copy(alpha = 0.4f))
                                .clickable {
                                    handRaised = !handRaised
                                    Toast.makeText(
                                        context,
                                        if (handRaised) "Hand raised" else "Hand lowered",
                                        Toast.LENGTH_SHORT,
                                    ).show()
                                }
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                        ) {
                            Icon(
                                imageVector = ArtaIcons.hand,
                                contentDescription = null,
                                tint = if (handRaised) accent else theme.ink,
                                modifier = Modifier.size(15.dp),
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                if (handRaised) "Hand Raised" else "Raise Hand",
                                fontSize = 12.sp,
                                color = if (handRaised) accent else theme.ink,
                                fontWeight = FontWeight.Medium,
                            )
                        }
                    }
                }

                Spacer(Modifier.height(14.dp))

                // ── Controls Bottom Bar ─────────────────────────────────────
                if (!effectivelyJoined) {
                    Button(
                        onClick = connectToVoice,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF10B981)),
                        shape = RoundedCornerShape(18.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                imageVector = ArtaIcons.volume,
                                contentDescription = null,
                                tint = Color.White,
                                modifier = Modifier.size(20.dp),
                            )
                            Spacer(Modifier.width(10.dp))
                            Text(
                                "Connect to Voice Stage",
                                style = ArtaTypography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                            )
                        }
                    }
                } else {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(24.dp))
                            .background(theme.hairline.copy(alpha = 0.25f))
                            .padding(vertical = 10.dp, horizontal = 16.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        // Mic Mute / Unmute Button
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(54.dp)
                                .clip(CircleShape)
                                .background(if (isMuted) Color(0xFFEF4444) else theme.panel)
                                .border(1.dp, if (isMuted) Color(0xFFEF4444) else theme.hairline, CircleShape)
                                .clickable {
                                    isMuted = !isMuted
                                    RtClient.pushVoiceState(roomKey, isMuted, isDeafened)
                                },
                        ) {
                            Icon(
                                imageVector = if (isMuted) ArtaIcons.micOff else ArtaIcons.mic,
                                contentDescription = if (isMuted) "Unmute" else "Mute",
                                tint = if (isMuted) Color.White else theme.ink,
                                modifier = Modifier.size(22.dp),
                            )
                        }

                        // Deafen / Speaker Button
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(54.dp)
                                .clip(CircleShape)
                                .background(if (isDeafened) Color(0xFFEF4444) else theme.panel)
                                .border(1.dp, if (isDeafened) Color(0xFFEF4444) else theme.hairline, CircleShape)
                                .clickable {
                                    isDeafened = !isDeafened
                                },
                        ) {
                            Icon(
                                imageVector = if (isDeafened) ArtaIcons.volumeOff else ArtaIcons.volume,
                                contentDescription = if (isDeafened) "Undeafen" else "Deafen",
                                tint = if (isDeafened) Color.White else theme.ink,
                                modifier = Modifier.size(22.dp),
                            )
                        }

                        // Disconnect / Hang up Button
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(54.dp)
                                .clip(CircleShape)
                                .background(Color(0xFFEF4444))
                                .clickable {
                                    localJoined = false
                                    onLeaveVoice()
                                },
                        ) {
                            Icon(
                                imageVector = ArtaIcons.phoneHangup,
                                contentDescription = "Leave Voice",
                                tint = Color.White,
                                modifier = Modifier.size(24.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}
