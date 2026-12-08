/* Thread composer: voice bar, edit/reply previews, format toolbar, attach
 * menu, file inputs, textarea, sticker/dice/emoji/send-mic buttons. */

"use client";

import { useEffect, useRef } from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { NO_INPUT_RING } from "../tg-ui";
import { MicIcon, DiceIcon, SmileIcon, ReplyIcon } from "./icons";
import { replyExcerpt } from "./emoji-art";
import { fmtElapsed, type VoiceState } from "./use-voice-engine";
import { AttachMenu } from "./sheets";
import type { SocialMessage } from "@/features/social/types";

export type TextSel = { start: number; end: number } | null;

export function Composer({ draft, editing, replyTo, sel, voice, voiceZone, voiceElapsed, attachOpen, inputRef, photoRef, docRef, musicRef, onDraft, onSelectRange, onComposerKey, onFocusComposer, onAttachOpen, onPhotoFiles, onDocFile, onMusicFile, onSendAsFile, onPoll, onChecklist, onDate, onArticle, onOpenStickers, onDice, onTogglePanel, onSubmit, onMicDown, onMicMove, onMicUp, onMicCancel, onCancelVoice, onFinishVoice, onCancelEdit, onCancelReply, onWrapQuote, onWrapSelection, onClearFormatting }: {
  draft: string;
  editing: SocialMessage | null;
  replyTo: SocialMessage | null;
  sel: TextSel;
  voice: VoiceState;
  voiceZone: "none" | "cancel" | "lock";
  voiceElapsed: number;
  attachOpen: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  photoRef: React.RefObject<HTMLInputElement | null>;
  docRef: React.RefObject<HTMLInputElement | null>;
  musicRef: React.RefObject<HTMLInputElement | null>;
  onDraft: (v: string) => void;
  onSelectRange: (sel: TextSel) => void;
  onComposerKey: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocusComposer: () => void;
  onAttachOpen: (open: boolean) => void;
  onPhotoFiles: (files: FileList | null) => void;
  onDocFile: (file: File | undefined) => void;
  onMusicFile: (file: File | undefined) => void;
  onSendAsFile?: (file: Blob & { name?: string }) => void;
  onPoll: () => void;
  onChecklist: () => void;
  onDate: () => void;
  onArticle: () => void;
  onOpenStickers: () => void;
  onDice: () => void;
  onTogglePanel: () => void;
  onSubmit: () => void;
  onMicDown: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onMicMove: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onMicUp: () => void;
  onMicCancel: () => void;
  onCancelVoice: () => void;
  onFinishVoice: () => void;
  onCancelEdit: () => void;
  onCancelReply: () => void;
  onWrapQuote: () => void;
  onWrapSelection: (marker: string) => void;
  onClearFormatting: () => void;
}) {
  const attachHoverTimer = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (attachHoverTimer.current !== null) window.clearTimeout(attachHoverTimer.current);
    };
  }, []);

  return (
    <div className="relative z-[5] px-4 pb-3 pt-2 max-sm:px-2">
      {voice ? (
        <div className="mx-auto flex max-w-[47.5rem] items-center gap-1 rounded-3xl border border-tg-border bg-tg-bg p-1">
          <button
            onPointerDown={(e) => e.preventDefault()}
            onClick={onCancelVoice}
            aria-label="Cancel recording"
            title="Cancel (Esc)"
            className={clsx(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover",
              voiceZone === "cancel" && "bg-[#ff595a] text-white",
            )}
          >
            <Icon name={voiceZone === "cancel" ? "Trash" : "Close"} size={20} />
          </button>
          <span className="h-3 w-3 shrink-0 rounded-full bg-[#ff595a]" aria-hidden="true" />
          <span className="shrink-0 text-base font-medium tabular-nums text-tg-text">{fmtElapsed(voiceElapsed)}</span>
          <span className="min-w-0 flex-1 truncate text-sm text-tg-sub">
            {voice.mode === "hold"
              ? voiceZone === "cancel"
                ? "Release to cancel"
                : voiceZone === "lock"
                  ? "Release to lock"
                  : "Slide left to cancel · up to lock · release to send"
              : "Recording… tap stop to send"}
          </span>
          <button
            onPointerDown={(e) => e.preventDefault()}
            onClick={onFinishVoice}
            aria-label="Stop and send the voice note"
            title="Stop and send"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[20px] bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black transition-transform duration-100 active:scale-90"
          >
            <Icon name="Check" size={20} />
          </button>
        </div>
      ) : (
      <div className="relative mx-auto flex max-w-[47.5rem] flex-wrap items-end gap-1 rounded-3xl border border-tg-border bg-tg-bg p-1">
      {attachOpen && (
        <AttachMenu
          onClose={() => onAttachOpen(false)}
          onPhoto={() => photoRef.current?.click()}
          onFile={() => docRef.current?.click()}
          onMusic={() => musicRef.current?.click()}
          onPoll={onPoll}
          onChecklist={onChecklist}
          onDate={onDate}
          onArticle={onArticle}
        />
      )}
      {editing && (
        <div className="mx-auto mb-1.5 flex w-full basis-full items-center gap-2.5 rounded-xl border border-tg-border bg-tg-bg py-[7px] pl-3 pr-2">
          <span className="flex shrink-0 text-tg-primary">
            <Icon name="Edit" size={20} />
          </span>
          <span className="min-w-0 flex-1 border-l-2 border-tg-primary pl-2">
            <span className="block text-sm font-medium text-tg-primary">Edit message</span>
            <span className="block truncate text-sm text-tg-sub" dir="auto">{editing.body}</span>
          </span>
          <button
            onPointerDown={(e) => e.preventDefault()}
            onClick={onCancelEdit}
            aria-label="Cancel editing"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover"
          >
            <Icon name="Close" size={18} />
          </button>
        </div>
      )}
      {!editing && replyTo && (
        <div className="tg-reply-preview mx-auto mb-1.5 basis-full">
          <span className="tg-reply-accent" aria-hidden />
          <span className="flex shrink-0 text-tg-primary">
            <ReplyIcon />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-medium leading-tight text-tg-primary">Reply</span>
            <span className="block truncate text-sm leading-snug text-tg-sub" dir="auto">{replyExcerpt(replyTo)}</span>
          </span>
          <button
            onPointerDown={(e) => e.preventDefault()}
            onClick={onCancelReply}
            aria-label="Cancel reply"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-tg-sub transition-colors hover:bg-tg-hover"
          >
            <Icon name="Close" size={18} />
          </button>
        </div>
      )}
      {sel && (
        <div role="toolbar" aria-label="Format selection" className="absolute bottom-[calc(100%+0.5rem)] left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full border border-tg-border bg-tg-bg p-1 shadow-[0_8px_30px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
          <button onPointerDown={(e) => e.preventDefault()} onClick={onWrapQuote} title="Quote" className="tg-fmt-btn"><Icon name="Quotes" size={18} /></button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => onWrapSelection("||")} title="Spoiler" className="tg-fmt-btn"><Icon name="EyeSlash" size={18} /></button>
          <span className="mx-0.5 h-5 w-px bg-tg-border" />
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => onWrapSelection("**")} title="Bold" className="tg-fmt-btn font-bold">B</button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => onWrapSelection("__")} title="Italic" className="tg-fmt-btn italic">I</button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => onWrapSelection("~~")} title="Strikethrough" className="tg-fmt-btn line-through">S</button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={() => onWrapSelection("`")} title="Monospace" className="tg-fmt-btn"><Icon name="Code" size={18} /></button>
          <span className="mx-0.5 h-5 w-px bg-tg-border" />
          <button onPointerDown={(e) => e.preventDefault()} onClick={onClearFormatting} title="Clear formatting" className="tg-fmt-btn"><Icon name="Eraser" size={18} /></button>
        </div>
      )}
      <button
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => onAttachOpen(!attachOpen)}
        onPointerEnter={() => {
          if (!window.matchMedia("(pointer: fine)").matches) return;
          if (attachHoverTimer.current !== null) window.clearTimeout(attachHoverTimer.current);
          attachHoverTimer.current = window.setTimeout(() => onAttachOpen(true), 300);
        }}
        onPointerLeave={() => {
          if (attachHoverTimer.current !== null) {
            window.clearTimeout(attachHoverTimer.current);
            attachHoverTimer.current = null;
          }
        }}
        aria-label="Attach"
        title="Attach"
        aria-expanded={attachOpen}
        data-attach-button
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tg-text transition-transform duration-100 hover:bg-tg-hover active:scale-90"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
        </svg>
      </button>
      <input
        ref={photoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => {
          onPhotoFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={docRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          onDocFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={musicRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          onMusicFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="min-w-0 flex-1 self-center">
        <textarea
          ref={inputRef}
          value={draft}
          rows={1}
          // Auto bidi: the first strong character of each paragraph picks
          // the direction (Persian → RTL, English → LTR), like Telegram.
          dir="auto"
          onChange={(e) => { onDraft(e.target.value); onSelectRange(null); }}
          onSelect={(e) => {
            const t = e.target as HTMLTextAreaElement;
            onSelectRange(t.selectionStart !== t.selectionEnd ? { start: t.selectionStart, end: t.selectionEnd } : null);
          }}
          onKeyDown={onComposerKey}
          onFocus={onFocusComposer}
          placeholder={editing ? "Edit message" : "Message"}
          style={{ ...NO_INPUT_RING, unicodeBidi: "plaintext" }}
          className="block max-h-40 w-full resize-none border-0 bg-transparent px-1 py-1.5 font-[inherit] text-base leading-6 text-tg-text outline-none placeholder:text-tg-sub"
        />
      </div>
      <button
        onPointerDown={(e) => e.preventDefault()}
        onClick={onOpenStickers}
        aria-label="Stickers and gifts"
        title="Stickers and gifts"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tg-text transition-transform duration-100 hover:bg-tg-hover active:scale-90"
      >
        <Icon name="Gift" size={24} />
      </button>
      <button
        onPointerDown={(e) => e.preventDefault()}
        onClick={onDice}
        aria-label="Roll the dice"
        title="Roll the dice"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tg-text transition-transform duration-100 hover:bg-tg-hover active:scale-90"
      >
        <DiceIcon />
      </button>
      <button
        onPointerDown={(e) => e.preventDefault()}
        onClick={onTogglePanel}
        aria-label="Emoji and stickers"
        title="Emoji and stickers"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tg-text transition-transform duration-100 hover:bg-tg-hover active:scale-90"
      >
        <SmileIcon />
      </button>
      {onSendAsFile && draft.trim().length > 2000 && !editing && (
        <div className="mx-3 mb-1 flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs text-amber-600 dark:text-amber-400">
          <Icon name="FileText" size={14} />
          <span className="flex-1">Text is longer than 2000 characters — tap to send it as a .txt file.</span>
          <button
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onSendAsFile(new Blob([draft], { type: "text/plain" }) as Blob & { name?: string })}
            className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-black active:scale-95"
          >
            Send as .txt
          </button>
        </div>
      )}
      {draft.trim() || editing ? (
        <button
          key="send"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onSubmit}
          aria-label={editing ? "Save edit" : "Send"}
          title={editing ? "Save (Enter)" : "Send (Enter)"}
          className="flex h-10 w-10 shrink-0 animate-[tg-menu-pop_0.15s_ease-out] items-center justify-center rounded-[20px] bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black transition-transform duration-100 active:scale-90"
        >
          <Icon name={editing ? "Check" : "Send"} size={20} />
        </button>
      ) : (
        <button
          key="mic"
          onPointerDown={(e) => { e.preventDefault(); onMicDown(e); }}
          onPointerMove={onMicMove}
          onPointerUp={onMicUp}
          onPointerCancel={onMicCancel}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Voice input. Tap to dictate, hold and release to dictate, slide left to cancel, up to lock."
          title="Voice input"
          className="flex h-10 w-10 shrink-0 animate-[tg-menu-pop_0.15s_ease-out] items-center justify-center rounded-[20px] bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black transition-transform duration-100 active:scale-90"
          style={{ touchAction: "none" }}
        >
          <MicIcon />
        </button>
      )}
    </div>
    )}
    </div>
  );
}
