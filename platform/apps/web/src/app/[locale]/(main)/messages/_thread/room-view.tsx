/* RoomThread — group chat / channel broadcast thread.
 *
 * Protocol: text via the SAME realtime socket as DMs, but room-addressed
 * (SendMsg{room: "g:slug"/"c:slug"} → SendAck; TypingEv{room} fans to all
 * members; ReactionEv{room} carries the viewer-relative summary so the row
 * patches with ZERO refetch). REST is the fallback ladder when offline.
 *
 * Channel broadcast model: subscribers see the read-only notice
 * ("Broadcast only") — the Rust room_resolve gate enforces owner/admin on
 * the wire too, so the UI hint can't be bypassed from the client side.
 *
 * Reused wholesale from the DM surface (identical DOM/CSS operators):
 * MessageList (virtualized rows), Composer (toolbar/menu), MessageMenu,
 * PhotoBubble/GiftSticker/emote renderers. Skipped for rooms (DM-only
 * protocol): read receipts, pin bar, mute/block, forwarding, editing.
 */
"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Icon from "@/shared/ui/AppIcon";
import clsx from "clsx";
import { TgIconButton } from "../tg-ui";
import { MessageList, type JumpRequest, type MessageListHandlers } from "./message-list";
import { Composer } from "./composer";
import { MessageMenu } from "./message-menu";
import { replyExcerpt } from "./emoji-art";
import { NO_INPUT_RING } from "../tg-ui";
import { TypingStatus } from "./typing-status";import { useRoomReactionMutation, useRoomThreadQuery, socialKeys, useSendRoomMessageMutation, meUsernameFromCache } from "@/features/social/queries";
import { rtClient } from "@/features/social/realtime-client";
// Per-room typing throttle at module scope: duplicate room-view instances
// (guarded remount) must not double up pings on the same room.
const lastTypingPingByRoom = new Map<string, number>();
import { withSendRetries, sendRoomMedia } from "@/features/social/social.api.service";
import { encodeAudioBody, encodeFileBody } from "@/features/social/chat-media";
import { ActionPulse, useRecorder, type VoiceResult } from "./use-recorder";
import { TYPING_ACTION } from "@/features/social/rt-proto";
import { PollModal, ChecklistModal, DateModal, ArticleModal } from "./composer-forms";
import { ThreadHeader } from "./thread-header";
import type { SocialMessage, RoomEntry, RoomThreadPage } from "@/features/social/types";
import useIsMobile from "@/shared/hooks/useIsMobile";

/** Failed send opacity hint (shared .tg-failed class, see thread-view). */
const MENUS = {
  copy: "Copy text",
  reply: "Reply",
  react: "React",
};

