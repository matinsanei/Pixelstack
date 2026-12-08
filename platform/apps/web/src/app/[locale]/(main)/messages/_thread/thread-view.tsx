/* Open conversation: history, gestures, composer, voice, search, pins. */
"use client";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import useSwipeToReply from "@/shared/hooks/useSwipeToReply";
import useIsMobile from "@/shared/hooks/useIsMobile";
import { TgIconButton, TgMenuItem, TgPopup, TgToast, TypingLottie, NO_INPUT_RING } from "../tg-ui";
import { MessageBody } from "@/features/social/message-body";
import { pushRecentEmoji } from "@/features/social/emoji";
import { useBlockedUsernamesQuery, useBlockMutation, useClearHistoryMutation, useMutedUsernamesQuery, useMuteMutation, useSendMessageMutation, useThreadQuery, useToggleMessageSaveMutation } from "@/features/social/queries";
import { deleteMessage, editMessage, pinThreadMessage, sendMessage, sendPhotoMessage, sendTyping, toggleMessageReaction, unpinThreadMessage, withSendRetries } from "@/features/social/social.api.service";
import { isPhotoCandidate, isPhotoTooBig, prepareChatPhoto } from "@/features/social/photo-pipeline";
import { rtClient } from "@/features/social/realtime-client";
// Per-thread (per-username) typing throttle at module scope: two mounted
// ThreadView instances for the same thread (guarded remount, slow unmount)
// used to each keep a 4s clock and emit duplicate REST/WS pings.
const lastTypingPingByUsername = new Map<string, number>();
const sendTypingOverWs = (to: string) => rtClient.sendTyping(to);
import { buildBurstAnimation } from "@/features/social/reaction-effect";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { socialKeys } from "@/features/social/queries";
import { useRecorder, ActionPulse, type VoiceResult } from "./use-recorder";
import { TYPING_ACTION } from "@/features/social/rt-proto";
import { encodeAudioBody, encodeFileBody } from "@/features/social/chat-media";
import { sendVoiceMessage } from "@/features/social/social.api.service";
import { PollModal, ChecklistModal, DateModal, ArticleModal } from "./composer-forms";
import { Avatar, SmileIcon, CopyIcon, MicIcon, DiceIcon, MoreIcon, ReplyIcon, LottieView } from "./icons";
import { GIFT_RE, replyExcerpt, reactBurst } from "./emoji-art";
import { MessageMenu } from "./message-menu";
import { ForwardSheet, AttachMenu } from "./sheets";
import { MessageList, type MessageListHandlers } from "./message-list";
import { useStableMessages } from "./use-stable-messages";
import { ThreadHeader } from "./thread-header";
import { ThreadSearchBar } from "./thread-search-bar";
import { PinnedBar } from "./pinned-bar";
import { MusicBar } from "./music-bar";
import { musicHub } from "./music-hub";
import { parseSpecialBody } from "@/features/social/chat-media";
import { Composer } from "./composer";
import type { Wallpaper } from "./wallpaper";
import type { MessageReaction, SocialConversation, SocialMessage, ThreadPage } from "@/features/social/types";

