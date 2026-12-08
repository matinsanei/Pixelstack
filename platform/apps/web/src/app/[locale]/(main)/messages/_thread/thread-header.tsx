/* Floating thread header pill (avatar, name/typing, search + more actions). */

"use client";

import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { TgIconButton, TgMenuItem, TgPopup } from "../tg-ui";
import { Avatar, MoreIcon } from "./icons";
import { TypingStatus } from "./typing-status";
import type { TypingEntry } from "./typing-status";

export function ThreadHeader({ username, displayName, avatarUrl, typing, typingEntry, searchActive, moreOpen, muted, serverBlocked, onBack, onOpenProfile, onOpenSearch, onToggleMore, onViewProfile, onToggleMute, onBlockToggle, onClearHistory, onCloseChat }: {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  typing: boolean;
  /* Status entry pulled from TypingSmooth (rt typing / sending action);
   * typing boolean controls the accent fallthrough studied below. */
  typingEntry?: TypingEntry | null;
  searchActive: boolean;
  moreOpen: boolean;
  muted: boolean;
  serverBlocked: boolean;
  onBack: () => void;
  onOpenProfile: () => void;
  onOpenSearch: () => void;
  onToggleMore: () => void;
  onViewProfile: () => void;
  onToggleMute: () => void;
  onBlockToggle: () => void;
  onClearHistory: () => void;
  onCloseChat: () => void;
}) {
  return (
    <div className="pointer-events-none relative z-[5] flex justify-center px-4 pt-4 max-sm:px-2 max-sm:pt-2">
      <div className="tg-thread-header pointer-events-auto flex h-12 w-[calc(100%-2rem)] max-w-[47.5rem] items-center gap-2.5 rounded-[2rem] border border-tg-border bg-tg-bg py-1 pl-1 pr-2">
        <button
          onClick={onBack}
          aria-label="Back to conversations"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tg-sub hover:bg-tg-hover lg:hidden"
        >
          <Icon name="ChevronLeft" size={20} weight="bold" />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button onClick={onOpenProfile} aria-label="Open chat profile" className="shrink-0 transition-transform duration-100 active:scale-90">
            <Avatar username={username} displayName={displayName} avatarUrl={avatarUrl} size="small" />
          </button>
          <button onClick={onOpenProfile} className="min-w-0 flex-1 text-left" title="Open chat profile">
            <span className="block truncate text-[18px] font-medium leading-tight text-tg-text">{displayName || username}</span>
            <span className={clsx("block truncate text-sm", typing || typingEntry ? "text-tg-accent" : "text-tg-sub")}>
              {typingEntry ? (
                <TypingStatus entry={typingEntry} />
              ) : typing ? (
                <TypingStatus entry={{ action: 0 }} />
              ) : (
                "last seen recently"
              )}
            </span>
          </button>
        </div>
        <span className="flex items-center gap-0.5">
          <TgIconButton
            label="Search in chat"
            active={searchActive}
            onClick={onOpenSearch}
          >
            <Icon name="Search" size={20} />
          </TgIconButton>
          <span className="relative">
            <TgIconButton label="More actions" onClick={onToggleMore}>
              <MoreIcon />
            </TgIconButton>
            {moreOpen && (
              <>
                <div className="fixed inset-0 z-[90]" onClick={onToggleMore} />
                <TgPopup label="More actions" className="absolute left-auto right-0 top-[calc(100%+0.5rem)] z-[100] w-52">
                  <TgMenuItem icon="User" onClick={onViewProfile}>
                    View profile
                  </TgMenuItem>
                  <TgMenuItem icon="Bell" onClick={onToggleMute}>
                    {muted ? "Unmute" : "Mute"}
                  </TgMenuItem>
                  <TgMenuItem icon="Shield" onClick={onBlockToggle}>
                    {serverBlocked ? "Unblock" : "Block"}
                  </TgMenuItem>
                  <TgMenuItem icon="Trash" onClick={onClearHistory}>
                    Clear history
                  </TgMenuItem>
                  <TgMenuItem icon="Close" onClick={onCloseChat}>
                    Close chat
                  </TgMenuItem>
                </TgPopup>
              </>
            )}
          </span>
        </span>
      </div>
    </div>
  );
}
