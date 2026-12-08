package cloud.artemify.mobile.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import cloud.artemify.mobile.data.SocialMessage

@Composable
internal fun BoxScope.ChatMessageAndMenuModals(
    attachOpen: Boolean,
    composerTopY: Float,
    onDismissAttach: () -> Unit,
    onPickPhoto: () -> Unit,
    onPickDoc: () -> Unit,
    onPickMusic: () -> Unit,
    onSelectFormKind: (String) -> Unit,
    formKind: String?,
    onDismissForm: () -> Unit,
    onSubmitForm: (String) -> Unit,
    menuFor: SocialMessage?,
    menuAnchorY: Float,
    rootHeight: Float,
    onDismissMenu: () -> Unit,
    onReact: (SocialMessage, String) -> Unit,
    onReply: (SocialMessage) -> Unit,
    onEdit: (SocialMessage) -> Unit,
    onDeleteRequest: (SocialMessage) -> Unit,
    onForward: (SocialMessage) -> Unit,
    onSelecting: () -> Unit,
    onTogglePin: (SocialMessage) -> Unit,
    onToggleSave: (SocialMessage) -> Unit,
    headerMenu: Boolean,
    onDismissHeaderMenu: () -> Unit,
    onOpenRtDebug: () -> Unit,
    onOpenCinema: () -> Unit,
    onOpenSpaceSettings: () -> Unit,
    onOpenProfile: () -> Unit,
    onToggleMute: () -> Unit,
    onToggleBlock: () -> Unit,
    onClearHistoryRequest: () -> Unit,
    confirmClear: Boolean,
    onDismissClear: () -> Unit,
    onConfirmClear: () -> Unit,
    confirmDelete: SocialMessage?,
    onDismissDelete: () -> Unit,
    onConfirmDelete: (SocialMessage) -> Unit,
    isRoom: Boolean,
    roomRole: String,
    pinned: String,
    rtcLive: Boolean,
    typing: Boolean,
    muted: Boolean,
    blocked: Boolean,
    theme: ChatUiTheme,
    accent: Color,
    context: Context,
) {
    // ── Attach menu: floating card riding above the composer ────────
    if (attachOpen) {
        ChatAttachMenu(
            composerTopY = composerTopY,
            theme = theme,
            onDismiss = onDismissAttach,
            onPickPhoto = onPickPhoto,
            onPickDoc = onPickDoc,
            onPickMusic = onPickMusic,
            onSelectFormKind = onSelectFormKind,
        )
    }

    // ── Composition forms: poll / checklist / date / article ─────────
    formKind?.let { kind ->
        CompositionFormModal(
            kind = kind,
            theme = theme,
            accent = accent,
            context = context,
            onDismiss = onDismissForm,
            onSubmit = onSubmitForm,
        )
    }

    // ── Overlays: message menu, header menu, confirmations ───────────
    menuFor?.let { target ->
        MessageMenuOverlay(
            target = target,
            theme = theme,
            accent = accent,
            isRoom = isRoom,
            canDeleteRoom = isRoom && (roomRole == "owner" || roomRole == "admin"),
            pinnedAlready = pinned.isNotEmpty() && pinnedPreview(pinned) == pinnedPreview(target.body),
            anchorY = menuAnchorY,
            rootHeight = rootHeight,
            onDismiss = onDismissMenu,
            onReact = {
                onReact(target, it)
                onDismissMenu()
            },
            onReply = {
                onReply(target)
                onDismissMenu()
            },
            onCopy = { label ->
                val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                clipboard.setPrimaryClip(
                    if (!target.url.isNullOrEmpty() && label == "Copy Image")
                        ClipData.newPlainText("image", target.url)
                    else
                        ClipData.newPlainText("message", target.body)
                )
                Toast.makeText(context, "Copied", Toast.LENGTH_SHORT).show()
                onDismissMenu()
            },
            onEdit = {
                onEdit(target)
                onDismissMenu()
            },
            onDelete = {
                onDeleteRequest(target)
                onDismissMenu()
            },
            onForward = {
                onForward(target)
                onDismissMenu()
            },
            onSelecting = {
                onSelecting()
                onDismissMenu()
            },
            onPin = {
                onTogglePin(target)
                onDismissMenu()
            },
            onSave = {
                onToggleSave(target)
                onDismissMenu()
            },
        )
    }

    if (headerMenu) {
        ChatHeaderDropdownMenu(
            theme = theme,
            isRoom = isRoom,
            rtcLive = rtcLive,
            typing = typing,
            muted = muted,
            blocked = blocked,
            onDismiss = onDismissHeaderMenu,
            onOpenRtDebug = onOpenRtDebug,
            onOpenCinema = onOpenCinema,
            onOpenSpaceSettings = onOpenSpaceSettings,
            onOpenProfile = onOpenProfile,
            onToggleMute = onToggleMute,
            onToggleBlock = onToggleBlock,
            onClearHistory = onClearHistoryRequest,
            modifier = Modifier.matchParentSize(),
        )
    }

    if (confirmClear) {
        ChatClearHistoryDialog(
            theme = theme,
            onDismiss = onDismissClear,
            onConfirm = onConfirmClear,
        )
    }

    confirmDelete?.let { doomed ->
        ChatDeleteMessageDialog(
            theme = theme,
            onDismiss = onDismissDelete,
            onConfirm = { onConfirmDelete(doomed) },
        )
    }
}
