/* Conversation list row + photo message bubbles. */
"use client";
import React, { useRef, useState } from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { TgBadge, TypingLottie, tgChatRow } from "../tg-ui";
import { MessageBody } from "@/features/social/message-body";
import { SpoilerMediaDots } from "@/features/social/spoiler-fx";
import { Avatar, Ticks, Meta } from "./icons";
import { timeAgo } from "./format";
import { GIFT_RE } from "./emoji-art";
import type { SocialConversation, SocialMessage } from "@/features/social/types";

// ── chat row (left/main/Chat.tsx structure) ──

export { VerifiedBadge } from "@/features/social/VerifiedBadge";
import { VerifiedBadge as GlassBadge } from "@/features/social/VerifiedBadge";

export function isVerifiedConvo(c: SocialConversation): boolean {
  // Real platform verification (BFF-enriched inbox). Legacy cached pages
  // without the flag degrade to the old name-heuristic until they refresh.
  return c.partnerVerified != null ? !!c.partnerVerified : /verified|official|pixel|ghaem|finaco/i.test(`${c.partnerDisplayName} ${c.partnerUsername}`);
}

export function ConversationRow({ convo, active, onSelect, typing }: { convo: SocialConversation; active: boolean; onSelect: () => void; typing?: boolean }) {
  const draft = (() => {
    try {
      return localStorage.getItem(`dm-draft:${convo.partnerUsername}`) ?? "";
    } catch {
      return "";
    }
  })();
  const muted = (() => {
    try {
      return localStorage.getItem(`dm-muted:${convo.partnerUsername}`) === "1";
    } catch {
      return false;
    }
  })();
  const pinned = (() => {
    try {
      return !!localStorage.getItem(`dm-pin:${convo.partnerUsername}`);
    } catch {
      return false;
    }
  })();
  const metaColor = active ? "text-tg-text" : "text-tg-sub";
  const preview = typing
    ? <span className="inline-flex items-center gap-1 text-tg-accent"><TypingLottie size={16} /><span>typing…</span></span>
    : draft.trim()
      ? <><span className={clsx("font-medium", active ? "text-tg-text" : "text-tg-accent")}>Draft: </span>{draft.replace(/\s+/g, " ").slice(0, 60)}</>
      : (
        <>
          {convo.lastMine && <span className="text-tg-sub">You: </span>}
          {GIFT_RE.exec(convo.lastBody ?? "") ? "Sticker" : (convo.lastBody || "No messages yet")}
        </>
      );
  return (
    <div className="mb-0.5 last:mb-0">
      <button onClick={onSelect} className={tgChatRow(active)}>
        <span className="relative flex items-center self-stretch">
          <Avatar
            username={convo.partnerUsername}
            displayName={convo.partnerDisplayName}
            avatarUrl={convo.partnerAvatarUrl}
            size="large"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="flex items-baseline gap-1.5 leading-[1.375]">
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <h3 className="truncate text-base font-semibold">{convo.partnerDisplayName || convo.partnerUsername}</h3>
              {isVerifiedConvo(convo) && <GlassBadge size={15} />}
            </span>
            {muted && <span className={clsx("flex shrink-0", metaColor)} title="Muted"><Icon name="EyeSlash" size={14} /></span>}
            <span className={clsx("flex shrink-0 items-center gap-0.5 whitespace-nowrap text-xs", metaColor)}>
              {convo.lastMine && (
                <span className="inline-flex">
                  <Ticks read={!!convo.lastReadAt} />
                </span>
              )}
              {convo.lastAt ? timeAgo(convo.lastAt) : ""}
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-1.5">
            <span dir="auto" className={clsx("min-w-0 flex-1 truncate text-[15px]", metaColor)}>
              {preview}
            </span>
            {pinned && convo.unreadCount === 0 && (
              <span className="shrink-0 rounded-md bg-[rgba(255,102,0,0.12)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-tg-accent" title="Pinned">Pin</span>
            )}
            <TgBadge count={convo.unreadCount} muted={muted} inverted={active} />
          </span>
        </span>
      </button>
    </div>
  );
}

// ── photo message ──

export function PhotoBubble({ m, mine, last, reactions, onReplyJump }: { m: SocialMessage; mine: boolean; last: boolean; reactions?: React.ReactNode; onReplyJump?: (excerpt: string, messageId: string) => void }) {
  const [revealed, setRevealed] = useState(false);
  const [revealAt, setRevealAt] = useState<{ x: number; y: number } | null>(null);
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const hidden = !!m.spoiler && !revealed;
  const captioned = !!m.body;
  // Telegram iris-out: particle field parts in a circle from the tap point.
  const revealPhoto = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (revealAt) return;
    const box = anchorRef.current;
    if (!box) {
      setRevealed(true);
      return;
    }
    const rect = box.getBoundingClientRect();
    setRevealAt({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };
  const veil = (
    <span className="media-spoiler-veil" aria-hidden="true">
      <SpoilerMediaDots revealAt={revealAt} onDone={() => setRevealed(true)} />
    </span>
  );
  if (!captioned) {
    return (
      <div className="PhotoBubble">
        <a
          ref={anchorRef}
          href={m.url}
          target="_blank"
          rel="noreferrer"
          onClick={hidden ? revealPhoto : undefined}
          className="relative block overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.thumbUrl || m.url} alt="Photo" loading="lazy" className={`photo${hidden ? " media-spoiler-blur" : ""}`} />
          {hidden && veil}
        </a>
        <Meta m={m} mine={mine} overlay />
        {reactions}
      </div>
    );
  }
  return (
    <div className={`message-content media text has-solid-background${last ? " has-appendix" : ""}`}>
      <div className="content-inner">
        <div className="media-inner">
          <a
            ref={anchorRef}
            href={m.url}
            target="_blank"
            rel="noreferrer"
            onClick={hidden ? revealPhoto : undefined}
            className="relative block w-full overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.thumbUrl || m.url} alt="Photo" loading="lazy" className={hidden ? "media-spoiler-blur" : undefined} />
            {hidden && veil}
          </a>
        </div>
        <div className="text-content" dir="auto">
          <MessageBody text={m.body} messageId={m.id} onReplyJump={onReplyJump} />
          <Meta m={m} mine={mine} />
        </div>
        {reactions}
      </div>
    </div>
  );
}
