/* Virtualized thread backlog: only the viewport window (+overscan) mounts,
 * so tens of thousands of messages scroll at 60fps with bounded memory.
 *
 * Design notes (enterprise constraints this preserves):
 * - Row DOM is byte-identical to the non-virtualized renderer (same classes,
 *   same ids, same grouping from absolute indices) — CSS and gestures
 *   (swipe-reply, hold-select, context menu) can't tell the difference.
 * - Row heights are measured (ResizeObserver, images resolve late) and cached
 *   per message id; unknown rows use a cheap estimate until measured.
 * - History prepends compensate scrollTop so content under the cursor never
 *   jumps; bottom-follow stays owned by ThreadView's glide effect.
 * - Jump targets (search hits, pins, reply quotes) may be unmounted: a
 *   jumpRequest forces the window around the target, then centers it.
 */

// ── Message list (memoized + virtualized) ───────────────────────────────────
// The backlog lives in its own component so that typing in the composer,
// the recording timer, selection changes, popovers, etc. never re-render or
// re-tokenize the whole history. Event handlers ride a stable ref, so the
// memo can compare plain data props only and still always call fresh logic.
"use client";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { EmojiImg } from "@/features/social/emoji-img";
import { MessageBody } from "@/features/social/message-body";
import { parseSpecialBody, isMetaReactionToken, PollBubble, ChecklistBubble, DateCard, ArticleCard, VoiceBubble, FileCard } from "@/features/social/chat-media";

// Songs (kind=audio) load their player lazily — the <audio> UI chunk is
// only fetched when a song bubble first appears in the thread.
const MusicPlayer = React.lazy(() =>
  import("./music-player").then((m) => ({ default: m.MusicPlayer })),
);
import { Meta, ReplyIcon } from "./icons";
import { GiftSticker, GIFT_RE, bigEmojiSegs, AnimEmoji } from "./emoji-art";
import { PhotoBubble } from "./chat-row";
import type { SocialMessage } from "@/features/social/types";

export type MessageListHandlers = {
  onOpenMenu: (x: number, y: number, m: SocialMessage) => void;
  onToggleSelect: (id: string) => void;
  onToggleReaction: (m: SocialMessage, emoji: string, x?: number, y?: number, btn?: HTMLElement | null) => void;
  onRetry: (m: SocialMessage) => void;
  onHoldSelect: (el: HTMLElement) => void;
  onClearPress: () => void;
  onReplyJump: (excerpt: string, id: string) => void;
  onLoadEarlier: () => void;
};

export type JumpRequest = { id: string; n: number };

// Height guess for never-measured rows (corrected on mount by RO).
const EST_H = 76;
// Render this much beyond the viewport on each side (images + fast flings).
const OVERSCAN_PX = 1200;
// Rows mounted on first paint when no scroll info exists yet (tail-first:
// opening a chat always lands on the newest message).
const TAIL_N = 60;

