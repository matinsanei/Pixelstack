/* In-chat search bar (match navigation + counter). */

"use client";

import type { RefObject } from "react";
import Icon from "@/shared/ui/AppIcon";
import { TgIconButton, NO_INPUT_RING } from "../tg-ui";

export function ThreadSearchBar({ value, query, matchIds, safeIdx, inputRef, onChange, onJump, onPrev, onNext, onClose }: {
  value: string;
  query: string;
  matchIds: string[];
  safeIdx: number;
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: (v: string) => void;
  onJump: (dir: 1 | -1) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <div className="relative z-[5] flex animate-[tg-drop-in_0.15s_ease-out] justify-center px-4 pt-2 max-sm:px-2">
      <div className="flex min-h-12 w-[calc(100%-2rem)] max-w-[47.5rem] items-center gap-1.5 rounded-3xl border border-tg-border bg-tg-bg py-1.5 pl-3.5 pr-2">
        <span className="flex shrink-0 text-tg-sub"><Icon name="Search" size={18} /></span>
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onJump(e.shiftKey ? -1 : 1);
            else if (e.key === "Escape") onClose();
          }}
          placeholder="Search in chat"
          aria-label="Search in chat"
          style={NO_INPUT_RING}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-tg-text outline-none placeholder:text-tg-sub"
        />
        {query && (
          <span className="whitespace-nowrap text-[13px] text-tg-sub">
            {matchIds.length ? `${safeIdx + 1} of ${matchIds.length}` : "No results"}
          </span>
        )}
        <TgIconButton label="Previous match" title="Previous (Shift+Enter)" onClick={onPrev}>
          <Icon name="ChevronUp" size={20} />
        </TgIconButton>
        <TgIconButton label="Next match" title="Next (Enter)" onClick={onNext}>
          <Icon name="ChevronDown" size={20} />
        </TgIconButton>
        <TgIconButton label="Close search" title="Close (Esc)" onClick={onClose}>
          <Icon name="Close" size={18} />
        </TgIconButton>
      </div>
    </div>
  );
}