export function ThreadView({ username, displayName, avatarUrl, onBack, onSwipeBack, onTogglePanel, panelOpen, onClosePanel, onOpenStickers, convos, wallpaper, onOpenProfile }: {
  username: string;
  displayName: string;
  avatarUrl: string;
  onBack: () => void;
  onSwipeBack: () => void;
  onTogglePanel: () => void;
  panelOpen: boolean;
  onClosePanel: () => void;
  onOpenStickers: () => void;
  convos: SocialConversation[];
  wallpaper: Wallpaper;
  onOpenProfile: () => void;
}) {
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useThreadQuery(username);
  const send = useSendMessageMutation(username);
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const draftKey = `dm-draft:${username}`;
  const [draft, setDraft] = useState(() => {
    try {
      return localStorage.getItem(draftKey) ?? "";
    } catch {
      return "";
    }
  });
  const [editing, setEditing] = useState<SocialMessage | null>(null);
  const [replyTo, setReplyTo] = useState<SocialMessage | null>(null);
  const [forwardMsg, setForwardMsg] = useState<SocialMessage | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Local pin (server has no pin API; stored per chat like telegram's pinned).
  const [pinOverride, setPinOverride] = useState<string | null>(() => {
    try {
      return localStorage.getItem(`dm-pin:${username}`);
    } catch {
      return null;
    }
  });
  const [pinDismissed, setPinDismissed] = useState(() => {
    try {
      return localStorage.getItem(`dm-unpin:${username}`) === "1";
    } catch {
      return false;
    }
  });
  const [menu, setMenu] = useState<{ x: number; y: number; m: SocialMessage } | null>(null);
  // Lottie big-effect overlay (authored burst data, played over the message).
  const [bigFx, setBigFx] = useState<{ x: number; y: number; emoji: string; anim: unknown; key: number } | null>(null);
  const bigFxTimer = useRef<number | null>(null);
  // Native text selection inside a message → floating Reply/Copy bar
  // (Telegram: long-press selects the text, the toolbar rides above it).
  const [textSel, setTextSel] = useState<{ x: number; y: number; id: string } | null>(null);

  const playBigEffect = (emoji: string) => {
    const target = document.getElementById(`msg-${menu?.m.id ?? ""}`);
    const r = target?.getBoundingClientRect();
    if (bigFxTimer.current !== null) window.clearTimeout(bigFxTimer.current);
    setBigFx({
      x: r ? r.left + r.width / 2 : window.innerWidth / 2,
      y: r ? r.top + r.height / 2 : window.innerHeight / 2,
      emoji,
      anim: buildBurstAnimation(emoji),
      key: Date.now(),
    });
    bigFxTimer.current = window.setTimeout(() => setBigFx(null), 1400);
  };

  useEffect(() => {
    return () => {
      if (bigFxTimer.current !== null) window.clearTimeout(bigFxTimer.current);
    };
  }, []);
  const [sel, setSel] = useState<{ start: number; end: number } | null>(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(`dm-muted:${username}`) === "1";
    } catch {
      return false;
    }
  });
  // Server is the source of truth for mute/block (cross-device); localStorage
  // above is only the instant cache. Sync on load + after every toggle.
  const muteMutation = useMuteMutation(username);
  const blockMutation = useBlockMutation(username);
  const clearHistoryMutation = useClearHistoryMutation(username);
  const saveMutation = useToggleMessageSaveMutation();
  const { data: serverMutedNames } = useMutedUsernamesQuery();
  const { data: serverBlockedNames } = useBlockedUsernamesQuery();
  const serverBlocked = serverBlockedNames?.includes(username) ?? false;
  useEffect(() => {
    if (!serverMutedNames) return;
    const m = serverMutedNames.includes(username);
    setMuted((prev) => {
      if (prev === m) return prev;
      try {
        if (m) localStorage.setItem(`dm-muted:${username}`, "1");
        else localStorage.removeItem(`dm-muted:${username}`);
      } catch {
        /* ignore */
      }
      return m;
    });
  }, [serverMutedNames, username]);
  // In-chat message search (telegram search pane).
  const [chatSearch, setChatSearch] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [matchIdx, setMatchIdx] = useState(0);
  const [hitId, setHitId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const attachHoverTimer = useRef<number | null>(null);

  // Toast for unavailable actions.
  const [toast, setToast] = useState<string | null>(null);

  // Mini-player placement: the capsule floats below the last in-flow capsule
  // (header / search results / pinned bar) — the 0-height anchor sits in flow
  // at that exact spot, and we keep its y in sync with layout changes.
  const playerAnchorRef = useRef<HTMLDivElement>(null);
  const [playerTop, setPlayerTop] = useState(68);
  useLayoutEffect(() => {
    const anchor = playerAnchorRef.current;
    if (!anchor) return;
    const update = () => setPlayerTop(anchor.offsetTop);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(anchor.parentElement ?? anchor);
    return () => ro.disconnect();
  }, []);
  const toastTimer = useRef<number | null>(null);
  const showToast = (t: string) => {
    setToast(t);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2500);
  };


  // Close the attach menu on outside press.
  useEffect(() => {
    if (!attachOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('[role="menu"]') || t.closest("[data-attach-button]")) return;
      setAttachOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [attachOpen]);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    try {
      if (next) localStorage.setItem(`dm-muted:${username}`, "1");
      else localStorage.removeItem(`dm-muted:${username}`);
    } catch {
      /* ignore */
    }
    // Persist server-side (cross-device); localStorage stays as instant cache.
    muteMutation.mutate(next);
  };

  const insertEmojiRef = useRef((emoji: string) => {});
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const lastSendRef = useRef(0);
  // Body of the last own send — double-tap shield (identical text in-flight).
  const lastSendBodyRef = useRef<string | null>(null);
  const [stuckToBottom, setStuckToBottom] = useState(true);

  // Replica-lag shield: just-sent own rows survive a lagging snapshot
  // instead of blinking away until the next poll (see use-stable-messages).
  const { messages, forgetMessage } = useStableMessages(data);

  // Publish the conversation's audio set to the player hub — skip back /
  // forward walk this list while the bar plays.
  useEffect(() => {
    musicHub.setQueue(messages.filter((ms) => parseSpecialBody(ms.body)?.kind === "audio" && ms.url));
  }, [messages]);
  // Typing reads at RT speed: TypingEv → artemify:rt-typing event updates
  // instantly (<300ms). The poll's `typing` field stays as the offline
  // fallback (REST cadence while the socket is down).
  const [rtTyping, setRtTyping] = useState(false);
  const [rtTypingAction, setRtTypingAction] = useState(0);
  const typingTimerRef = useRef<number | null>(null);
  const typing = rtTyping || (data?.pages?.[0]?.typing ?? false);
  const pinned = data?.pages?.[0]?.pinned ?? null;
  const pinTarget = pinOverride ? messages.find((m) => m.id === pinOverride) ?? null : null;
  const effPinned = pinTarget
    ? { id: pinTarget.id as string | null, body: pinTarget.body }
    : !pinDismissed && pinned
      ? { id: null as string | null, body: pinned.body }
      : null;

  // Pinned/search capsules are conditionally rendered — re-measure the player
  // anchor when the in-flow stack above it changes shape (pane box doesn't).
  useEffect(() => {
    const anchor = playerAnchorRef.current;
    if (anchor) setPlayerTop(anchor.offsetTop);
  }, [effPinned, chatSearch !== null, messages.length]);

  // Telegram parity: drag a message row to the left (touch/pen) to reply.
  // Gated off while selecting a range or editing.
  useSwipeToReply(scrollRef, {
    disabled: selecting || !!editing,
    onReply: (id) => {
      const target = messages.find((m) => m.id === id);
      if (!target) return;
      setReplyTo(target);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    // Opposite swipe (right) on mobile → back to the conversation list.
    onSwipeBack: () => {
      if (!isMobile) return;
      window.getSelection()?.removeAllRanges();
      onSwipeBack();
    },
  });
  const pinMessage = (m: SocialMessage) => {
    setPinOverride(m.id);
    setPinDismissed(false);
    try {
      localStorage.setItem(`dm-pin:${username}`, m.id);
      localStorage.removeItem(`dm-unpin:${username}`);
    } catch {
      /* ignore */
    }
    // Persist server-side (authoritative pin bar); silent revert on error.
    pinThreadMessage(username, m.id)
      .then(() => qc.invalidateQueries({ queryKey: socialKeys.thread(username) }))
      .catch(() => qc.invalidateQueries({ queryKey: socialKeys.thread(username) }));
  };
  const unpinMessage = () => {
    try {
      if (pinOverride) localStorage.removeItem(`dm-pin:${username}`);
      else localStorage.setItem(`dm-unpin:${username}`, "1");
    } catch {
      /* ignore */
    }
    setPinOverride(null);
    setPinDismissed(true);
    unpinThreadMessage(username)
      .then(() => qc.invalidateQueries({ queryKey: socialKeys.thread(username) }))
      .catch(() => qc.invalidateQueries({ queryKey: socialKeys.thread(username) }));
  };
  const jumpToPin = () => {
    if (effPinned?.id) {
      requestJump(effPinned.id);
    } else {
      scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
    }
  };
  // Unread state frozen from the first fetch (server marks read on fetch).
  const freshUnreadIds = data?.pages?.[0]?.unreadIds ?? [];
  // Unread count badges the FAB magnet only (the mid-list divider is gone —
  // live arrival glides the list home instead; past ~1.5 viewports it waits).
  const unreadCount = freshUnreadIds.length;
  const jumpedRef = useRef<string | null>(null);

  // Always land on the newest message when a chat opens — never the middle.
  // Scrolling is repeated across a few frames so late-arriving images/layout
  // can't leave the viewport stranded mid-history.
  useEffect(() => {
    if (isLoading || !messages.length || jumpedRef.current === username) return;
    jumpedRef.current = username;
    setStuckToBottom(true);
    let raf = 0;
    let left = 5;
    const settle = () => {
      scrollToBottom();
      if (left-- > 0) raf = requestAnimationFrame(settle);
    };
    settle();
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, username, messages.length]);

  useEffect(() => {
    const onSticker = (e: Event) => {
      const slug = (e as CustomEvent<{ slug: string }>).detail?.slug;
      if (slug) send.mutate({ body: `:gift:${slug}:`, clientId: crypto.randomUUID() });
    };
    const onGif = (e: Event) => {
      const url = (e as CustomEvent<{ url: string }>).detail?.url;
      if (!url) return;
      fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error("gif fetch failed");
          return r.blob();
        })
        .then((blob) => {
          const file = new File([blob], url.split("/").pop() ?? "animated.gif", { type: "image/gif" });
          sendPhoto.mutate({
            file,
            caption: "",
            spoiler: false,
            clientId: crypto.randomUUID(),
            previewUrl: url,
          });
        })
        .catch(() => {});
    };
    const onEmoji = (e: Event) => {
      const emoji = (e as CustomEvent<{ emoji: string }>).detail?.emoji;
      if (emoji) insertEmojiRef.current(emoji);
    };
    window.addEventListener("artemify:send-sticker", onSticker);
    window.addEventListener("artemify:send-gif", onGif);
    window.addEventListener("artemify:insert-emoji", onEmoji);
    // RT typing: partner is typing — show for 4s, refresh on each Ev.
    // Only this thread's sender matters (event dispatches `from`).
    const onRtTyping = (e: Event) => {
      const d = (e as CustomEvent<{ from?: string; action?: number }>).detail;
      if (d?.from !== username) return;
      setRtTyping(true);
      setRtTypingAction(d.action ?? 0);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = window.setTimeout(() => setRtTyping(false), 4_000);
    };
    window.addEventListener("artemify:rt-typing", onRtTyping);
    // Outbox flush landed back in this page: the background auto-sends for
    // the offline-queued texts just acked → refresh caches so the "failed"
    // bubbles converge to delivered (they already carry the same clientId).
    const onOutboxFlush = () => {
      qc.invalidateQueries({ queryKey: socialKeys.thread(username) });
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    };
    window.addEventListener("artemify:outbox-flushed", onOutboxFlush);
    return () => {
      window.removeEventListener("artemify:send-sticker", onSticker);
      window.removeEventListener("artemify:send-gif", onGif);
      window.removeEventListener("artemify:insert-emoji", onEmoji);
      window.removeEventListener("artemify:rt-typing", onRtTyping);
      window.removeEventListener("artemify:outbox-flushed", onOutboxFlush);
      if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  // Ground truth for "are we at the bottom", owned by MessageList's
  // IntersectionObserver sentinel (see message-list.tsx). scrollHeight
  // arithmetic lies under virtualization (unmounted rows are estimates),
  // so geometry-based nearBottom/isAtBottom below only read this ref.
  const bottomStateRef = useRef(true);
  const onBottomStateChange = useCallback((at: boolean) => {
    bottomStateRef.current = at;
    setStuckToBottom(at);
  }, []);

  const nearBottom = () => bottomStateRef.current;

  // Strict "is the newest message flush with the bottom" check. Used only
  // for the keyboard re-pin so we never yank someone reading history.
  const isAtBottom = () => bottomStateRef.current;
  // Scroll the list itself to the bottom. We deliberately avoid
  // `scrollIntoView`: it walks *all* scrollable ancestors (the page, the .tg
  // shell), so when the thread pane is parked off-edge mid-transition the
  // browser would scroll the whole surface sideways to "reveal" it — that is
  // the left-throw glitch on heavy chats. Touching only our own scrollTop
  // keeps the slide clean.
  const scrollToBottom = (behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (!el) return;
    if (behavior === "smooth") el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else el.scrollTop = el.scrollHeight;
  };
  const pinToBottom = () => {
    requestAnimationFrame(() => scrollToBottom());
  };
  // On-screen keyboard: when the visual viewport shrinks, keep the last bubble
  // glued above the keys — but only if the user was already flush at the
  // bottom when they focused the composer. Covers the short-chat case where
  // there is no scroller yet (focus would otherwise bury the last message).
  const keepPinnedRef = useRef(false);
  useEffect(() => {
    if (!isMobile) return undefined;
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const onResize = () => {
      // Same gate as the page-height effect: only react to the keyboard, never
      // to desktop/pinch zoom.
      if (vv.scale === 1 && window.innerHeight - vv.height > 120 && keepPinnedRef.current) {
        pinToBottom();
      }
    };
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  // Entrance animation only for messages appended at the tail (real new
  // activity) — never the opening history dump, and never older pages that
  // get prepended when scrolling up.
  //
  // Keys are `clientId ?? id` (matching the row keys in MessageList): the ack
  // swap keeps the same identity, so the animation is not replayed on the
  // same node after the server id lands. If the previous tail anchor is no
  // longer findable at all (identity swap after a resnapshot/reconnect),
  // animation is skipped entirely — the pre-12-cap walk would otherwise
  // re-animate every row of a short chat.
  const prevLastKeyRef = useRef<string | null>(null);
  const [enterIds, setEnterIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const keyOf = (m: { id: string; clientId?: string }) => m.clientId || m.id;
    const last = messages[messages.length - 1];
    const prev = prevLastKeyRef.current;
    prevLastKeyRef.current = last ? keyOf(last) : null;
    if (!prev || !last || keyOf(last) === prev) return;
    const fresh: string[] = [];
    let anchored = false;
    for (let i = messages.length - 1; i >= 0; i--) {
      const k = keyOf(messages[i]!);
      if (k === prev) {
        anchored = true;
        break;
      }
      fresh.push(k);
      if (fresh.length > 12) break;
    }
    if (!anchored || fresh.length === 0 || fresh.length > 12) return;
    setEnterIds(new Set(fresh));
    const t = window.setTimeout(() => setEnterIds(new Set()), 420);
    return () => window.clearTimeout(t);
  }, [messages]);

  // Track native text selections inside the message list and surface the
  // floating Reply/Copy bar above them. Cleared the moment the selection
  // collapses or the list scrolls.
  useEffect(() => {
    if (selecting) {
      setTextSel(null);
      return undefined;
    }
    let raf = 0;
    const update = () => {
      const list = scrollRef.current;
      const sel = typeof window.getSelection === "function" ? window.getSelection() : null;
      if (!list || !sel || sel.isCollapsed || sel.rangeCount === 0) {
        setTextSel(null);
        return;
      }
      const range = sel.getRangeAt(0);
      const anchor = range.commonAncestorContainer;
      const node = anchor.nodeType === 1 ? (anchor as HTMLElement) : anchor.parentElement;
      if (!node || !list.contains(node)) {
        setTextSel(null);
        return;
      }
      const host = node.closest<HTMLElement>(".Message");
      const id = host?.id.replace(/^msg-/, "");
      if (!id || !messages.some((m) => m.id === id)) {
        setTextSel(null);
        return;
      }
      const rect = range.getBoundingClientRect();
      setTextSel({ x: rect.left + rect.width / 2, y: rect.top, id });
    };
    const onSel = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    document.addEventListener("selectionchange", onSel);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("selectionchange", onSel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, selecting]);

  // Coalesce scroll work into one animation frame: scroll events fire far more
  // often than the display refreshes, and setState on the same value bails out,
  // so this keeps the handler cheap and the thread from re-rendering per event.
  const scrollRafRef = useRef<number | null>(null);
  const onScrollList = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      setTextSel(null);
      const el = scrollRef.current;
      el?.classList.remove("select-mode-active");
      if (el && el.scrollTop < 300 && hasNextPage && !isFetchingNextPage) {
        void fetchNextPage();
      }
    });
  };

  // Long-press (touch) selects the message text (MessageList select-mode parity).
  const pressTimer = useRef<number | null>(null);
  const clearPress = () => {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };
  const holdSelect = (el: HTMLElement) => {
    clearPress();
    pressTimer.current = window.setTimeout(() => {
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        scrollRef.current?.classList.add("select-mode-active");
      } catch {
        /* selection unsupported */
      }
    }, 450);
  };

  useEffect(() => {
    // New message while the user is parked at the bottom: glide it into view
    // (respecting reduced-motion) instead of snapping it into their face.
    // Hard guarantee: smooth NEVER travels — beyond ~1.5 viewports it snaps
    // instantly, so no state bug can ever drag a reader through the history.
    // Own sends pin instantly (no glide at all): gliding the whole list on
    // every send reads as everything flickering.
    if (jumpedRef.current !== username) return;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = scrollRef.current;
    const dist = el ? el.scrollHeight - el.scrollTop - el.clientHeight : 0;
    // Magnet: reads drifting up to ~1.5 viewports get pulled home with a
    // glide; past that the message waits behind the badge (never travel).
    if (el && dist > el.clientHeight * 1.5) return;
    const ownSend = Date.now() - lastSendRef.current < 1500;
    scrollToBottom(reduce || ownSend ? "auto" : "smooth");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  const onDraft = (v: string) => {
    setDraft(v);
    try {
      if (v) localStorage.setItem(draftKey, v);
      else localStorage.removeItem(draftKey);
    } catch {
      /* private mode */
    }
    const now = Date.now();
    if (v.trim() && now - (lastTypingPingByUsername.get(username) || 0) > 4000) {
      lastTypingPingByUsername.set(username, now);
      // Socket typing first (zero HTTP, server bucket 30/min); the REST
      // ping only runs while the realtime WS is down.
      if (!sendTypingOverWs(username)) sendTyping(username).catch(() => {});
    }
  };

  const { voice, voiceZone, voiceElapsed, onMicDown, onMicMove, onMicUp, onMicCancel, cancelVoice, finishVoice } = useRecorder({
    onSend: (result) => void sendVoice(result),
    showToast,
  });

  const autogrow = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  useEffect(() => {
    autogrow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const wrapSelection = (marker: string) => {
    const el = inputRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const hadSelection = s !== e;
    const selected = value.slice(s, e) || "text";
    const next = `${value.slice(0, s)}${marker}${selected}${marker}${value.slice(e)}`;
    onDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      if (hadSelection) {
        const pos = s + marker.length + selected.length + marker.length;
        el.setSelectionRange(pos, pos);
      } else {
        el.setSelectionRange(s + marker.length, s + marker.length + selected.length);
      }
      autogrow();
    });
  };

  // Blockquote: prefix every line the selection touches with "> ".
  const wrapQuote = () => {
    const el = inputRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    if (s === e) return;
    const start = value.lastIndexOf("\n", s - 1) + 1;
    const endIdx = value.indexOf("\n", e);
    const stop = endIdx === -1 ? value.length : endIdx;
    const block = value.slice(start, stop).split("\n").map((l) => `> ${l}`).join("\n");
    onDraft(`${value.slice(0, start)}${block}${value.slice(stop)}`);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + block.length);
      autogrow();
    });
  };

  const insertEmoji = (emoji: string) => {
    const el = inputRef.current;
    if (!el) {
      onDraft(`${draft}${emoji}`);
      return;
    }
    const { selectionStart: s, selectionEnd: e, value } = el;
    onDraft(`${value.slice(0, s)}${emoji}${value.slice(e)}`);
    requestAnimationFrame(() => {
      el.focus();
      const pos = s + emoji.length;
      el.setSelectionRange(pos, pos);
      autogrow();
    });
  };
  insertEmojiRef.current = insertEmoji;

  const onComposerKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Key auto-repeat must not fire multiple sends (held Enter).
    if (e.key === "Enter" && !e.shiftKey && !e.repeat) {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") {
      if (voice) {
        e.preventDefault();
        cancelVoice();
      } else if (attachOpen) {
        e.preventDefault();
        setAttachOpen(false);
      } else if (editing) {
        e.preventDefault();
        cancelEdit();
      } else if (replyTo) {
        e.preventDefault();
        setReplyTo(null);
      } else if (chatSearch !== null) {
        e.preventDefault();
        setChatSearch(null);
      } else if (panelOpen) {
        e.preventDefault();
        onClosePanel();
      }
    } else if (e.key === "ArrowUp" && !draft && !editing) {
      // Telegram: ArrowUp in an empty composer edits your last message.
      const lastOwn = [...messages].reverse().find((m) => m.senderId === "me" && !m.url && !GIFT_RE.exec(m.body) && !m.status);
      if (lastOwn) {
        e.preventDefault();
        startEdit(lastOwn);
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      wrapSelection("**");
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
      e.preventDefault();
      wrapSelection("__");
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      wrapSelection("~~");
    }
  };

  const submit = () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed.length > 2000) return;
    // Double-tap shield: browsers deliver two clicks/two Enter events for one
    // physical press sometimes (mobile soft keyboards notably); identical body
    // within the guard window is treated as one send, not two rows.
    if (lastSendBodyRef.current === trimmed && Date.now() - lastSendRef.current < 1200) return;
    if (editing) {
      commitEdit(trimmed);
      return;
    }
    let body = trimmed;
    if (replyTo) {
      const by = replyTo.senderId === "me" ? "You" : displayName || username;
      body = `> ${by}\n> ${replyExcerpt(replyTo)}\n${trimmed}`.slice(0, 2000);
      setReplyTo(null);
    }
    setDraft("");
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
    send.mutate({ body, clientId: crypto.randomUUID() });
    lastSendRef.current = Date.now();
    lastSendBodyRef.current = body;
    // Enterprise keyboard retention: tapping send natively blurs the field
    // on mobile (buttons also preventDefault their pointerdown); re-focus
    // without scrolling so the keyboard never drops mid-conversation.
    requestAnimationFrame(() => {
      try {
        inputRef.current?.focus({ preventScroll: true });
      } catch {
        inputRef.current?.focus();
      }
    });
  };

  // Dice roll (telegram 🎲): sends immediately with a random animated face.
  const rollDice = () => {
    if (editing) return;
    pushRecentEmoji("🎲");
    send.mutate({ body: "🎲", clientId: crypto.randomUUID() });
  };

  const retry = (m: SocialMessage) => {
    send.mutate({
      body: m.body,
      clientId: m.clientId ?? crypto.randomUUID(),
      replaceId: m.id,
    });
  };

  // ── edit flow (ComposerEmbeddedMessage parity) ──
  const startEdit = (m: SocialMessage) => {
    setEditing(m);
    onDraft(m.body);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      autogrow();
    });
  };

  const cancelEdit = () => {
    setEditing(null);
    setDraft("");
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
  };

  const editMut = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => editMessage(username, id, body),
    onSuccess: (msg) => {
      const key = socialKeys.thread(username);
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((x) => (x.id === msg.id ? { ...x, body: msg.body, edited: true } : x)),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    },
  });

  const commitEdit = (trimmed: string) => {
    if (!editing) return;
    const id = editing.id;
    setEditing(null);
    setDraft("");
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* ignore */
    }
    editMut.mutate({ id, body: trimmed });
  };

  const delMut = useMutation({
    mutationFn: (id: string) => deleteMessage(username, id),
    onSuccess: (_v, id) => {
      forgetMessage(id);
      const key = socialKeys.thread(username);
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.filter((x) => x.id !== id),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    },
  });

  const copyMessage = (m: SocialMessage) => {
    if (!m.body) return;
    try {
      void navigator.clipboard.writeText(m.body);
    } catch {
      /* clipboard denied */
    }
  };

  // Copy Image (photo menu): raster via canvas into the clipboard.
  const copyImage = async (m: SocialMessage) => {
    if (!m.url) return;
    try {
      const res = await fetch(m.thumbUrl || m.url);
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
    } catch {
      try {
        window.open(m.url, "_blank", "noopener");
      } catch {
        /* ignore */
      }
    }
  };

  const downloadPhoto = (m: SocialMessage) => {
    if (!m.url) return;
    try {
      const a = document.createElement("a");
      a.href = m.url;
      a.download = `photo-${m.id.slice(0, 8)}.jpg`;
      a.target = "_blank";
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      /* ignore */
    }
  };

  // Forward one message body as a copy into another chat.
  const fwdMut = useMutation({
    mutationFn: ({ target, body }: { target: string; body: string }) =>
      withSendRetries(() => sendMessage(target, body, crypto.randomUUID())),
    onSuccess: (_msg, { target }) => {
      qc.invalidateQueries({ queryKey: socialKeys.thread(target) });
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    },
  });

  const startSelect = (m: SocialMessage) => {
    setSelecting(true);
    setSelected(new Set([m.id]));
  };
  const cancelSelect = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const copySelected = () => {
    const bodies = messages.filter((m) => selected.has(m.id) && m.body).map((m) => m.body);
    if (!bodies.length) return;
    try {
      void navigator.clipboard.writeText(bodies.join("\n"));
    } catch {
      /* clipboard denied */
    }
    cancelSelect();
  };
  const deleteSelected = () => {
    const ids = messages.filter((m) => selected.has(m.id) && m.senderId === "me").map((m) => m.id);
    ids.forEach((id) => delMut.mutate(id));
    cancelSelect();
  };

  // ── text format bubble (TextFormatter parity: wraps selection) ──
  const clearFormatting = () => {
    const el = inputRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    if (s === e) return;
    const selected = value.slice(s, e).replace(/\*\*|__|\~\~|\|\||`/g, "");
    onDraft(`${value.slice(0, s)}${selected}${value.slice(e)}`);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s, s + selected.length);
      autogrow();
    });
  };

  // Upload progress pill (kind-aware — photo/song/file/voice share one
  // slot; the old hardcoded "Sending photo" labeled songs as photos).
  const [uploadJob, setUploadJob] = useState<{ label: string; pct: number } | null>(null);
  const setUploadPct = (label: string) => (pct: number) =>
    setUploadJob((cur) => ({ label, pct: cur ? Math.max(cur.pct, clampPct(pct)) : clampPct(pct) }));
  const clampPct = (pct: number) => Math.min(99, Math.max(0, Math.round(pct)));
  const clearUpload = () => setUploadJob(null);

  // Chat-action pulses (Telegram SendAction parity): the partner sees
  // "sending a file…" / "recording…" live, in wire time. One ActionPulse
  // per action keeps the 5s cadence; stopped on finish.
  const actionPulsesRef = useRef(new Map<number, ActionPulse>());
  const pulseStart = useCallback((action: number) => {
    let p = actionPulsesRef.current.get(action);
    if (!p) {
      p = new ActionPulse(() => rtClient.sendTyping(username, action));
      actionPulsesRef.current.set(action, p);
    }
    p.start();
  }, [username]);
  const pulseStop = useCallback((action: number) => {
    actionPulsesRef.current.get(action)?.stop();
  }, []);
  useEffect(() => {
    const pulses = actionPulsesRef.current;
    return () => {
      for (const p of pulses.values()) p.stop();
      pulses.clear();
    };
  }, []);

  // Composer attach forms (poll / checklist / date / article).
  const [form, setForm] = useState<null | "poll" | "checklist" | "date" | "article">(null);
  const musicRef = useRef<HTMLInputElement>(null);

  // Voice note send: optimistic row (object preview) → DM audio route
  // (60s allowance, clientId dedupe) → swap to the server row.
  const sendVoice = useCallback(async (result: VoiceResult) => {
    const clientId = crypto.randomUUID();
    const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const previewUrl = URL.createObjectURL(result.blob);
    const key = socialKeys.thread(username);
    const prev = qc.getQueryData<{ pages: ThreadPage[] }>(key);
    const temp: SocialMessage = {
      id: tempId,
      senderId: "me",
      body: result.waveBars,
      url: previewUrl,
      durationMs: result.durationMs,
      createdAt: new Date().toISOString(),
      status: "sending",
      clientId,
    };
    if (prev?.pages?.length) {
      const pages = prev.pages.map((p, i) =>
        i === prev.pages.length - 1 ? { ...p, messages: [...p.messages, temp] } : p,
      );
      qc.setQueryData(key, { ...prev, pages });
    }
    pulseStart(TYPING_ACTION.UPLOAD_AUDIO);
    try {
      const msg = await withSendRetries(() =>
        sendVoiceMessage(username, result.blob, {
          durationMs: result.durationMs,
          caption: result.waveBars,
          clientId,
          onProgress: setUploadPct("Uploading voice"),
        }),
      );
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((x) => (x.id === tempId ? { ...msg } : x)),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    } catch {
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.filter((x) => x.id !== tempId),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      showToast("Voice note could not be sent");
    }
    pulseStop(TYPING_ACTION.UPLOAD_AUDIO);
    clearUpload();
  }, [username, qc, showToast, pulseStart, pulseStop]);

  // Music (song) send: filename → :audio: bubble, same ladder + progress.
  const onMusicFile = useCallback(async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 7.5 * 1024 * 1024) {
      showToast("Songs must be under 8MB");
      return;
    }
    const clientId = crypto.randomUUID();
    const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const title = f.name.replace(/\.[^.]+$/, "");
    const body = encodeAudioBody(title, "");
    const key = socialKeys.thread(username);
    const prev = qc.getQueryData<{ pages: ThreadPage[] }>(key);
    const temp: SocialMessage = {
      id: tempId,
      senderId: "me",
      body,
      createdAt: new Date().toISOString(),
      status: "sending",
      clientId,
    };
    if (prev?.pages?.length) {
      const pages = prev.pages.map((p, i) =>
        i === prev.pages.length - 1 ? { ...p, messages: [...p.messages, temp] } : p,
      );
      qc.setQueryData(key, { ...prev, pages });
    }
    pulseStart(TYPING_ACTION.UPLOAD_AUDIO);
    try {
      const msg = await withSendRetries(() =>
        sendVoiceMessage(username, f, {
          durationMs: 0,
          caption: body,
          clientId,
          onProgress: setUploadPct("Sending song"),
        }),
      );
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((x) => (x.id === tempId ? { ...msg } : x)),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    } catch {
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.filter((x) => x.id !== tempId),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      showToast("Song could not be sent");
    }
    pulseStop(TYPING_ACTION.UPLOAD_AUDIO);
    clearUpload();
  }, [username, qc, showToast, pulseStart, pulseStop]);

  // Recording action pulse: partner's header shows "Recording a voice message" live.
  const wasRecording = useRef(false);
  useEffect(() => {
    const active = !!voice;
    if (active && !wasRecording.current) pulseStart(TYPING_ACTION.RECORDING);
    if (!active && wasRecording.current) pulseStop(TYPING_ACTION.RECORDING);
    wasRecording.current = active;
  }, [voice, pulseStart, pulseStop]);

  // Send composition forms via the standard text ladder.
  // 2000-char overflow → .txt attachment (kind=file rides the audio route).
  const onSendAsFile = useCallback(async (blob: Blob & { name?: string }) => {
    const file = new File([blob], "message.txt", { type: "text/plain" });
    const clientId = crypto.randomUUID();
    const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const body = encodeFileBody("message.txt");
    const key = socialKeys.thread(username);
    const prev = qc.getQueryData<{ pages: ThreadPage[] }>(key);
    const temp: SocialMessage = {
      id: tempId,
      senderId: "me",
      body,
      createdAt: new Date().toISOString(),
      status: "sending",
      clientId,
    };
    if (prev?.pages?.length) {
      const pages = prev.pages.map((p, i) =>
        i === prev.pages.length - 1 ? { ...p, messages: [...p.messages, temp] } : p,
      );
      qc.setQueryData(key, { ...prev, pages });
    }
    pulseStart(TYPING_ACTION.UPLOAD_AUDIO);
    try {
      const msg = await withSendRetries(() =>
        sendVoiceMessage(username, file, {
          durationMs: 0,
          caption: body,
          kind: "file",
          clientId,
          onProgress: setUploadPct("Sending file"),
        }),
      );
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((x) => (x.id === tempId ? { ...msg } : x)),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
    } catch {
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.filter((x) => x.id !== tempId),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      showToast("Text file could not be sent");
    }
    pulseStop(TYPING_ACTION.UPLOAD_AUDIO);
    clearUpload();
    setDraft("");
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* private mode */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, qc, showToast, pulseStart, pulseStop]);

  const sendFormBody = useCallback((body: string) => {
    setForm(null);
    send.mutate({ body, clientId: crypto.randomUUID() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send.mutate]);

  const sendPhoto = useMutation({
    mutationFn: async ({ file, caption, spoiler, clientId, previewUrl }: { file: File; caption: string; spoiler: boolean; clientId: string; previewUrl: string }) => {
      // Slot the server's rate budget better AND send ~10× less data:
      // downscale+re-encode happens on-device BEFORE the bytes fly.
      pulseStart(TYPING_ACTION.UPLOAD_PHOTO);
      const ready = await prepareChatPhoto(file);
      return withSendRetries(() =>
        sendPhotoMessage(username, ready, caption, spoiler, clientId, (pct) =>
          setUploadPct("Sending photo")(pct),
        ),
      ).then((msg) => ({ msg, previewUrl }));
    },
    onMutate: async ({ file, caption, spoiler, clientId, previewUrl }) => {
      await qc.cancelQueries({ queryKey: socialKeys.thread(username) });
      const key = socialKeys.thread(username);
      const prev = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const temp: SocialMessage = {
        id: tempId,
        senderId: "me",
        body: caption,
        url: previewUrl,
        thumbUrl: previewUrl,
        spoiler,
        createdAt: new Date().toISOString(),
        status: "sending",
        clientId,
      };
      if (prev?.pages?.length) {
        const pages = prev.pages.map((p, i) =>
          i === prev.pages.length - 1 ? { ...p, messages: [...p.messages, temp] } : p,
        );
        qc.setQueryData(key, { ...prev, pages });
      }
      return { prev, tempId };
    },
    onSuccess: ({ msg }, _v, ctx) => {
      clearUpload();
      pulseStop(TYPING_ACTION.UPLOAD_PHOTO);
      const key = socialKeys.thread(username);
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages && ctx?.tempId) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((x) => (x.id === ctx.tempId ? { ...msg } : x)),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    },
    onError: (_e, _v, ctx) => {
      clearUpload();
      pulseStop(TYPING_ACTION.UPLOAD_PHOTO);
      showToast("Photo could not be sent");
      if (!ctx?.tempId) return;
      const key = socialKeys.thread(username);
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((x) => (x.id === ctx.tempId ? { ...x, status: "failed" as const } : x)),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
    },
  });

  const pickPhoto = (list: FileList | null) => {
    const f = list?.[0];
    if (!f) return;
    if (!isPhotoCandidate(f)) {
      showToast("Only photos can be sent");
      return;
    }
    if (isPhotoTooBig(f)) {
      showToast("Photo too large (max 8 MB)");
      return;
    }
    sendPhoto.mutate({
      file: f,
      caption: "",
      spoiler: false,
      clientId: crypto.randomUUID(),
      previewUrl: URL.createObjectURL(f),
    });
  };

  const query = (chatSearch ?? "").trim().toLowerCase();
  const matchIds = query
    ? messages.filter((m) => m.body.toLowerCase().includes(query)).map((m) => m.id)
    : [];
  const safeIdx = matchIds.length ? Math.min(matchIdx, matchIds.length - 1) : 0;

  // Virtualized jumps: the target row may be unmounted (outside the render
  // window), so MessageList mounts + centers it on request instead of the
  // old getElementById-which-returns-null. `n` re-triggers repeat jumps.
  const [jumpRequest, setJumpRequest] = useState<{ id: string; n: number } | null>(null);
  const requestJump = (id: string) => setJumpRequest({ id, n: Date.now() });

  const jumpToMatch = (idx: number) => {
    if (!matchIds.length) return;
    const n = ((idx % matchIds.length) + matchIds.length) % matchIds.length;
    setMatchIdx(n);
    const id = matchIds[n]!;
    setHitId(id);
    requestJump(id);
    window.setTimeout(() => {
      setHitId((cur) => (cur === id ? null : cur));
    }, 1500);
  };

  const openChatSearch = () => {
    setChatSearch("");
    setMatchIdx(0);
    requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  // Reply-quote jump (telegram: tap the quote → original message flashes).
  const jumpToExcerpt = (excerpt: string, selfId: string) => {
    const one = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
    const needle = one(excerpt.replace(/…$/, ""));
    const rev = [...messages].reverse();
    let target: SocialMessage | undefined;
    if (needle === "photo") {
      target = rev.find((m) => m.id !== selfId && !!m.url);
    } else if (needle === "sticker") {
      target = rev.find((m) => m.id !== selfId && !m.url && !!GIFT_RE.exec(m.body));
    } else if (needle && needle !== "message") {
      target = rev.find((m) => m.id !== selfId && !m.url && one(m.body).startsWith(needle));
    }
    if (!target) {
      showToast("Original message not found");
      return;
    }
    const id = target.id;
    setHitId(id);
    requestJump(id);
    window.setTimeout(() => {
      setHitId((cur) => (cur === id ? null : cur));
    }, 1500);
  };

  const toggleReaction = (m: SocialMessage, emoji: string, x?: number, y?: number, btn?: HTMLElement | null) => {
    const key = socialKeys.thread(username);
    const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
    if (!data?.pages) return;
    // Poll votes (q{i} tokens) are single-choice on the server toggle:
    // switching from option A to B silently un-votes A first (Telegram).
    if (/^q\d{1,2}$/.test(emoji)) {
      const prev = (m.reactions ?? []).find((r) => r.chosen && /^q\d{1,2}$/.test(r.emoji) && r.emoji !== emoji);
      if (prev) {
        toggleMessageReaction(username, m.id, prev.emoji).catch(() => undefined);
      }
    }
    const wasChosen = (m.reactions ?? []).some((r) => r.emoji === emoji && r.chosen);
    const pages = data.pages.map((p) => ({
      ...p,
      messages: p.messages.map((x) => {
        if (x.id !== m.id) return x;
        const cur: MessageReaction[] = [...(x.reactions ?? [])];
        const i = cur.findIndex((r) => r.emoji === emoji);
        if (i >= 0) {
          const r = cur[i]!;
          cur[i] = { emoji, count: Math.max(0, r.count + (r.chosen ? -1 : 1)), chosen: !r.chosen };
          if (cur[i]!.count === 0) cur.splice(i, 1);
        } else {
          cur.push({ emoji, count: 1, chosen: true });
        }
        return { ...x, reactions: cur };
      }),
    }));
    qc.setQueryData(key, { ...data, pages });
    // Persist server-side (authoritative counts); refetch truth on error.
    toggleMessageReaction(username, m.id, emoji).catch(() => {
      qc.invalidateQueries({ queryKey: key });
    });
    if (!wasChosen) {
      // Sent-reaction pop (ReactionButton.tsx WAAPI) + rising burst.
      try {
        btn?.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.2)", offset: 0.35 }, { transform: "scale(1)" }],
          { duration: 400, easing: "ease-out" },
        );
      } catch {
        /* WAAPI unsupported */
      }
      if (x != null && y != null) reactBurst(emoji, x, y);
    }
  };

  // Live handlers for the memoized MessageList. The ref object is stable, so
  // the list only re-renders when its data props change — never on composer
  // keystrokes, the voice timer, or unrelated popovers — while still calling
  // the freshest closures.
  const listHandlersRef = useRef<MessageListHandlers>(null as unknown as MessageListHandlers);
  listHandlersRef.current = {
    onOpenMenu: (x, y, m) => setMenu({ x, y, m }),
    onToggleSelect: (id) =>
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    onToggleReaction: toggleReaction,
    onRetry: retry,
    onHoldSelect: holdSelect,
    onClearPress: clearPress,
    onReplyJump: jumpToExcerpt,
    onLoadEarlier: () => fetchNextPage(),
  };

  return (
    <div className="MiddleColumn">
      {/* No local wallpaper — the thread sits on the shared app pattern
        (a second opaque layer here would bury it). */}
      {/* Floating header pill */}
      <ThreadHeader
        username={username}
        displayName={displayName}
        avatarUrl={avatarUrl}
        typing={typing}
        typingEntry={rtTyping ? { action: rtTypingAction } : null}
        searchActive={chatSearch !== null}
        moreOpen={moreOpen}
        muted={muted}
        serverBlocked={serverBlocked}
        onBack={onBack}
        onOpenProfile={onOpenProfile}
        onOpenSearch={() => (chatSearch === null ? openChatSearch() : setChatSearch(null))}
        onToggleMore={() => setMoreOpen((v) => !v)}
        onViewProfile={() => { setMoreOpen(false); onOpenProfile(); }}
        onToggleMute={() => { setMoreOpen(false); toggleMute(); }}
        onBlockToggle={() => {
          setMoreOpen(false);
          if (serverBlocked) {
            blockMutation.mutate(false);
          } else if (window.confirm(`Block @${username}? They won't be able to message you.`)) {
            blockMutation.mutate(true);
          }
        }}
        onClearHistory={() => {
          setMoreOpen(false);
          if (window.confirm("Clear entire chat history for both sides? This cannot be undone.")) {
            clearHistoryMutation.mutate();
          }
        }}
        onCloseChat={() => { setMoreOpen(false); onBack(); }}
      />

      {/* In-chat search */}
      {chatSearch !== null && (
        <ThreadSearchBar
          value={chatSearch}
          query={query}
          matchIds={matchIds}
          safeIdx={safeIdx}
          inputRef={searchInputRef}
          onChange={(v) => { setChatSearch(v); setMatchIdx(0); }}
          onJump={(dir) => jumpToMatch(safeIdx + dir)}
          onPrev={() => jumpToMatch(safeIdx - 1)}
          onNext={() => jumpToMatch(safeIdx + 1)}
          onClose={() => setChatSearch(null)}
        />
      )}

      {/* Pinned message bar */}
      {effPinned && (
        <PinnedBar
          pinned={effPinned}
          onJump={jumpToPin}
          onUnpin={unpinMessage}
        />
      )}

      {/* Glass mini player while a song is live — a floating capsule in the
          same lane as the header/pinned capsules (top of the pane, 4px below
          whatever is in flow above it). Zero layout consumption: the anchor
          is a 0-height div, so the message list keeps its full size. The
          hub backing keeps playback alive across chat switches. */}
      <div ref={playerAnchorRef} aria-hidden className="h-0" />
      <MusicBar top={playerTop} />

      {/* Message list */}
      <div
        ref={scrollRef}
        onScroll={onScrollList}
        onLoadCapture={() => {
          // Images resolve their height late and push content down —
          // re-pin to bottom while the user never scrolled up.
          if (nearBottom()) scrollToBottom();
        }}
        className={clsx("relative z-[1] min-h-0 flex-1 overflow-y-auto overflow-x-hidden", selecting && "selecting")}
        data-thread-list
      >
        {isError && !isLoading && messages.length === 0 ? (
          <div className="mx-auto flex w-full max-w-[47.5rem] flex-col items-center gap-3 px-4 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-tg-hover text-tg-sub">
              <Icon name="Close" size={24} />
            </span>
            <p className="text-[15px] font-semibold text-tg-text">Couldn&apos;t load messages</p>
            <p className="max-w-xs text-sm text-tg-sub">Check your connection and try again.</p>
            <button
              onClick={() => refetch()}
              className="h-10 rounded-full bg-[#18181b] px-6 text-sm font-bold text-[#fafafa] dark:bg-white dark:text-black transition-transform duration-100 active:scale-95"
            >
              Retry
            </button>
          </div>
        ) : (
        <MessageList
          messages={messages}
          hitId={hitId}
          selecting={selecting}
          selected={selected}
          enterIds={enterIds}
          isLoading={isLoading}
          hasNextPage={!!hasNextPage}
          isFetchingNextPage={isFetchingNextPage}
          handlers={listHandlersRef}
          scrollerRef={scrollRef}
          jumpRequest={jumpRequest}
          onJumpDone={() => setJumpRequest(null)}
          onBottomStateChange={onBottomStateChange}
        />
        )}
      </div>

      {!stuckToBottom && (
        <button
          aria-label="Scroll to bottom"
          onClick={() => scrollToBottom()}
          className="absolute bottom-[88px] right-5 z-[6] flex h-[54px] w-[54px] animate-[tg-menu-pop_0.15s_ease-out] items-center justify-center rounded-full border border-tg-border bg-tg-bg text-tg-sub transition-transform duration-100 active:scale-90"
        >
          <Icon name="ChevronDown" size={22} />
          {unreadCount > 0 && <span className="absolute -right-[5px] -top-[5px] flex h-6 min-w-6 items-center justify-center rounded-xl bg-tg-accent px-1.5 text-sm font-medium text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
        </button>
      )}

      {/* Upload progress pill: kind-aware label (photo/song/file/voice)
        + percentage; floats above the composer. */}
      {uploadJob !== null && (
        <div className="pointer-events-none absolute bottom-[96px] left-1/2 z-[7] flex -translate-x-1/2 items-center gap-2 rounded-full border border-tg-border bg-tg-bg/95 px-3.5 py-1.5 text-xs font-medium text-tg-sub shadow-sm">
          <span>{uploadJob.label}</span>
          <span className="tabular-nums text-tg-accent">{uploadJob.pct}%</span>
        </div>
      )}

      {/* Composer (replaced by the select bar in multi-select mode) */}
      {selecting ? (
        <div className="relative z-[5] flex justify-center px-4 pb-3 pt-2 max-sm:px-2">
          <div className="flex items-center gap-1 rounded-3xl border border-tg-border bg-tg-bg py-1 pl-4 pr-3 text-[15px] font-medium">
            <span className="px-2 text-tg-sub">{selected.size} selected</span>
            <button className="rounded-xl px-3 py-2 text-tg-text hover:bg-tg-hover" onClick={copySelected}>Copy</button>
            <button className="rounded-xl px-3 py-2 text-[#ff595a] hover:bg-tg-hover" onClick={deleteSelected}>Delete</button>
            <button className="rounded-xl px-3 py-2 text-tg-text hover:bg-tg-hover" onClick={cancelSelect}>Cancel</button>
          </div>
        </div>
      ) : (
      <Composer
        draft={draft}
        editing={editing}
        replyTo={replyTo}
        sel={sel}
        voice={voice}
        voiceZone={voiceZone}
        voiceElapsed={voiceElapsed}
        attachOpen={attachOpen}
        inputRef={inputRef}
        photoRef={photoRef}
        docRef={docRef}
        musicRef={musicRef}
        onDraft={onDraft}
        onSelectRange={setSel}
        onComposerKey={onComposerKey}
        onFocusComposer={() => { keepPinnedRef.current = isAtBottom(); }}
        onAttachOpen={setAttachOpen}
        onPhotoFiles={(files) => pickPhoto(files)}
        onDocFile={(f) => {
          if (!f) return;
          if (f.type.startsWith("image/") && f.type !== "image/svg+xml") {
            const dt = new DataTransfer();
            dt.items.add(f);
            pickPhoto(dt.files);
          } else if (f.type.startsWith("audio/")) {
            void onMusicFile(f);
          } else {
            showToast("Photos and audio can be sent ");
          }
        }}
        onMusicFile={(f) => void onMusicFile(f)}
        onPoll={() => setForm("poll")}
        onChecklist={() => setForm("checklist")}
        onDate={() => setForm("date")}
        onArticle={() => setForm("article")}
        onOpenStickers={onOpenStickers}
        onDice={rollDice}
        onTogglePanel={onTogglePanel}
        onSubmit={submit}
        onMicDown={onMicDown}
        onMicMove={onMicMove}
        onMicUp={onMicUp}
        onMicCancel={onMicCancel}
        onCancelVoice={cancelVoice}
        onFinishVoice={finishVoice}
        onCancelEdit={cancelEdit}
        onCancelReply={() => setReplyTo(null)}
        onWrapQuote={wrapQuote}
        onWrapSelection={wrapSelection}
        onClearFormatting={clearFormatting}
      />
      )}
      {form === "poll" && <PollModal onClose={() => setForm(null)} onSend={sendFormBody} />}
      {form === "checklist" && <ChecklistModal onClose={() => setForm(null)} onSend={sendFormBody} />}
      {form === "date" && <DateModal onClose={() => setForm(null)} onSend={sendFormBody} />}
      {form === "article" && <ArticleModal onClose={() => setForm(null)} onSend={sendFormBody} />}
      {toast && (
        <TgToast text={toast} />
      )}
      {textSel && typeof document !== "undefined" && createPortal(
        <div
          className="tg fixed z-[120] -translate-x-1/2 -translate-y-full pb-2"
          style={{ left: textSel.x, top: textSel.y }}
          role="toolbar"
          aria-label="Message selection actions"
        >
          <div className="flex items-center gap-0.5 rounded-full border border-tg-border bg-tg-bg p-1 shadow-[0_8px_30px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)]">
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const m = messages.find((x) => x.id === textSel.id);
                if (m) setReplyTo(m);
                window.getSelection()?.removeAllRanges();
                setTextSel(null);
                requestAnimationFrame(() => inputRef.current?.focus());
              }}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-tg-text transition-colors hover:bg-tg-hover"
            >
              <ReplyIcon size={17} /> Reply
            </button>
            <span className="mx-0.5 h-6 w-px bg-tg-border" />
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const m = messages.find((x) => x.id === textSel.id);
                const text = window.getSelection()?.toString().trim() || m?.body || "";
                if (text) { try { void navigator.clipboard.writeText(text); } catch { /* clipboard denied */ } }
                window.getSelection()?.removeAllRanges();
                setTextSel(null);
              }}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-tg-text transition-colors hover:bg-tg-hover"
            >
              <CopyIcon size={17} /> Copy
            </button>
            <span className="mx-0.5 h-6 w-px bg-tg-border" />
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                const m = messages.find((x) => x.id === textSel.id);
                if (m) setForwardMsg(m);
                window.getSelection()?.removeAllRanges();
                setTextSel(null);
              }}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-tg-text transition-colors hover:bg-tg-hover"
            >
              <Icon name="Share" size={17} /> Forward
            </button>
          </div>
        </div>,
        document.body,
      )}
      {menu && (
        <MessageMenu
          x={menu.x}
          y={menu.y}
          m={menu.m}
          mine={menu.m.senderId === "me"}
          isPinned={pinOverride === menu.m.id}
          onClose={() => setMenu(null)}
          onCopy={() => { copyMessage(menu.m); setMenu(null); }}
          onCopyImage={() => { void copyImage(menu.m); setMenu(null); }}
          onDownload={() => { downloadPhoto(menu.m); setMenu(null); }}
          onEdit={() => { startEdit(menu.m); setMenu(null); }}
          onDelete={() => { delMut.mutate(menu.m.id); setMenu(null); }}
          onReply={() => { setReplyTo(menu.m); setMenu(null); requestAnimationFrame(() => inputRef.current?.focus()); }}
          onPin={() => { if (pinOverride === menu.m.id) unpinMessage(); else pinMessage(menu.m); setMenu(null); }}
          onForward={() => { setForwardMsg(menu.m); setMenu(null); }}
          onSave={() => { saveMutation.mutate(menu.m.id); setMenu(null); }}
          onSelectMode={() => { startSelect(menu.m); setMenu(null); }}
          onToggleReaction={(emoji) => toggleReaction(menu.m, emoji)}
          onBigEffect={(emoji) => playBigEffect(emoji)}
        />
      )}
      {bigFx && (
        <div key={bigFx.key} className="react-big-effect-layer" aria-hidden="true">
          <div
            style={{
              position: "absolute",
              left: bigFx.x,
              top: bigFx.y,
              width: 400,
              height: 400,
              transform: "translate(-50%, -50%)",
            }}
          >
            <LottieView data={bigFx.anim} loop={false} autoplay className="h-full w-full" />
          </div>
        </div>
      )}
      {forwardMsg && (
        <ForwardSheet
          convos={convos.filter((c) => c.partnerUsername !== username)}
          onPick={(target) => { fwdMut.mutate({ target, body: forwardMsg.body }); setForwardMsg(null); }}
          onClose={() => setForwardMsg(null)}
        />
      )}
    </div>
  );
}