function findStart(offsets: number[], total: number, len: number, pos: number): number {
  let lo = 0;
  let hi = len;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const bottom = mid + 1 < len ? offsets[mid + 1]! : total;
    if (bottom <= pos) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function findEnd(offsets: number[], len: number, pos: number): number {
  let lo = 0;
  let hi = len;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid]! < pos) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export const MessageList = React.memo(function MessageList({
  messages,
  hitId,
  selecting,
  selected,
  enterIds,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  handlers,
  scrollerRef,
  jumpRequest,
  onJumpDone,
  onBottomStateChange,
}: {
  messages: SocialMessage[];
  hitId: string | null;
  selecting: boolean;
  selected: Set<string>;
  enterIds: Set<string>;
  isLoading: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  handlers: React.MutableRefObject<MessageListHandlers>;
  scrollerRef: React.RefObject<HTMLDivElement | null>;
  jumpRequest: JumpRequest | null;
  onJumpDone: () => void;
  // True bottom detection (see below): called whenever at-bottom truth changes.
  onBottomStateChange?: (atBottom: boolean) => void;
}) {
  const h = handlers.current;
  const len = messages.length;
  // Stable identity across the optimistic lifecycle: the temp bubble and its
  // acked server row share a clientId, so all per-row bookkeeping (heights,
  // enter animation, RO targets) keys on it — keying on id would lose state
  // on the ack swap and replay the entrance on the same bubble (send flicker).
  const keyOf = (m: SocialMessage) => (m.clientId || m.id);

  // ── measured heights (per message id, survives re-renders) ──
  const heightsRef = useRef(new Map<string, number>());
  const roRef = useRef<ResizeObserver | null>(null);
  const [, setMeasVersion] = useState(0);
  const onJumpDoneRef = useRef(onJumpDone);
  onJumpDoneRef.current = onJumpDone;
  const onBottomStateChangeRef = useRef(onBottomStateChange);
  onBottomStateChangeRef.current = onBottomStateChange;
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);
  const atBottomRef = useRef(true);

  // Offsets recomputed every render: O(n) arithmetic, no DOM reads.
  const offsets = new Array<number>(len);
  let acc = 0;
  for (let i = 0; i < len; i++) {
    offsets[i] = acc;
    acc += heightsRef.current.get(keyOf(messages[i]!)) ?? EST_H;
  }
  const total = acc;

  // ── render window [start, end) ──
  const [win, setWin] = useState<[number, number] | null>(null);
  const [jumpCenter, setJumpCenter] = useState<number | null>(null);
  let start: number;
  let end: number;
  if (jumpCenter != null) {
    start = Math.max(0, jumpCenter - 10);
    end = Math.min(len, jumpCenter + 11);
  } else if (win != null) {
    start = Math.max(0, Math.min(win[0], len));
    end = Math.max(start, Math.min(win[1], len));
  } else {
    start = Math.max(0, len - TAIL_N);
    end = len;
  }
  const topPad = start < len ? offsets[start]! : 0;
  const bottomPad = total - (end < len ? offsets[end]! : total);
  const visible = start < end ? messages.slice(start, end) : [];

  // Keep latest inputs reachable from listeners without re-subscribing.
  const liveRef = useRef({ messages, offsets, total, len });
  liveRef.current = { messages, offsets, total, len };

  // ── true bottom detection (IntersectionObserver sentinel) ──
  // scrollHeight arithmetic lies under virtualization (unmounted rows are
  // estimates, compounding thousands of px off on long histories), which
  // used to report "near bottom" mid-history and yank readers down with a
  // full-length smooth glide. A 1px sentinel pinned at the true end reports
  // ground truth regardless of estimates.
  useEffect(() => {
    const sc = scrollerRef.current;
    const sentinel = bottomSentinelRef.current;
    if (!sc || !sentinel || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const at = entries[0]?.isIntersecting ?? false;
        if (atBottomRef.current !== at) {
          atBottomRef.current = at;
          onBottomStateChangeRef.current?.(at);
        }
      },
      { root: sc, threshold: 0 },
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [scrollerRef]);

  // ── scroll + resize tracking: recompute the window only when it changes ──
  useEffect(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    let raf = 0;
    const update = (initial = false) => {
      raf = 0;
      const { messages: ms, offsets: off, total: tot, len: ln } = liveRef.current;
      if (initial && sc.scrollTop === 0 && ln > 0) {
        // First paint of a fresh chat: land at the bottom instantly so the
        // tail window is already correct (ThreadView's glide is the backstop).
        sc.scrollTop = sc.scrollHeight;
      }
      const top = sc.scrollTop;
      const vh = sc.clientHeight || 800;
      const s = findStart(off, tot, ln, top - OVERSCAN_PX);
      const e = findEnd(off, ln, top + vh + OVERSCAN_PX);
      void ms;
      setWin((prev) => (prev && prev[0] === s && prev[1] === e ? prev : [s, e]));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => update());
    };
    update(true);
    sc.addEventListener("scroll", onScroll, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(onScroll);
      ro.observe(sc);
    }
    return () => {
      cancelAnimationFrame(raf);
      sc.removeEventListener("scroll", onScroll);
      ro?.disconnect();
    };
  }, [scrollerRef]);

  // ── measure mounted rows (initial + late image growth) ──
  useLayoutEffect(() => {
    const sc = scrollerRef.current;
    if (!sc || typeof ResizeObserver === "undefined") return;
    if (!roRef.current) {
      roRef.current = new ResizeObserver((entries) => {
        let changed = false;
        for (const en of entries) {
          const id = (en.target as HTMLElement).dataset.mid;
          if (!id) continue;
          const hgt = Math.max(1, Math.round(en.contentRect.height));
          if (heightsRef.current.get(id) !== hgt) {
            heightsRef.current.set(id, hgt);
            changed = true;
          }
        }
        if (changed) setMeasVersion((v) => v + 1);
      });
    }
    const ro = roRef.current;
    const { messages: ms } = liveRef.current;
    for (let i = start; i < end; i++) {
      const el = sc.querySelector(`[data-mid="${CSS.escape(keyOf(ms[i]!))}"]`);
      if (el) ro.observe(el);
    }
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  // ── data-change window sync: first load, prepends, appends ──
  // The scroll listener alone can't do this: data often arrives with zero
  // scroll events (initial load, background polls), which used to leave a
  // stale empty window and render a blank chat until the user scrolled.
  const firstRef = useRef<string | null>(null);
  const prevLenRef = useRef(0);
  useLayoutEffect(() => {
    const sc = scrollerRef.current;
    const first = len ? messages[0]!.id : null;
    const prevLen = prevLenRef.current;
    if (prevLen === 0 && len > 0) {
      // First payload: drop any stale empty window so the tail default (and
      // the mount landing) applies instead of rendering blank.
      setWin(null);
    } else if (firstRef.current !== null && first !== firstRef.current && len > prevLen) {
      // History prepended above: shift the window with it and compensate
      // scrollTop by the added height so content under the cursor never moves.
      const d = len - prevLen;
      setWin((prev) => (prev ? [prev[0] + d, prev[1] + d] : prev));
      if (sc) {
        let added = 0;
        for (let i = 0; i < d; i++) added += heightsRef.current.get(keyOf(messages[i]!)) ?? EST_H;
        sc.scrollTop += added;
      }
    }
    firstRef.current = first;
    prevLenRef.current = len;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [len]);

  // ── jump requests: mount the target, then center it ──
  const handledNRef = useRef<number | null>(null);
  useEffect(() => {
    if (!jumpRequest || handledNRef.current === jumpRequest.n) return;
    handledNRef.current = jumpRequest.n;
    const idx = liveRef.current.messages.findIndex((m) => m.id === jumpRequest.id);
    if (idx < 0) {
      onJumpDoneRef.current();
      return;
    }
    setJumpCenter(idx);
  }, [jumpRequest, messages]);

  useLayoutEffect(() => {
    if (jumpCenter == null || !jumpRequest) return;
    const sc = scrollerRef.current;
    const { messages: ms } = liveRef.current;
    if (sc && ms[jumpCenter]) {
      let off = 0;
      for (let i = 0; i < jumpCenter; i++) off += heightsRef.current.get(keyOf(ms[i]!)) ?? EST_H;
      sc.scrollTop = Math.max(0, off - sc.clientHeight / 2);
    }
    const id = jumpRequest.id;
    requestAnimationFrame(() => {
      try {
        document.getElementById(`msg-${CSS.escape(id)}`)?.scrollIntoView({ behavior: "auto", block: "center" });
      } catch {
        /* ignore */
      }
      setJumpCenter(null);
      onJumpDoneRef.current();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpCenter]);

  const reactionRow = (m: SocialMessage, cls = "") => {
    // Poll votes ("q{i}") and checklist done-toggles ("k{i}") are the
    // special bubbles' own UI — never sticker pills.
    const visible = m.reactions?.filter((r) => !isMetaReactionToken(r.emoji)) ?? [];
    return !!visible.length && (
      <div className={`Reactions${cls}`}>
        {visible.map((r) => (
          <button
            key={r.emoji}
            onClick={(e) => h.onToggleReaction(m, r.emoji, e.clientX, e.clientY, e.currentTarget)}
            className={`message-reaction${r.chosen ? " chosen" : ""}`}
          >
            <EmojiImg emoji={r.emoji} />
            <span className="counter">{r.count}</span>
          </button>
        ))}
      </div>
    );
  };
  return (
    <div className="mx-auto flex w-full max-w-[47.5rem] flex-col px-4 pb-2 pt-4 max-sm:px-2 max-sm:pt-3">
      {isLoading && (
        <div className="my-2.5 flex justify-center"><span className="rounded-2xl bg-tg-hover px-2.5 py-1 text-sm text-tg-text">Loading…</span></div>
      )}
      {hasNextPage && !isLoading && (
        <div className="my-2.5 flex justify-center">
          <button
            onClick={() => h.onLoadEarlier()}
            disabled={isFetchingNextPage}
            className="rounded-2xl bg-tg-hover px-2.5 py-1 text-sm text-tg-text transition-transform duration-100 active:scale-95"
          >
            {isFetchingNextPage ? "Loading…" : "Load earlier"}
          </button>
        </div>
      )}
      {topPad > 0 && <div aria-hidden="true" style={{ height: topPad }} />}
      {visible.map((m, i) => {
        const idx = start + i;
        const mine = m.senderId === "me";
        const prev = messages[idx - 1];
        const next = messages[idx + 1];
        const first = !prev || prev.senderId !== m.senderId;
        const last = !next || next.senderId !== m.senderId;
        const groupCls = first && last ? "first-in-group last-in-group" : first ? "first-in-group" : last ? "last-in-group" : "mid-group";
        // Special bodies parse EVEN on media rows: songs (kind=audio) carry
        // url + ":audio:" — the old !m.url guard sent them to PhotoBubble.
        const sp = m.body.startsWith(":") ? parseSpecialBody(m.body) : null;
        const spKind = sp?.kind;
        const isVoice = !!m.url && (m.durationMs ?? 0) > 0 && !m.body.startsWith(":audio:");
        const gift = !m.url && !spKind && GIFT_RE.exec(m.body);
        const bigSegs = !m.url && !gift && m.status !== "failed" ? bigEmojiSegs(m.body) : [];
        const bigEmoji: 0 | 2 | 3 = bigSegs.length === 0 ? 0 : bigSegs.length === 1 ? 3 : 2;
        return (
          // Stable identity across the optimistic lifecycle: the temp bubble
          // and its acked server row share a clientId, so React reuses the
          // SAME dom node (props patch in place) instead of unmounting +
          // remounting with replayed animations. No clientId → server uuid.
          <React.Fragment key={m.clientId ?? m.id}>
          <div
            id={`msg-${m.id}`}
            data-mid={keyOf(m)}
            className={`Message${mine ? " own" : ""} ${groupCls}${m.id === hitId ? " search-hit" : ""}${selecting && selected.has(m.id) ? " selected" : ""}${enterIds.has(keyOf(m)) ? " msg-enter" : ""}`}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!selecting) h.onOpenMenu(e.clientX, e.clientY, m);
            }}
            onClick={() => {
              if (!selecting) return;
              h.onToggleSelect(m.id);
            }}
          >
            <span
              aria-hidden="true"
              className={clsx(
                "shrink-0 self-center",
                selecting
                  ? "mr-2 flex h-6 w-6 items-center justify-center rounded-full border-2 text-white"
                  : "hidden",
                selecting && selected.has(m.id)
                  ? "border-[#ff6600] bg-[#ff6600]"
                  : "border-tg-sub",
              )}
            >
              {selecting && selected.has(m.id) && <Icon name="Check" size={14} />}
            </span>
            <div className="message-content-wrapper">
              <span className="swipe-reply-hint" aria-hidden="true"><ReplyIcon size={16} /></span>
              {gift ? (
                <>
                  <div className="StickerBubble">
                    <GiftSticker slug={gift[1]} />
                    <div className="StickerMeta"><Meta m={m} mine={mine} /></div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : isVoice ? (
                <>
                  <div className={`message-content text has-solid-background${last ? " has-appendix" : ""}`}>
                    <div className="content-inner">
                      <VoiceBubble m={m} mine={mine} />
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : spKind === "file" ? (
                <>
                  <div className={`message-content text has-solid-background${last ? " has-appendix" : ""}`}>
                    <div className="content-inner">
                      <FileCard m={m} mine={mine} />
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : spKind === "audio" ? (
                <>
                  <div className={`message-content text has-solid-background${last ? " has-appendix" : ""}`}>
                    <div className="content-inner">
                      <React.Suspense
                        fallback={
                          <div className="flex w-56 items-center gap-2 rounded-2xl bg-tg-hover/50 p-3" aria-hidden="true">
                            <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-tg-hover" />
                            <span className="flex-1 space-y-1.5">
                              <span className="block h-3 w-3/4 animate-pulse rounded bg-tg-hover" />
                              <span className="block h-2 w-1/2 animate-pulse rounded bg-tg-hover" />
                            </span>
                          </div>
                        }
                      >
                        <MusicPlayer m={m} mine={mine} />
                      </React.Suspense>
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : spKind === "poll" && m.status !== "failed" ? (
                <>
                  <div className={`message-content${last ? " has-appendix" : ""}`} style={{ boxShadow: "none" }}>
                    <div className="content-inner">
                      <PollBubble
                        m={m}
                        onVote={(i) => {
                          const h2 = handlers.current;
                          h2.onToggleReaction(m, `q${i}`);
                        }}
                      />
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : spKind === "checklist" && m.status !== "failed" ? (
                <>
                  <div className={`message-content${last ? " has-appendix" : ""}`} style={{ boxShadow: "none" }}>
                    <div className="content-inner">
                      <ChecklistBubble
                        m={m}
                        onToggleItem={(i) => {
                          const h2 = handlers.current;
                          h2.onToggleReaction(m, `k${i}`);
                        }}
                      />
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : spKind === "date" && m.status !== "failed" ? (
                <>
                  <div className={`message-content${last ? " has-appendix" : ""}`} style={{ boxShadow: "none" }}>
                    <div className="content-inner">
                      <DateCard m={m} />
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : spKind === "article" && m.status !== "failed" ? (
                <>
                  <div className={`message-content${last ? " has-appendix" : ""}`} style={{ boxShadow: "none" }}>
                    <div className="content-inner">
                      <ArticleCard m={m} />
                      <Meta m={m} mine={mine} />
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : m.url ? (
                <PhotoBubble m={m} mine={mine} last={last} reactions={reactionRow(m, m.body ? "" : " on-media")} onReplyJump={h.onReplyJump} />
              ) : bigEmoji ? (
                <>
                  <div className={`message-content emoji-only${last ? " has-appendix" : ""}`}>
                    <div className="content-inner">
                      <div className={`emoji-big emoji-size-${bigEmoji}`} dir="auto">{bigSegs.map((s, i) => <AnimEmoji key={i} ch={s} seed={m.id} />)}</div>
                      <div className="StickerMeta"><Meta m={m} mine={mine} /></div>
                    </div>
                  </div>
                  {reactionRow(m)}
                </>
              ) : (
                <div className={`message-content text has-solid-background${last ? " has-appendix" : ""}`}>
                  <div className="content-inner">
                    <div
                      className="text-content"
                      dir="auto"
                      onTouchStart={(e) => h.onHoldSelect(e.currentTarget)}
                      onTouchMove={h.onClearPress}
                      onTouchEnd={h.onClearPress}
                      onTouchCancel={h.onClearPress}
                      onDoubleClick={(e) => h.onToggleReaction(m, "❤️", e.clientX, e.clientY)}
                    >
                      {m.status === "failed" ? (
                        <button onClick={() => h.onRetry(m)} className="font-bold text-red-400 hover:underline">
                          Failed — retry
                        </button>
                      ) : (
                        <>
                          <MessageBody text={m.body} messageId={m.id} onReplyJump={h.onReplyJump} />
                          <Meta m={m} mine={mine} />
                        </>
                      )}
                    </div>
                    {reactionRow(m)}
                  </div>
                </div>
              )}
            </div>
          </div>
          </React.Fragment>
        );
      })}
      {bottomPad > 0 && <div aria-hidden="true" style={{ height: bottomPad }} />}
      {!isLoading && messages.length === 0 && (
        <div className="my-2.5 flex justify-center"><span className="rounded-2xl bg-tg-hover px-2.5 py-1 text-sm text-tg-text">No messages yet. Say hi.</span></div>
      )}
      <div />
      <div ref={bottomSentinelRef} aria-hidden="true" style={{ height: 1 }} />
    </div>
  );
});
