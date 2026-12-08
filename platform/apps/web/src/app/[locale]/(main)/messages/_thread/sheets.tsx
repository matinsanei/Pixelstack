/* Thread-level overlays: forward picker sheet + composer attach menu. */
"use client";
import React from "react";
import Icon from "@/shared/ui/AppIcon";
import { TgMenuItem, TgPopup } from "../tg-ui";
import { Avatar, ImageIcon, FileDocIcon, MusicIcon, SelectIcon } from "./icons";
import type { SocialConversation } from "@/features/social/types";

// ── forward sheet (pick a chat, send a copy) ──

export function ForwardSheet({ convos, onPick, onClose }: {
  convos: SocialConversation[];
  onPick: (username: string) => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="fixed inset-0 z-[110] bg-black/50 animate-[tg-fade-in_0.15s_ease-out]" onClick={onClose} />
      <div role="dialog" aria-label="Forward to" className="fixed left-1/2 top-1/2 z-[120] flex max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 animate-[tg-pop-in_0.18s_cubic-bezier(.2,.8,.25,1)] flex-col overflow-hidden rounded-2xl bg-tg-bg text-tg-text shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        <p className="px-4 pb-1 pt-3.5 text-base font-semibold">Forward to…</p>
        <div className="overflow-y-auto px-2 pb-2 pt-1">
          {convos.length === 0 && (
            <p className="p-4 text-center text-sm text-tg-sub">No chats.</p>
          )}
          {convos.map((c) => (
            <button key={c.partnerUsername} className="flex w-full items-center gap-2.5 rounded-xl p-2 text-start transition-transform duration-100 hover:bg-tg-hover active:scale-[0.99]" onClick={() => onPick(c.partnerUsername)}>
              <Avatar username={c.partnerUsername} displayName={c.partnerDisplayName} avatarUrl={c.partnerAvatarUrl} size="small" />
              <span className="truncate text-[15px] font-medium">{c.partnerDisplayName || c.partnerUsername}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ── attachment menu (AttachMenu parity: popover above the composer) ──

export function AttachMenu({ onClose, onPhoto, onFile, onMusic, onPoll, onChecklist, onDate, onArticle }: {
  onClose: () => void;
  onPhoto: () => void;
  onFile: () => void;
  onMusic: () => void;
  onPoll: () => void;
  onChecklist: () => void;
  onDate: () => void;
  onArticle: () => void;
}) {
  const item = (icon: React.ReactNode, label: string, fn: () => void) => (
    <TgMenuItem key={label} icon={icon} onClick={() => { fn(); onClose(); }}>
      {label}
    </TgMenuItem>
  );
  return (
    <TgPopup label="Attach" className="absolute bottom-[calc(100%+0.5rem)] left-0 z-30 min-w-60 origin-bottom-left">
      {item(<ImageIcon />, "Photo or video", onPhoto)}
      {item(<FileDocIcon />, "Document", onFile)}
      {item(<MusicIcon />, "Music", onMusic)}
      {item(<Icon name="BarChart3" size={18} />, "Poll", onPoll)}
      {item(<SelectIcon />, "Checklist", onChecklist)}
      {item(<Icon name="Calendar" size={18} />, "Date", onDate)}
      {item(<Icon name="FileText" size={18} />, "Article", onArticle)}
    </TgPopup>
  );
}
