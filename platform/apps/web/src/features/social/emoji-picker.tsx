"use client";

/**
 * Compact emoji panel — categories + recents, instant open (no animation).
 * Inserts at the caller's cursor via onPick.
 */
import React, { useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { EMOJI_CATEGORIES, getRecentEmojis, pushRecentEmoji } from "./emoji";

export function EmojiPicker({ onPick, onClose, embedded }: { onPick: (emoji: string) => void; onClose: () => void; embedded?: boolean }) {
  const [tab, setTab] = useState<string>("recent");
  const recent = getRecentEmojis();
  const active =
    tab === "recent"
      ? recent
      : (EMOJI_CATEGORIES.find((c) => c.id === tab)?.emojis ?? []);

  const pick = (emoji: string) => {
    pushRecentEmoji(emoji);
    onPick(emoji);
  };

  return (
    <div className={embedded
      ? "flex min-h-0 flex-1 flex-col overflow-hidden"
      : "absolute bottom-full left-0 right-0 z-20 mb-2 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700 bg-[var(--color-surface-muted)] shadow-xl"
    }>
      <div className="flex items-center gap-1 overflow-x-auto border-b border-zinc-200 dark:border-zinc-700 px-2 py-1.5">
        <button
          onClick={() => setTab("recent")}
          title="Recent"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg ${
            tab === "recent" ? "bg-zinc-100 dark:bg-white/10" : ""
          }`}
        >
          🕒
        </button>
        {EMOJI_CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setTab(c.id)}
            title={c.label}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg ${
              tab === c.id ? "bg-zinc-100 dark:bg-white/10" : ""
            }`}
          >
            {c.icon}
          </button>
        ))}
        <button
          onClick={onClose}
          aria-label="Close emoji picker"
          className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/10"
        >
          <Icon name="X" size={14} weight="bold" />
        </button>
      </div>
      <div className={embedded
        ? "grid min-h-0 flex-1 grid-cols-8 content-start gap-0.5 overflow-y-auto p-2"
        : "grid max-h-56 grid-cols-8 gap-0.5 overflow-y-auto p-2"
      }>
        {active.length === 0 && (
          <p className="col-span-8 py-6 text-center text-[12px] text-zinc-400">
            No recent emojis yet.
          </p>
        )}
        {active.map((e) => (
          <button
            key={e}
            onClick={() => pick(e)}
            className="flex h-9 items-center justify-center rounded-lg text-[22px] hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
