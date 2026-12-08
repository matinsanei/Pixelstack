package cloud.artemify.mobile.ui

import androidx.compose.runtime.Composable
import cloud.artemify.mobile.data.CinemaState
import cloud.artemify.mobile.data.RtClient
import cloud.artemify.mobile.data.RtFrame
import cloud.artemify.mobile.data.SocialMessage

/**
 * Top-level sheets and modal dialogs invoked conditionally in ChatScreen:
 * Forward message picker, full-screen space settings, voice stage, and cinema start dialog.
 */
@Composable
internal fun ChatOverlaysSheets(
    forwardTargetMessage: SocialMessage?,
    onDismissForward: () -> Unit,
    roomSenderNames: Map<String, String>,
    effectiveHeader: String,
    isRoom: Boolean,
    username: String,
    spaceSettingsOpen: Boolean,
    onCloseSpaceSettings: () -> Unit,
    spaceKind: String,
    spaceSlug: String,
    roomRole: String,
    activeVoiceStage: Boolean,
    onDismissVoiceStage: () -> Unit,
    roomName: String,
    parentRoomSlug: String,
    voiceRooms: Map<String, List<RtFrame.VoiceMemberView>>,
    showStartCinemaDialog: Boolean,
    onDismissCinemaDialog: () -> Unit,
    cinemaState: CinemaState?,
    cinemaUrlInput: String,
    onCinemaUrlChange: (String) -> Unit,
    cinemaTitleInput: String,
    onCinemaTitleChange: (String) -> Unit,
    onStopCinema: () -> Unit,
    onStartCinema: (url: String, title: String) -> Unit,
    theme: ChatUiTheme,
    arta: ArtaColors,
) {
    // Native-style forward picker dialog.
    forwardTargetMessage?.let { fwdMsg ->
        val author = if (fwdMsg.senderId == "me") "You" else (roomSenderNames[fwdMsg.senderUsername ?: ""] ?: fwdMsg.senderUsername ?: effectiveHeader)
        ForwardMessageDialog(
            message = fwdMsg,
            senderDisplayName = author,
            srcRoom = if (isRoom) username else null,
            theme = theme,
            accent = arta.accent,
            onDismiss = onDismissForward,
        )
    }

    // Native parity: full-screen space settings (groups/channels).
    if (isRoom && spaceSettingsOpen) {
        SpaceSettingsSheet(
            kind = spaceKind,
            slug = spaceSlug,
            role = roomRole,
            isDark = arta.isDark,
            accent = arta.accent,
            onClose = onCloseSpaceSettings,
        )
    }

    if (activeVoiceStage) {
        val voiceKey = if (username.startsWith("r:")) username else "$username-voice"
        val stageMembers = voiceRooms[voiceKey] ?: voiceRooms[username].orEmpty()
        val isJoined = stageMembers.isNotEmpty()
        VoiceStageSheet(
            roomKey = voiceKey,
            roomTitle = (roomName.ifEmpty { effectiveHeader }) + if (isRoom) " Stage" else " Call",
            parentSpaceTitle = if (username.startsWith("r:")) parentRoomSlug else effectiveHeader,
            members = stageMembers,
            isJoined = isJoined,
            theme = theme,
            accent = arta.accent,
            onDismiss = onDismissVoiceStage,
            onJoinVoice = { RtClient.joinVoice(voiceKey) },
            onLeaveVoice = { RtClient.leaveVoice(voiceKey) },
            onOpenTextChat = onDismissVoiceStage,
        )
    }

    if (showStartCinemaDialog) {
        CinemaStartDialog(
            cinemaState = cinemaState,
            cinemaUrlInput = cinemaUrlInput,
            onUrlChange = onCinemaUrlChange,
            cinemaTitleInput = cinemaTitleInput,
            onTitleChange = onCinemaTitleChange,
            theme = theme,
            accent = arta.accent,
            onDismiss = onDismissCinemaDialog,
            onStopSession = onStopCinema,
            onStartSession = onStartCinema,
        )
    }
}