export function RoomThread({ room, meta, onBack, onSwipeBack, wallpaper }: {
  room: string; // "g:slug" | "c:slug"
  meta: RoomEntry | undefined;
  onBack: () => void;
  onSwipeBack: () => void;
  wallpaper?: import("./wallpaper").Wallpaper;
}) {
  const isChannel = room.startsWith("c:");
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const thread = useRoomThreadQuery(room);
  const send = useSendRoomMessageMutation(room);
  const react = useRoomReactionMutation(room);

  const name = meta?.name ?? (isChannel ? channelNameHint(room) : groupNameHint(room));
  const memberCount = meta?.memberCount ?? 0;
  const role = meta?.role ?? "";
  const canPost = !isChannel || role === "owner" || role === "admin";

  const [draft, setDraft] = useState("");
  const draftKey = `room-draft:${room}`;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) setDraft(saved);
    } catch {
      /* private mode */
    }
    // Persisted drafts are owned by onDraft — nothing to flush here.
  }, [draftKey]);
  const [replyTo, setReplyTo] = useState<SocialMessage | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; m: SocialMessage } | null>(null);
  const { data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = thread;
  const messages = useMemo(
    () => (data?.pages ?? []).flatMap((p) => p.messages) as SocialMessage[],
    [data],
  );

  // ── typing: TypingEv{room} → state with 4s expiry (+ action per member) ──
  const [typers, setTypers] = useState<Set<string>>(new Set());
  const [typerActions, setTyperActions] = useState<Map<string, number>>(new Map());
  const typingTimers = useRef(new Map<string, number>());
  useEffect(() => {
    const onRtTyping = (e: Event) => {
      const d = (e as CustomEvent<{ from?: string; room?: string; action?: number }>).detail;
      if (!d?.from || !d.room || d.room !== room) return;
      setTypers((prev) => new Set(prev).add(d.from!));
      setTyperActions((prev) => new Map(prev).set(d.from!, d.action ?? 0));
      if (typingTimers.current.has(d.from)) window.clearTimeout(typingTimers.current.get(d.from)!);
      typingTimers.current.set(d.from, window.setTimeout(() => {
        setTypers((prev) => {
          const next = new Set(prev);
          next.delete(d.from!);
          return next;
        });
        setTyperActions((prev) => {
          const next = new Map(prev);
          next.delete(d.from!);
          return next;
        });
        typingTimers.current.delete(d.from!);
      }, 4_000));
    };
    window.addEventListener("artemify:rt-typing", onRtTyping);
    return () => {
      window.removeEventListener("artemify:rt-typing", onRtTyping);
      for (const t of typingTimers.current.values()) window.clearTimeout(t);
      typingTimers.current.clear();
    };
  }, [room]);

  const handleSubmit = useCallback(() => {
    const trimmed = draft.trim();
    if (!trimmed || send.isPending) return;
    let body = trimmed;
    if (replyTo) {
      const by = replyTo.senderId === "me" ? "You" : `@${replyTo.senderUsername || "member"}`;
      body = `> ${by}\n> ${replyExcerpt(replyTo)}\n${trimmed}`.slice(0, 2000);
      setReplyTo(null);
    }
    setDraft("");
    localStorage.removeItem(draftKey); void draftKey;
    send.mutate({ body, clientId: crypto.randomUUID() });
  }, [draft, replyTo, send, draftKey]);

  // Draft persistence (same contract as DM drafts).
  const onDraft = useCallback((v: string) => {
    setDraft(v);
    try {
      if (v) localStorage.setItem(draftKey, v);
      else localStorage.removeItem(draftKey);
    } catch { /* private mode */ }
    // Socket typing pushes every 4s while typing.
    const now = Date.now();
    if (v.trim() && Date.now() - (lastTypingPingByRoom.get(room) || 0) > 4000) {
      lastTypingPingByRoom.set(room, now);
      rtClient.sendTyping(room);
    }
  }, [draftKey, room]);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const showToast = (t: string) => {
    setToast(t);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  };

  // Composer wiring — the DM surface drives panel toggles via props; rooms
  // keep the same handlers no-op-able: stickers/emoji arrive as events.
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const musicRef = useRef<HTMLInputElement>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [form, setForm] = useState<null | "poll" | "checklist" | "date" | "article">(null);
  // Kind-aware upload pill (same contract as the DM thread view).
  const [uploadJob, setUploadJob] = useState<{ label: string; pct: number } | null>(null);
  const setUploadPct = (label: string) => (pct: number) =>
    setUploadJob({ label, pct: Math.min(99, Math.max(0, Math.round(pct))) });
  const clearUpload = () => setUploadJob(null);

  // Media in rooms rides REST (buses photos out-room): the room media
  // endpoint gates broadcast like text, dims fan + invalidates caches.
  // Chat-action pulses keep partners' headers LIVE (Telegram parity).
  const pulsesRef = useRef(new Map<number, ActionPulse>());
  const pulseStart = useCallback((action: number) => {
    let p = pulsesRef.current.get(action);
    if (!p) {
      p = new ActionPulse(() => rtClient.sendTyping(room, action));
      pulsesRef.current.set(action, p);
    }
    p.start();
  }, [room]);
  const pulseStop = useCallback((action: number) => {
    pulsesRef.current.get(action)?.stop();
  }, []);
  useEffect(() => {
    const map = pulsesRef.current;
    return () => {
      for (const p of map.values()) p.stop();
      map.clear();
    };
  }, []);

  const patchTempRow = useCallback((tempId: string, msg: SocialMessage | null) => {
    const key = socialKeys.roomThread(room);
    const data = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);
    if (!data?.pages) return;
    const pages = msg
      ? data.pages.map((p) => ({ ...p, messages: p.messages.map((x) => (x.id === tempId ? msg : x)) }))
      : data.pages.map((p) => ({ ...p, messages: p.messages.filter((x) => x.id !== tempId) }));
    qc.setQueryData(key, { ...data, pages });
  }, [qc, room]);

  const addTempRow = useCallback((temp: SocialMessage) => {
    const key = socialKeys.roomThread(room);
    const data = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);
    if (data?.pages) {
      const pages = data.pages.map((p, i) =>
        i === data.pages.length - 1 ? { ...p, messages: [...p.messages, temp] } : p,
      );
      qc.setQueryData(key, { ...data, pages });
    }
  }, [qc, room]);

  const sendVoiceRoom = useCallback(async (result: VoiceResult) => {
    if (!canPost) return;
    const clientId = crypto.randomUUID();
    const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const previewUrl = URL.createObjectURL(result.blob);
    addTempRow({
      id: tempId,
      senderId: "me",
      senderUsername: meUsernameFromCache(qc),
      body: result.waveBars,
      url: previewUrl,
      durationMs: result.durationMs,
      createdAt: new Date().toISOString(),
      status: "sending",
      clientId,
    });
    try {
      const msg = await withSendRetries(() =>
        sendRoomMedia(room, result.blob, {
          kind: "audio",
          durationMs: result.durationMs,
          caption: result.waveBars,
          clientId,
          onProgress: setUploadPct("Uploading voice"),
        }),
      );
      patchTempRow(tempId, msg);
    } catch {
      patchTempRow(tempId, null);
      showToast("Voice note could not be sent");
    }
    clearUpload();
  }, [canPost, room, qc, addTempRow, patchTempRow, showToast]);

  const onRoomMediaFile = useCallback(async (f: File | undefined, kind: "photo" | "audio" | "file") => {
    if (!canPost || !f) return;
    if (f.size > 7.5 * 1024 * 1024) {
      showToast("Files must be under 8MB");
      return;
    }
    const clientId = crypto.randomUUID();
    const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    // Body encodes the bubble kind: songs :audio:, documents :file:, photos
    // carry no marker (caption only).
    const body =
      kind === "audio"
        ? encodeAudioBody(f.name.replace(/\.[^.]+$/, ""), "")
        : kind === "file"
          ? encodeFileBody(f.name)
          : "";
    addTempRow({
      id: tempId,
      senderId: "me",
      senderUsername: meUsernameFromCache(qc),
      body,
      createdAt: new Date().toISOString(),
      status: "sending",
      clientId,
    });
    try {
      const msg = await withSendRetries(() =>
        sendRoomMedia(room, f, {
          kind,
          durationMs: 0,
          caption: body,
          clientId,
          onProgress: setUploadPct(
            kind === "audio" ? "Sending song" : kind === "file" ? "Sending file" : "Sending photo",
          ),
        }),
      );
      patchTempRow(tempId, msg);
    } catch {
      patchTempRow(tempId, null);
      showToast(kind === "audio" ? "Song could not be sent" : kind === "file" ? "File could not be sent" : "Photo could not be sent");
    }
    clearUpload();
    qc.invalidateQueries({ queryKey: socialKeys.rooms });
  }, [canPost, room, qc, addTempRow, patchTempRow, showToast]);

  // Recording pulse for the room members.
  const { voice, voiceZone, voiceElapsed, onMicDown, onMicMove, onMicUp, onMicCancel, cancelVoice, finishVoice } = useRecorder({
    onSend: (result) => void sendVoiceRoom(result),
    showToast,
  });
  const wasRecording = useRef(false);
  useEffect(() => {
    const active = !!voice && canPost;
    if (active && !wasRecording.current) pulseStart(TYPING_ACTION.RECORDING);
    if (!active && wasRecording.current) pulseStop(TYPING_ACTION.RECORDING);
    wasRecording.current = active;
  }, [voice, canPost, pulseStart, pulseStop]);

  // 2000-char overflow → .txt attachment for rooms/channels too.
  const onSendAsFile = useCallback(async (blob: Blob & { name?: string }) => {
    const file = new File([blob], "message.txt", { type: "text/plain" });
    const clientId = crypto.randomUUID();
    const tempId = `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const body = encodeFileBody("message.txt");
    addTempRow({
      id: tempId,
      senderId: "me",
      senderUsername: meUsernameFromCache(qc),
      body,
      createdAt: new Date().toISOString(),
      status: "sending",
      clientId,
    });
    try {
      const msg = await withSendRetries(() =>
        sendRoomMedia(room, file, {
          kind: "file",
          durationMs: 0,
          caption: body,
          clientId,
          onProgress: setUploadPct("Sending file"),
        }),
      );
      patchTempRow(tempId, msg);
    } catch {
      showToast("Text file could not be sent");
    }
    clearUpload();
    setDraft("");
    try {
      localStorage.removeItem(draftKey);
    } catch {
      /* private mode */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, qc, showToast]);

  const sendFormBodyRoom = useCallback((body: string) => {
    setForm(null);
    send.mutate({ body, clientId: crypto.randomUUID() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send.mutate]);
  const [sel, setSel] = useState<{ start: number; end: number } | null>(null);
  const handleCopy = (m: SocialMessage) => {
    try {
      void navigator.clipboard.writeText(m.body);
      showToast("Copied");
    } catch {
      showToast("Copy failed");
    }
  };
  const doToggleReaction = (m: SocialMessage, emoji: string) => {
    // Poll votes (q{i} tokens) are single-choice: un-vote the previously
    // chosen option first (Telegram parity — the server toggle only flips
    // one token).
    if (/^q\d{1,2}$/.test(emoji)) {
      const prev = (m.reactions ?? []).find((r) => r.chosen && /^q\d{1,2}$/.test(r.emoji) && r.emoji !== emoji);
      if (prev) react.mutate({ messageId: m.id, emoji: prev.emoji });
    }
    react.mutate({ messageId: m.id, emoji });
  };

  // Scroll glue (message-list owns bottom truth).
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [stuckToBottom, setStuckToBottom] = useState(true);
  const bottomStateRef = useRef(true);
  const onBottomStateChange = useCallback((at: boolean) => {
    bottomStateRef.current = at;
    setStuckToBottom(at);
  }, []);
  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (!el) return;
    if (behavior === "smooth") el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else el.scrollTop = el.scrollHeight;
  }, []);
  useEffect(() => {
    // Land at the bottom on first paint + when send acks land.
    const id = requestAnimationFrame(() => scrollToBottom());
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);
  const lastLenRef = useRef(0);
  useEffect(() => {
    // Magnet: live arrival pulls the reader home with a glide while they're
    // near the seam; past ~1.5 viewports the message waits behind the badge.
    if (messages.length <= lastLenRef.current) return void (lastLenRef.current = messages.length);
    const el = scrollRef.current;
    const dist = el ? el.scrollHeight - el.scrollTop - el.clientHeight : 0;
    if (!el || dist <= el.clientHeight * 1.5) {
      const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      scrollToBottom(reduce ? "auto" : "smooth");
    }
    lastLenRef.current = messages.length;
  }, [messages.length, scrollToBottom]);

  const [jumpRequest, setJumpRequest] = useState<JumpRequest | null>(null);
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
      } catch { /* ignore */ }
    }, 500);
  };
  useEffect(() => clearPress, []);

  const [enterIds] = useState<Set<string>>(() => new Set());
  const listHandlersRef = useRef<MessageListHandlers>({
    onOpenMenu: (x, y, m) => setMenu({ x, y, m }),
    onToggleSelect: () => undefined,
    onToggleReaction: (m, emoji) => doToggleReaction(m, emoji),
    onRetry: (m) => {
      if (m.body) send.mutate({ body: m.body, clientId: m.clientId ?? crypto.randomUUID(), replaceId: m.id });
    },
    onHoldSelect: holdSelect,
    onClearPress: clearPress,
    onReplyJump: (_excerpt, id) => setJumpRequest({ id, n: Date.now() }),
    onLoadEarlier: () => void fetchNextPage(),
  });


  const typingLabel = typers.size === 0
    ? `${memberCount} member${memberCount === 1 ? "" : "s"}`
    : typers.size === 1 ? `${[...typers][0]} is typing…` : `${typers.size} members are typing…`;

  const togglingReactionBar = (m: SocialMessage, emoji: string) => doToggleReaction(m, emoji);

  return (
    <div className="MiddleColumn" data-room={room}>
      {/* Floating header pill (alpha: name + members/typing + back). */}
      <div className="pointer-events-none absolute inset-x-0 top-2 z-[8] flex justify-center px-3 max-lg:top-2 lg:top-3">
        <div className="pointer-events-auto flex h-[54px] max-w-[min(96%,560px)] items-center gap-2.5 rounded-full border border-tg-border bg-tg-bg/95 pl-3 pr-2 shadow-sm" style={{ backdropFilter: "blur(10px)" }}>
          <button onClick={onBack} className="flex h-9 w-9 -mr-1 items-center justify-center rounded-full text-tg-text transition-transform active:scale-90 lg:hidden" aria-label="Back to chats">
            <Icon name="ArrowLeft" size={20} />
          </button>
          <button
            onClick={onSwipeBack}
            className="relative flex min-w-0 items-center gap-2.5 rounded-full pr-2 transition-transform active:scale-95"
            aria-label={`Room ${name}`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#18181b]/10 text-sm font-bold text-[#18181b] dark:bg-white/10 dark:text-white">
              {meta?.avatarUrl
                ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={meta.avatarUrl} alt="" className="h-9 w-9 object-cover" loading="lazy" />
                )
                : name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="block min-w-0 flex-col items-start">
              <span className="block max-w-[220px] truncate text-left text-[15px] font-semibold text-tg-text">{name}</span>
              <span className={clsx("block text-left text-xs", typers.size > 0 ? "text-tg-accent" : "text-tg-sub")}>
                {typers.size === 0 ? (
                  typingLabel
                ) : (
                  <TypingStatus entry={{ name: [...typers][0], action: typerActions.get([...typers][0]!) ?? 0 }} />
                )}
              </span>
            </span>
          </button>
          {isChannel && <span className="ml-1 rounded-full border border-tg-border px-2 py-0.5 text-[11px] font-medium text-tg-sub">broadcast</span>}
        </div>
      </div>

      {/* Backlog */}
      <div className="relative flex min-h-0 flex-1 flex-col" style={{ paddingTop: 66 }}>
        {/* Titans parity: only a chat with NOTHING loaded may show the error
         * screen. A failed background poll must never blank out a rendered
         * conversation — stale pages stay on screen while retries run. */}
        {isError && messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <Icon name="Close" size={24} />
            <p className="text-[15px] font-semibold text-tg-text">Couldn&apos;t load messages</p>
            <button onClick={() => refetch()} className="h-10 rounded-full bg-[#18181b] px-6 text-sm font-bold text-[#fafafa] dark:bg-white dark:text-black transition-transform duration-100 active:scale-95">
              Retry
            </button>
          </div>
        ) : (
          <MessageList
            messages={messages}
            hitId={null}
            selecting={false}
            selected={new Set()}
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
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-[88px] right-5 z-[6] flex h-[54px] w-[54px] animate-[tg-menu-pop_0.15s_ease-out] items-center justify-center rounded-full border border-tg-border bg-tg-bg text-tg-sub transition-transform duration-100 active:scale-90"
        >
          <Icon name="ChevronDown" size={22} />
        </button>
      )}

      {/* Composer: channels gate to "broadcast only" with a disabled strip. */}
      {canPost ? (
        <Composer
          draft={draft}
          editing={null}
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
          onComposerKey={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              if (replyTo) setReplyTo(null);
            }
          }}
          onFocusComposer={() => undefined}
          onAttachOpen={setAttachOpen}
          onPhotoFiles={(files) => void onRoomMediaFile(files?.[0], "photo")}
          onDocFile={(f) => void onRoomMediaFile(f, "file")}
          onMusicFile={(f) => void onRoomMediaFile(f, "audio")}
          onSendAsFile={(blob) => void onSendAsFile(blob)}
          onPoll={() => setForm("poll")}
          onChecklist={() => setForm("checklist")}
          onDate={() => setForm("date")}
          onArticle={() => setForm("article")}
          onOpenStickers={() => undefined}
          onDice={handleSubmitDice}
          onTogglePanel={() => undefined}
          onSubmit={handleSubmit}
          onMicDown={onMicDown}
          onMicMove={onMicMove}
          onMicUp={onMicUp}
          onMicCancel={onMicCancel}
          onCancelVoice={cancelVoice}
          onFinishVoice={finishVoice}
          onCancelEdit={() => undefined}
          onCancelReply={() => setReplyTo(null)}
          onWrapQuote={() => setDraft((v) => `> ${v}`)}
          onWrapSelection={(marker) => setDraft((v) => {
            const s = sel?.start ?? v.length;
            const e2 = sel?.end ?? v.length;
            const sel1 = v.slice(0, s);
            const selText = v.slice(s, e2) || "text";
            const tail = v.slice(e2);
            return `${sel1}${marker}${selText}${marker}${tail}`;
          })}
          onClearFormatting={() => setDraft("")}
        />
      ) : (
        <div className="flex items-center justify-center border-t border-tg-border bg-tg-bg/95 px-4 py-4 text-[13px] text-tg-sub">
          Only admins can post in this channel.
        </div>
      )}

      {replyTo && (
        <div className="absolute inset-x-0 bottom-[76px] z-[7] mx-3 flex items-center gap-2 rounded-2xl border border-tg-border bg-tg-bg/95 px-3 py-2 text-xs text-tg-sub" style={{ backdropFilter: "blur(10px)" }}>
          <Icon name="Reply" size={14} />
          <span className="flex-1 truncate">
            Replying to <b className="text-tg-text">{replyTo.senderId === "me" ? "your" : replyTo.senderUsername || "their"} message</b> — {replyExcerpt(replyTo)}
          </span>
          <button onClick={() => setReplyTo(null)} className="rounded-full p-1 hover:bg-tg-hover" aria-label="Cancel reply">
            <Icon name="Close" size={16} />
          </button>
        </div>
      )}

      {uploadJob !== null && (
        <div className="pointer-events-none absolute bottom-[140px] left-1/2 z-[9] flex -translate-x-1/2 items-center gap-2 rounded-full border border-tg-border bg-tg-bg/95 px-3.5 py-1.5 text-xs font-medium text-tg-sub shadow-sm">
          <span>{uploadJob.label}</span>
          <span className="tabular-nums text-tg-accent">{uploadJob.pct}%</span>
        </div>
      )}
      {form === "poll" && <PollModal onClose={() => setForm(null)} onSend={sendFormBodyRoom} />}
      {form === "checklist" && <ChecklistModal onClose={() => setForm(null)} onSend={sendFormBodyRoom} />}
      {form === "date" && <DateModal onClose={() => setForm(null)} onSend={sendFormBodyRoom} />}
      {form === "article" && <ArticleModal onClose={() => setForm(null)} onSend={sendFormBodyRoom} />}
      {toast && (
        <div className="pointer-events-none absolute bottom-[140px] left-1/2 z-[9] -translate-x-1/2 rounded-full bg-[#18181b]/90 px-4 py-2 text-xs font-medium text-[#fafafa] dark:bg-white/90 dark:text-black">
          {toast}
        </div>
      )}

      {menu && (
        <MessageMenu
          x={menu.x}
          y={menu.y}
          m={menu.m}
          mine={menu.m.senderId === "me"}
          isPinned={false}
          onClose={() => setMenu(null)}
          onCopy={() => { handleCopy(menu.m); setMenu(null); }}
          onCopyImage={() => { void 0; setMenu(null); }}
          onDownload={() => setMenu(null)}
          onEdit={() => setMenu(null)}
          onDelete={() => setMenu(null)}
          onReply={() => { setReplyTo(menu.m); setMenu(null); requestAnimationFrame(() => inputRef.current?.focus()); }}
          onPin={() => setMenu(null)}
          onForward={() => setMenu(null)}
          onSelectMode={() => setMenu(null)}
          onToggleReaction={(emoji) => { togglingReactionBar(menu.m, emoji); setMenu(null); }}
          onBigEffect={() => setMenu(null)}
          onSave={() => setMenu(null)}
        />
      )}
    </div>
  );

  function handleSubmitDice() {
    // Telegram dice: the roll animation renders in the message bubble
    // (AnimEmoji determinism — see emoji-art.tsx hash). Roll = dice body.
    if (send.isPending) return;
    setDraft("");
    send.mutate({ body: "🎲", clientId: crypto.randomUUID() });
  }
}

function groupNameHint(room: string) {
  return room.replace(/^g:/, "").replace(/-/g, " ");
}
function channelNameHint(room: string) {
  return room.replace(/^c:/, "").replace(/-/g, " ");
}
