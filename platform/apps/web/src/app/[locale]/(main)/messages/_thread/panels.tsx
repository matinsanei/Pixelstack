/* Right-side panels: emoji/sticker/GIF symbol menu + profile pane. */
"use client";
import React, { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import useSwipeToDismiss from "@/shared/hooks/useSwipeToDismiss";
import { NO_INPUT_RING } from "../tg-ui";
import { EMOJI_CATEGORIES, getRecentEmojis, pushRecentEmoji } from "@/features/social/emoji";
import { EmojiImg } from "@/features/social/emoji-img";
import { useBlockedUsernamesQuery, useBlockMutation, useClearHistoryMutation, useMuteMutation, useProfileQuery } from "@/features/social/queries";
import { useQueryClient } from "@tanstack/react-query";
import { socialKeys } from "@/features/social/queries";
import { Avatar, SmileIcon, ImageIcon } from "./icons";
import { VerifiedBadge } from "@/features/social/VerifiedBadge";
import { WALLPAPER_COLORS, WALLPAPER_PATTERNS, type Wallpaper } from "./wallpaper";
import { ANIMATED_GIFS } from "./emoji-art";
import { StickerGrid } from "./stickers";
import type { ThreadPage } from "@/features/social/types";

export function SidePanel({ tab, onTabChange, onPickEmoji, onSendSticker, onSendGif, onClose, open }: {
  tab: "emoji" | "stickers" | "gifs";
  onTabChange: (t: "emoji" | "stickers" | "gifs") => void;
  onPickEmoji: (e: string) => void;
  onSendSticker: (slug: string) => void;
  onSendGif: (url: string) => void;
  onClose: () => void;
  open: boolean;
}) {
  const panelRef = useRef<HTMLElement>(null);
  // Mobile-only: drag the sheet down by its grabber to close it.
  useSwipeToDismiss(panelRef, { onDismiss: onClose, disabled: !open });

  const [q, setQ] = useState("");
  const [recents, setRecents] = useState<string[]>(() => getRecentEmojis());

  useEffect(() => {
    const onTab = (e: Event) => {
      const t = (e as CustomEvent<{ tab: "emoji" | "stickers" | "gifs" }>).detail?.tab;
      if (t) onTabChange(t);
    };
    window.addEventListener("artemify:symbol-tab", onTab);
    return () => window.removeEventListener("artemify:symbol-tab", onTab);
  }, [onTabChange]);

  const pick = (emoji: string) => {
    pushRecentEmoji(emoji);
    setRecents(getRecentEmojis());
    onPickEmoji(emoji);
  };

  const query = q.trim().toLowerCase();
  const cats = EMOJI_CATEGORIES.map((c) => ({
    ...c,
    emojis: query ? c.emojis.filter((e) => e.includes(query) || c.label.toLowerCase().includes(query)) : c.emojis,
  })).filter((c) => c.emojis.length > 0);

  const jump = (id: string) => {
    document.getElementById(`tg-emoji-${id}`)?.scrollIntoView({ behavior: "auto", block: "start" });
  };

  const foot = (
    id: "emoji" | "stickers" | "gifs",
    label: string,
    icon: React.ReactNode,
  ) => (
    <button
      key={id}
      role="tab"
      aria-selected={tab === id}
      title={label}
      aria-label={label}
      onClick={() => onTabChange(id)}
      className={`symbol-tab-button${tab === id ? " activated" : ""}`}
    >
      {icon}
    </button>
  );

  return (
    <aside ref={panelRef} className={`SymbolMenu mobile-sheet relative z-[1] min-h-0 flex-col${open ? "" : " closed"}`}>
      <div className="sheet-grabber" aria-hidden="true" />
      <div className="SymbolMenu-head">
        {tab === "emoji" ? (
          <div className="search-box">
            <Icon name="Search" size={16} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search emoji" style={NO_INPUT_RING} />
          </div>
        ) : (
          <span className="flex-1 px-2 text-sm font-semibold" style={{ color: "var(--color-text)" }}>
            {tab === "stickers" ? "Stickers" : "GIFs"}
          </span>
        )}
        <button onClick={onClose} aria-label="Close panel" title="Close (Esc)" className="panel-close">
          <Icon name="Close" size={18} />
        </button>
      </div>
      <div className="EmojiPicker-main" key={tab}>
        {tab === "emoji" && (
          <>
            {!query && recents.length > 0 && (
              <section>
                <p className="EmojiCategory-title">Recent</p>
                <div className="EmojiCategory-grid">
                  {recents.map((e) => (
                    <button key={`r-${e}`} onClick={() => pick(e)}><EmojiImg emoji={e} size="1.875rem" /></button>
                  ))}
                </div>
              </section>
            )}
            {cats.map((c) => (
              <section key={c.id} id={`tg-emoji-${c.id}`}>
                <p className="EmojiCategory-title">{c.label}</p>
                <div className="EmojiCategory-grid">
                  {c.emojis.map((e) => (
                    <button key={`${c.id}-${e}`} onClick={() => pick(e)}><EmojiImg emoji={e} size="1.875rem" /></button>
                  ))}
                </div>
              </section>
            ))}
            {cats.length === 0 && (
              <p className="p-6 text-center text-sm" style={{ color: "var(--color-text-secondary)" }}>No emoji found.</p>
            )}
          </>
        )}
        {tab === "stickers" && <StickerGrid onSend={onSendSticker} />}
        {tab === "gifs" && (
          <div className="StickerGrid">
            {ANIMATED_GIFS.map((g) => (
              <button key={g.file} onClick={() => onSendGif(`/emoji/animated/${g.file}`)} title={`${g.label} ${g.emoji}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/emoji/animated/${g.file}`} alt={g.label} loading="lazy" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
      {tab === "emoji" && (
        <div className="SymbolMenu-catbar">
          {EMOJI_CATEGORIES.map((c) => (
            <button key={c.id} onClick={() => jump(c.id)} title={c.label} className="symbol-set-button">
              {c.icon}
            </button>
          ))}
        </div>
      )}
      <div className="SymbolMenu-footer" role="tablist" aria-label="Emoji, stickers, GIFs">
        {foot("emoji", "Emoji", <SmileIcon size={22} />)}
        {foot("stickers", "Stickers", <Icon name="Gift" size={22} />)}
        {foot(
          "gifs",
          "GIFs",
          <span className="text-[11px] font-extrabold tracking-wide">GIF</span>,
        )}
      </div>
    </aside>
  );
}

// ── right profile pane (Profile.tsx parity: info + shared media + settings) ──

export function ProfilePane({ username, displayName, avatarUrl, wallpaper, onWallpaper, onClose, open }: {
  username: string;
  displayName: string;
  avatarUrl: string;
  wallpaper: Wallpaper;
  onWallpaper: (w: Wallpaper) => void;
  onClose: () => void;
  open: boolean;
}) {
  const panelRef = useRef<HTMLElement>(null);
  // Mobile-only: drag the sheet down by its grabber to close it.
  useSwipeToDismiss(panelRef, { onDismiss: onClose, disabled: !open });

  const { data: profile, isLoading: profileLoading } = useProfileQuery(username);
  const qc = useQueryClient();
  const muteMutation = useMuteMutation(username);
  const blockMutation = useBlockMutation(username);
  const clearHistoryMutation = useClearHistoryMutation(username);
  const { data: serverBlockedNames } = useBlockedUsernamesQuery();
  const serverBlocked = serverBlockedNames?.includes(username) ?? false;
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(`dm-muted:${username}`) === "1";
    } catch {
      return false;
    }
  });
  const [showBg, setShowBg] = useState(false);

  const threadData = qc.getQueryData<{ pages: ThreadPage[] }>(socialKeys.thread(username));
  const sharedPhotos = (threadData?.pages ?? [])
    .flatMap((p) => p.messages)
    .filter((m) => m.url)
    .slice(-9)
    .reverse();

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      if (next) localStorage.setItem(`dm-muted:${username}`, "1");
      else localStorage.removeItem(`dm-muted:${username}`);
    } catch {
      /* ignore */
    }
    muteMutation.mutate(next);
  };

  const bio = (profile as { bio?: string } | undefined)?.bio ?? "";
  const verified = (profile as { verified?: boolean } | undefined)?.verified === true;

  return (
    <aside ref={panelRef} className={`ProfilePane mobile-sheet relative z-[1] flex min-h-0 flex-col${open ? "" : " closed"}`}>
      <div className="sheet-grabber" aria-hidden="true" />
      <div className="profile-head">
        <Avatar username={username} displayName={displayName} avatarUrl={avatarUrl} size="jumbo" />
        <p className="profile-name inline-flex items-center gap-1.5">
          <span className="truncate max-w-full">{displayName || username}</span>
          {verified && <VerifiedBadge size={15} />}
        </p>
        <p className="profile-status">last seen recently</p>
      </div>

      <div className="Island">
        <div className="info-row">
          <span className="row-icon"><Icon name="User" size={20} /></span>
          <span className="min-w-0">
            <span className="row-label block">@{username}</span>
            <span className="row-sub block">Username</span>
          </span>
        </div>
        {profileLoading && <div className="skel-row" aria-hidden="true" />}
        {!profileLoading && bio && (
          <div className="info-row">
            <span className="row-icon"><Icon name="Info" size={20} /></span>
            <span className="min-w-0">
              <span className="row-label block" dir="auto">{bio}</span>
              <span className="row-sub block">Bio</span>
            </span>
          </div>
        )}
        <button className="info-row w-full" onClick={toggleMute}>
          <span className="row-icon"><Icon name="Bell" size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="row-label block">Notifications</span>
            <span className="row-sub block">{muted ? "Muted" : "Enabled"}</span>
          </span>
        </button>
        <button
          className="info-row w-full"
          onClick={() => {
            if (serverBlocked) blockMutation.mutate(false);
            else if (window.confirm(`Block @${username}? They won't be able to message you.`)) blockMutation.mutate(true);
          }}
        >
          <span className="row-icon"><Icon name="Shield" size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="row-label block">{serverBlocked ? "Unblock user" : "Block user"}</span>
            <span className="row-sub block">{serverBlocked ? "They can message you again" : "They won't be able to message you"}</span>
          </span>
        </button>
        <button
          className="info-row w-full"
          onClick={() => {
            if (window.confirm("Clear entire chat history for both sides? This cannot be undone.")) {
              clearHistoryMutation.mutate();
              onClose();
            }
          }}
        >
          <span className="row-icon"><Icon name="Trash" size={20} /></span>
          <span className="min-w-0 flex-1">
            <span className="row-label block">Clear history</span>
            <span className="row-sub block">Delete all messages in this chat</span>
          </span>
        </button>
        <button className="info-row w-full" onClick={() => setShowBg((v) => !v)}>
          <span className="row-icon"><ImageIcon /></span>
          <span className="min-w-0 flex-1">
            <span className="row-label block">Chat background</span>
            <span className="row-sub block">Color and pattern</span>
          </span>
        </button>
        {showBg && (
          <div>
            <div className="BgSwatches">
              {WALLPAPER_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => onWallpaper({ ...wallpaper, color: c })}
                  className={wallpaper.color === c ? "active" : ""}
                  style={{ backgroundColor: c }}
                  aria-label={`Background ${c}`}
                />
              ))}
            </div>
            <div className="BgPatterns">
              {WALLPAPER_PATTERNS.map((p) => (
                <button
                  key={p}
                  onClick={() => onWallpaper({ ...wallpaper, pattern: p })}
                  className={wallpaper.pattern === p ? "active" : ""}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}
        <Link href={`/u/${username}`} className="info-row">
          <span className="row-icon"><Icon name="ArrowRight" size={20} /></span>
          <span className="row-label">Open full profile</span>
        </Link>
      </div>

      <p className="section-title">Shared photos</p>
      <div className="Island shared-island">
        {sharedPhotos.length === 0 ? (
          <p className="p-4 text-center text-sm" style={{ color: "var(--color-text-secondary)" }}>No shared photos yet.</p>
        ) : (
          <div className="shared-grid">
            {sharedPhotos.map((m) => (
              <a key={m.id} href={m.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.thumbUrl || m.url} alt="" loading="lazy" />
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="p-2">
        <button
          onClick={onClose}
          className="w-full rounded-xl py-2.5 text-sm font-semibold"
          style={{ background: "var(--color-background-secondary)", color: "var(--color-text)" }}
        >
          Close
        </button>
      </div>
    </aside>
  );
}
