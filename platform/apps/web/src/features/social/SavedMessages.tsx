'use client';

import React from 'react';
import Icon from '@/shared/ui/AppIcon';
import { useSavedMessagesQuery, useToggleMessageSaveMutation } from './queries';
import type { SavedChatMessage } from './social.api.service';

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function SavedRow({ m, onOpenChat }: { m: SavedChatMessage; onOpenChat: (username: string) => void }) {
  const unsave = useToggleMessageSaveMutation();
  return (
    <div className="flex items-start gap-2.5 rounded-xl px-3 py-2 hover:bg-tg-hover">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tg-accent/15 text-[15px] font-extrabold text-tg-accent">
        {(m.senderUsername || '?').slice(0, 1).toUpperCase()}
      </div>
      <button
        className="min-w-0 flex-1 text-left"
        onClick={() => onOpenChat(m.senderUsername)}
      >
        <div className="flex items-baseline gap-1.5">
          <span className="truncate text-[14px] font-bold text-tg-text">@{m.senderUsername}</span>
          <span className="shrink-0 text-[11px] text-tg-sub">{timeAgo(m.createdAt)}</span>
        </div>
        <p dir="auto" className="truncate text-[13px] text-tg-sub">
          {m.body || (m.url ? 'Photo' : m.durationMs > 0 ? 'Voice message' : 'Message')}
        </p>
      </button>
      <button
        onClick={() => unsave.mutate(m.id)}
        aria-label="Remove from Saved Messages"
        title="Remove"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover hover:text-tg-text"
      >
        <Icon name="Bookmark" size={17} weight="fill" />
      </button>
    </div>
  );
}

export function SavedMessagesView({ onBack, onOpenChat }: {
  onBack: () => void;
  onOpenChat: (username: string) => void;
}) {
  const { data, isLoading } = useSavedMessagesQuery(true);
  const saved = data ?? [];
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.08] px-3">
        <button
          onClick={onBack}
          aria-label="Back to chats"
          className="flex h-9 w-9 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover hover:text-tg-text"
        >
          <Icon name="ArrowLeft" size={19} />
        </button>
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tg-accent/15 text-tg-accent">
          <Icon name="Bookmark" size={17} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-tg-text">Saved Messages</p>
          <p className="text-[12px] text-tg-sub">{saved.length} saved</p>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        {isLoading && (
          <div className="space-y-2 px-3 py-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-14 rounded-xl" aria-hidden="true" />
            ))}
          </div>
        )}
        {!isLoading && saved.length === 0 && (
          <p className="px-3 py-10 text-center text-sm text-tg-sub">
            Nothing saved yet. Long-press any message → Save.
          </p>
        )}
        {saved.map((m) => (
          <SavedRow key={m.id} m={m} onOpenChat={onOpenChat} />
        ))}
      </div>
    </div>
  );
}
