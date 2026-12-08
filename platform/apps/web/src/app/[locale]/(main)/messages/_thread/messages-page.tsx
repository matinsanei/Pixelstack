/* Messages route orchestration: list + thread + panels + sheets. */
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import useSwipeGesture from "@/shared/hooks/useSwipeGesture";
import useIsMobile from "@/shared/hooks/useIsMobile";
import { TgIconButton, TgToast, tgSearchBox, NO_INPUT_RING } from "../tg-ui";
import { useAuth } from "@/core/providers/AuthContext";
import { useConversationsQuery, useMutedUsernamesQuery, useOwnProfileQuery, useRoomsQuery } from "@/features/social/queries";
import { SavedMessagesView } from "@/features/social/SavedMessages";
import { MusicBar } from "./music-bar";
import { rtClient } from "@/features/social/realtime-client";
import { useQueryClient } from "@tanstack/react-query";
import { socialKeys } from "@/features/social/queries";
import { DEFAULT_WALLPAPER, wallpaperStyle, loadWallpaper, type Wallpaper } from "./wallpaper";
import { isBotConvo, isGroupConvo, FolderRail, HamburgerIcon, MainMenu, NewChatFab, type ChatFolder } from "./chrome";
import { NewChatSheet, ContactsSheet, CreateSpaceSheet } from "./spaces";
import { ConversationRow } from "./chat-row";
import { ThreadView } from "./thread-view";
import { RoomThread } from "./room-view";
import { SidePanel, ProfilePane } from "./panels";
import type { SocialConversation, SocialMessage, ThreadPage, RoomThreadPage, RoomEntry } from "@/features/social/types";

/**
 * GlassNavRail — three floating glassmorphic shortcuts on the chat-list's
 * right wall (Profile / Feed / Explore). Frosted glass in BOTH themes:
 * light wallpaper gets a light frost, dark gets the classic white film.
 * Sizes descend by phone-slot hierarchy (48/44/40), corners step down
 * proportionally, and the module slides IN from the right on mount
 * (100ms stagger) and OUT the same side whenever the list is covered.
 */
function GlassNavRail({ hidden, username }: { hidden: boolean; username?: string }) {
  const items = [
    { href: username ? `/u/${username}` : "/auth", icon: "User" as const, label: "My profile", box: "h-12 w-12 rounded-[15px]", iconSize: 22 },
    { href: "/feed", icon: "Home" as const, label: "Main feed", box: "h-11 w-11 rounded-[13px]", iconSize: 20 },
    { href: "/explore", icon: "Compass" as const, label: "Explore", box: "h-10 w-10 rounded-[12px]", iconSize: 18 },
  ];
  return (
    <div
      aria-label="Quick navigation"
      className={`fixed bottom-[19%] right-3 z-[1] flex flex-col items-center gap-2.5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(.29,.81,.27,.99)] ${
        hidden ? "pointer-events-none translate-x-[calc(100%+20px)] opacity-0" : ""
      }`}
    >
      {items.map((it, i) => (
        <Link
          key={it.href}
          href={it.href}
          aria-label={it.label}
          title={it.label}
          className={`glass-rail-btn flex items-center justify-center border bg-white/50 text-zinc-900 backdrop-blur-xl shadow-[0_6px_20px_rgba(0,0,0,0.14)] dark:bg-white/10 dark:text-white transition-colors duration-200 hover:bg-white/70 dark:hover:bg-white/20 active:scale-[0.96] border-white/60 dark:border-white/25 ${it.box}`}
          style={{ animationDelay: `${i * 100}ms` }}
        >
          <Icon name={it.icon} size={it.iconSize} />
        </Link>
      ))}
    </div>
  );
}

export default function MessagesPage() {
  const { user, isLoading } = useAuth();
  const { data: conversations, isLoading: convosLoading } = useConversationsQuery(!!user);
  // Rooms (groups g:* / channels c:*) live in their own endpoint; they ride
  // the SAME chat list as SocialConversation-shaped rows so sorting, search
  // and folder filters keep a single source of truth.
  const { data: rooms } = useRoomsQuery(!!user);
  const { data: ownProfile } = useOwnProfileQuery();
  const qc = useQueryClient();
  // Live identity for the push fast-lane (effect closure would go stale
  // when the profile loads after mount — a ref never does).
  const meRef = useRef("");
  meRef.current =
    (ownProfile as { username?: string } | undefined)?.username ??
    (user as unknown as { username?: string } | null)?.username ??
    "";
  // Realtime push (rt.v1 WS): Msg/Read/Reaction/Connected frames invalidate
  // caches instantly (<300ms delivery). REST polling stays as the fallback
  // when the socket is down. Disconnect on logout/unmount.
  useEffect(() => {
    if (!user) return;
    const off = rtClient.onFrame((frame) => {
      switch (frame.type) {
        case "msg": {
          if (frame.msg.room) {
            // Room fast-lane: patch the OPEN room cache directly — the fan
            // mirrors the row shape, so the bubble lands in wire time
            // (<300ms), not poll cadence. Dedupes by id/clientId like DM.
            const room = frame.msg.room;
            const rkey = socialKeys.roomThread(room);
            const rdata = qc.getQueryData<{ pages: RoomThreadPage[] }>(rkey);
            const meR = meRef.current;
            const row: SocialMessage = {
              id: frame.msg.id,
              senderId: frame.msg.from === meR ? "me" : "them",
              senderUsername: frame.msg.from,
              body: frame.msg.body,
              url: frame.msg.url || undefined,
              thumbUrl: frame.msg.thumbUrl || undefined,
              spoiler: frame.msg.spoiler,
              edited: frame.msg.edited,
              durationMs: frame.msg.durationMs || undefined,
              createdAt: new Date(frame.msg.createdAtMs).toISOString(),
              clientId: frame.msg.clientId || undefined,
            };
            if (rdata?.pages?.length) {
              const dup = rdata.pages.some((p) =>
                p.messages.some(
                  (x) =>
                    x.id === row.id ||
                    (row.clientId != null && x.clientId != null && x.clientId === row.clientId),
                ),
              );
              if (!dup) {
                const pages = rdata.pages.map((p, i) =>
                  i === 0 ? { ...p, messages: [...p.messages, row] } : p,
                );
                qc.setQueryData(rkey, { ...rdata, pages });
              }
            }
            qc.invalidateQueries({ queryKey: rkey });
            qc.invalidateQueries({ queryKey: socialKeys.rooms });
            break;
          }
          // Priority lane: apply the pushed message DIRECTLY to the thread
          // cache instead of waiting for invalidate→refetch roundtrip.
          // Receive latency drops from poll cadence to wire time, and no
          // refetch churn touches the list (flicker-free). Deduped by id +
          // clientId, so echoes collapse with optimistic bubbles.
          const m = frame.msg;
          const me = meRef.current;
          const other = m.from === me ? m.to : m.from;
          // Thread cache keys are case-sensitive; usernames are canonical
          // lowercase, but match defensively across every open thread.
          const findThreadKey = () => {
            const all = qc
              .getQueryCache()
              .findAll({ queryKey: ["social", "thread"] });
            const hit = all.find(
              (q) =>
                typeof q.queryKey[2] === "string" &&
                (q.queryKey[2] as string).toLowerCase() === other.toLowerCase(),
            );
            return hit?.queryKey ?? null;
          };
          const key = findThreadKey();
          if (other && key) {
            const row: SocialMessage = {
              id: m.id,
              senderId: m.from === me ? "me" : "them",
              body: m.body,
              url: m.url || undefined,
              thumbUrl: m.thumbUrl || undefined,
              spoiler: m.spoiler,
              edited: m.edited,
              createdAt: new Date(m.createdAtMs).toISOString(),
              clientId: m.clientId || undefined,
            };
            const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
            if (data?.pages?.length) {
              const dup = data.pages.some((p) =>
                p.messages.some(
                  (x) =>
                    x.id === m.id ||
                    (m.clientId !== "" && x.clientId != null && x.clientId === m.clientId),
                ),
              );
              if (!dup) {
                const pages = data.pages.map((p, i) =>
                  i === 0 ? { ...p, messages: [...p.messages, row] } : p,
                );
                qc.setQueryData(key, { ...data, pages });
              }
            }
            qc.invalidateQueries({ queryKey: key });
          } else {
            qc.invalidateQueries({ queryKey: socialKeys.thread(frame.msg.from) });
          }
          qc.invalidateQueries({ queryKey: socialKeys.conversations });
          break;
        }

        case "typing": {
          // DM (room === "") keeps the legacy event; room typing carries the
          // room id so RoomThread listeners can route without a lookup.
          window.dispatchEvent(new CustomEvent("artemify:rt-typing", { detail: { from: frame.from, room: frame.room, action: frame.action } }));
          break;
        }
        case "read": {
          // Surgical read-sync: the reader IS the thread partner — one key,
          // not the family. (Whole-family invalidate here meant every
          // background thread refetched per read receipt.)
          const readBy = frame.by.toLowerCase();
          if (readBy) {
            qc.invalidateQueries({ queryKey: socialKeys.thread(readBy) });
            qc.invalidateQueries({ queryKey: socialKeys.conversations });
          }
          break;
        }
        case "reaction": {
          if (frame.room) {
            // Room reactions arrive with the viewer-relative summary — patch
            // the row IN PLACE (zero refetch, zero flicker).
            const rkey = socialKeys.roomThread(frame.room);
            const rdata = qc.getQueryData<{ pages: RoomThreadPage[] }>(rkey);
            if (rdata?.pages) {
              const pages = rdata.pages.map((p) => ({
                ...p,
                messages: p.messages.map((m) =>
                  m.id === frame.messageId ? { ...m, reactions: frame.reactions } : m,
                ),
              }));
              qc.setQueryData(rkey, { ...rdata, pages });
            }
            qc.invalidateQueries({ queryKey: rkey });
            break;
          }
          // DM ReactionEv carries only ids — find the ONE cached thread that
          // contains the reacted message and refresh just it. Background
          // threads converge on their next open (stale refetch), so
          // remaining blind here costs nothing.
          const touchId = frame.messageId;
          if (touchId) {
            const threads = qc.getQueryCache().findAll({ queryKey: ["social", "thread"] });
            for (const q of threads) {
              const data = qc.getQueryData<{ pages: ThreadPage[] }>(q.queryKey);
              if (data?.pages?.some((p) => p.messages.some((m) => m.id === touchId))) {
                qc.invalidateQueries({ queryKey: q.queryKey });
                qc.invalidateQueries({ queryKey: socialKeys.conversations });
                break;
              }
            }
          }
          break;
        }
        case "presence":
          window.dispatchEvent(new CustomEvent("artemify:rt-presence", { detail: { user: frame.user, online: frame.online } }));
          break;
        default:
          break;
      }
    });
    rtClient.connect();
    return () => {
      off();
      rtClient.disconnect();
    };
  }, [user, qc]);
  const [active, setActive] = useState<SocialConversation | null>(null);
  // Remount token: re-selecting the already-open chat bumps this, forcing
  // ThreadView to remount (fresh fetch, bottom landing). Without it a tap on
  // the active row is a same-object no-op, so a stuck thread (failed fetch,
  // empty cache) could never be revived except by detouring elsewhere.
  const [threadNonce, setThreadNonce] = useState(0);
  // Mobile: whether the chat list is pulled over the active thread.
  const [mobileListOpen, setMobileListOpen] = useState(false);
  // Thread entrance: on mobile the thread mounts parked just off the trailing
  // edge, then a frame later slides to rest — over the (stationary, opaque)
  // list. Because the thread carries its own wallpaper it fully covers the
  // list as it travels, so nothing ever blanks out mid-transition.
  const [threadIn, setThreadIn] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const isMobile = useIsMobile();
  const listColRef = useRef<HTMLDivElement>(null);
  const threadColRef = useRef<HTMLDivElement>(null);
  const openLane = (fn: () => void) => {
    setThreadIn(false);
    fn();
  };
  useEffect(() => {
    if (!active && !showSaved) {
      setThreadIn(false);
      return undefined;
    }
    const raf = requestAnimationFrame(() => setThreadIn(true));
    return () => cancelAnimationFrame(raf);
    // threadNonce re-runs the entrance for same-chat re-taps — without it the
    // pane stays parked off-screen (translate-x-full) on the identical object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.partnerUsername, showSaved, threadNonce]);

  // Mobile lane navigation. The panes own their slide via CSS transforms
  // (see `.tg-pane-list` / `.tg-pane-thread`), so the gestures only decide
  // the target lane — never fight the transition with inline styles.
  // Thread drag: the WHOLE chat page is grabbable (Telegram-style) — the pane
  // follows the finger 1:1 revealing the stationary list underneath, then
  // snaps to the nearer side on release (or flick-velocity commits early).
  // Interactive zones are excluded so drags never start on buttons/links/
  // the composer; vertical scrolling keeps ownership via the hook's axis lock.
  const dragPaneCleanupRef = useRef<number | null>(null);
  const paneEl = () => threadColRef.current;
  const clearInlineDrag = () => {
    const pane = paneEl();
    if (!pane) return;
    // Hand the transform back to the class system (translate-x-0/full).
    pane.style.transition = "";
    pane.style.transform = "";
  };
  useEffect(() => () => {
    if (dragPaneCleanupRef.current !== null) window.clearTimeout(dragPaneCleanupRef.current);
  }, []);
  // After a snap the class system owns the resting transform; the inline
  // value only needs to survive the 300ms pane transition.
  const scheduleInlineDragClear = () => {
    if (dragPaneCleanupRef.current !== null) window.clearTimeout(dragPaneCleanupRef.current);
    dragPaneCleanupRef.current = window.setTimeout(() => {
      dragPaneCleanupRef.current = null;
      clearInlineDrag();
    }, 340);
  };
  useSwipeGesture(threadColRef, {
    itemSelector: ".tg-pane-thread",
    excludedSelector: "button, a, input, textarea, select, [contenteditable='true']",
    axis: "x",
    direction: "positive",
    threshold: 96,
    lockThreshold: 12,
    maxOffset: 4000,
    resistance: 1,
    pointerTypes: ["touch", "pen"],
    disabled: !isMobile || !active,
    onMove({ dx }) {
      const pane = paneEl();
      if (!pane) return;
      pane.style.transition = "none";
      pane.style.transform = `translateX(${Math.max(0, dx)}px)`;
    },
    onEnd({ dx, velocity, passed }) {
      const pane = paneEl();
      if (!pane) return;
      const width = pane.clientWidth || window.innerWidth;
      // Commit when dragged past ~30% of the pane, or flicked rightwards.
      const commit = passed || dx > width * 0.3 || (velocity > 480 && dx > 60);
      pane.style.transition = "";
      pane.style.transform = commit ? "translateX(100%)" : "translateX(0)";
      if (commit) setMobileListOpen(true);
      scheduleInlineDragClear();
    },
    onCancel() {
      const pane = paneEl();
      if (!pane) return;
      pane.style.transition = "";
      pane.style.transform = "translateX(0)";
      scheduleInlineDragClear();
    },
  });
  useSwipeGesture(listColRef, {
    itemSelector: ".tg-pane-list",
    startPredicate: (e) => !!e.target && !!(e.target as HTMLElement).closest(".tg-list-header"),
    axis: "x",
    direction: "negative",
    threshold: 64,
    maxOffset: 4000,
    resistance: 1,
    pointerTypes: ["touch", "pen"],
    disabled: !isMobile || !(active || showSaved),
    // Pull-back also follows the finger: the thread parks at translate-x-full
    // and the drag scrubs it the rest of the way in — 1:1 tracking, then a
    // nearest-side snap, identical contract to the swipe-out gesture above.
    onMove({ dx }) {
      const pane = paneEl();
      if (!pane) return;
      pane.style.transition = "none";
      pane.style.transform = `translateX(calc(100% + ${Math.min(0, dx)}px))`;
    },
    onEnd({ dx, velocity, passed }) {
      const pane = paneEl();
      if (!pane) return;
      const width = pane.clientWidth || window.innerWidth;
      // Commit when dragged past ~30% of the pane, or flicked leftwards.
      const commit = passed || -dx > width * 0.3 || (velocity < -480 && -dx > 60);
      pane.style.transition = "";
      pane.style.transform = commit ? "translateX(0)" : "translateX(100%)";
      if (commit) setMobileListOpen(false);
      scheduleInlineDragClear();
    },
    onCancel() {
      const pane = paneEl();
      if (!pane) return;
      pane.style.transition = "";
      pane.style.transform = "translateX(100%)";
      scheduleInlineDragClear();
    },
  });

  const [showNewChat, setShowNewChat] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const router = useRouter();
  // Mobile keyboard: shrink the page to the VISUAL viewport (the area above
  // the keyboard) instead of letting the thread scroll underneath it. The
  // composer then rides just above the keyboard, Telegram-style. Desktop
  // and non-supporting browsers keep 100dvh via the CSS fallback.
  //
  // Hard-gated to mobile, and only when the visual viewport is meaningfully
  // smaller than the layout viewport (i.e. a real on-screen keyboard). Desktop
  // and browser/pinch zoom leave the two in step (only `scale` changes), so
  // zooming no longer collapses the page height.
  useEffect(() => {
    if (!isMobile) {
      document.documentElement.style.removeProperty("--vv-h");
      return undefined;
    }
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const apply = () => {
      if (vv.scale === 1 && window.innerHeight - vv.height > 120) {
        document.documentElement.style.setProperty("--vv-h", `${vv.height}px`);
      } else {
        document.documentElement.style.removeProperty("--vv-h");
      }
    };
    apply();
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
      document.documentElement.style.removeProperty("--vv-h");
    };
  }, [isMobile]);
  // Server mute list → write through to the localStorage instant cache so
  // conversation badges + thread toggles agree on every device.
  const { data: serverMutedNames } = useMutedUsernamesQuery();
  useEffect(() => {
    if (!serverMutedNames) return;
    try {
      const known = new Set<string>();
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith("dm-muted:")) known.add(k.slice("dm-muted:".length));
      }
      for (const u of serverMutedNames) {
        if (!known.has(u)) localStorage.setItem(`dm-muted:${u}`, "1");
      }
    } catch {
      /* ignore */
    }
  }, [serverMutedNames]);
  const [folder, setFolder] = useState<ChatFolder>("all");
  const [rightPane, setRightPane] = useState<"symbol" | "profile" | null>("symbol");
  // Closed by default: opening a chat must never pop the emoji panel.
  const [panelOpen, setPanelOpen] = useState(false);
  const [symbolTab, setSymbolTab] = useState<"emoji" | "stickers" | "gifs">("emoji");

  // Left column UI state (telegram-tt LeftMain parity).
  const [menuOpen, setMenuOpen] = useState(false);
  const [leftToast, setLeftToast] = useState<string | null>(null);
  const leftToastTimer = useRef<number | null>(null);
  const showLeftToast = (t: string) => {
    setLeftToast(t);
    if (leftToastTimer.current !== null) window.clearTimeout(leftToastTimer.current);
    leftToastTimer.current = window.setTimeout(() => setLeftToast(null), 2400);
  };
  useEffect(() => {
    return () => {
      if (leftToastTimer.current !== null) window.clearTimeout(leftToastTimer.current);
    };
  }, []);

  // Panels stay mounted and collapse by width (CSS transition), so open and
  // close are symmetric — no mount flash, no snap, no timers.
  const closePanel = () => setPanelOpen(false);
  const [search, setSearch] = useState("");
  const [wallpaper, setWallpaper] = useState<Wallpaper>(() => {
    try {
      return loadWallpaper();
    } catch {
      return DEFAULT_WALLPAPER;
    }
  });

  const onWallpaper = (w: Wallpaper) => {
    setWallpaper(w);
    try {
      localStorage.setItem("dm-wallpaper", JSON.stringify(w));
    } catch {
      /* ignore */
    }
  };

  // ── URL/hash routing hooks ──
  // ALL hooks must run on every render — the isLoading/!user guards below
  // must never sit between an earlier and later hook, or React throws
  // "Rendered more hooks than during the previous render" on refresh
  // (mount paints with the loading guard, then the authed render grows
  // the hook roster). Stable refs let the effects reach handlers that
  // still live below the guards.
  // The open chat gets its own addressable URL like Telegram Web
  // (/messages#username — Telegram pins the peer in the fragment too):
  // deep-linkable, Back returns to the previous chat, reloads reopen it.
  const openThreadForRef = useRef<(uname: string, displayName?: string) => void>(() => {});
  const activeRef = useRef(active);
  activeRef.current = active;
  const restoredRef = useRef(false);

  // Handlers + the conversations backing array live ABOVE the guards too:
  // the restore/popstate effects below may fire on the mount commit while
  // the query is disabled pre-auth (convosLoading false immediately), so
  // the ref must already point at the real handler — a placeholder noop
  // would swallow the deep-link open and leave the chat closed (and
  // restoredRef consumed forever).
  const roomRows: SocialConversation[] = useMemo(() => {
    if (!rooms?.length) return [];
    return rooms.map((r) => ({
      partnerUsername: r.room,
      partnerDisplayName: r.name || r.room.replace(/^[gc]:/, "").replace(/-/g, " "),
      partnerAvatarUrl: r.avatarUrl,
      lastBody: r.lastMessage?.body ?? "",
      lastAt: r.lastMessage?.createdAt ?? "",
      lastMine: !!r.lastMessage && r.lastMessage.senderUsername === meRef.current,
      lastReadAt: null,
      unreadCount: 0,
    }));
  }, [rooms]);
  const allConvos = useMemo(
    () => [...(conversations ?? []), ...roomRows],
    [conversations, roomRows],
  );
  const openThreadFor = (uname: string, displayName?: string) => {
    setThreadIn(false);
    setShowSaved(false);
    setShowNewChat(false);
    setMobileListOpen(false);
    const existing = allConvos.find((c) => c.partnerUsername.toLowerCase() === uname.toLowerCase());
    if (existing) {
      if (active?.partnerUsername.toLowerCase() === existing.partnerUsername.toLowerCase()) {
        // Same chat re-tapped: remount for a clean fetch + bottom landing.
        setThreadNonce((n) => n + 1);
        return;
      }
      setActive(existing);
      return;
    }
    setActive({
      partnerUsername: uname,
      partnerDisplayName: displayName || uname,
      partnerAvatarUrl: "",
      lastBody: "",
      lastAt: new Date().toISOString(),
      lastMine: false,
      lastReadAt: null,
      unreadCount: 0,
    });
  };
  // Wire the stable ref BEFORE any above effect can fire (see the note).
  openThreadForRef.current = openThreadFor;

  useEffect(() => {
    const onPop = () => {
      let h = "";
      try {
        h = decodeURIComponent(window.location.hash.replace(/^#/, ""));
      } catch {
        /* ignore */
      }
      if (!h) {
        setActive(null);
        setShowSaved(false);
        setMobileListOpen(false);
        return;
      }
      if (h === "saved") {
        setActive(null);
        setShowSaved(true);
        return;
      }
      if (activeRef.current?.partnerUsername.toLowerCase() === h.toLowerCase()) return;
      setShowSaved(false);
      openThreadForRef.current(h);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh persistence: reopen the last thread after reload. Priority:
  // URL fragment (#username, shareable/deep-linkable) → per-tab fallback.
  // Explicit back-to-list clears both, so a closed chat stays closed.
  useEffect(() => {
    if (convosLoading || active || showSaved || restoredRef.current) return;
    restoredRef.current = true;
    let h = "";
    try {
      h = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    } catch {
      /* ignore */
    }
    if (h === "saved") {
      setShowSaved(true);
      return;
    }
    if (h) {
      openThreadForRef.current(h);
      return;
    }
    try {
      const uname = sessionStorage.getItem("rt-active-chat");
      if (uname) openThreadForRef.current(uname);
    } catch {
      /* private mode */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convosLoading]);

  // Keep the fragment glued to the open view (push on open so Back walks
  // chat history; replace when closed so the entry doesn't duplicate).
  // The priming guard is load-bearing: on the MOUNT commit the state
  // (active) still lags behind the fragment while the restore effect is
  // opening the chat — writing here would erase #username and the storage
  // fallback before the restore materializes (refresh closes the chat).
  const hashSyncPrimedRef = useRef(false);
  useEffect(() => {
    if (!hashSyncPrimedRef.current) {
      hashSyncPrimedRef.current = true;
      return;
    }
    const uname = active?.partnerUsername ?? null;
    try {
      if (uname) sessionStorage.setItem("rt-active-chat", uname);
      else sessionStorage.removeItem("rt-active-chat");
    } catch {
      /* private mode */
    }
    const want = showSaved ? "saved" : uname;
    let cur = "";
    try {
      cur = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    } catch {
      /* ignore */
    }
    if (cur === (want ?? "")) return;
    try {
      const base = `${window.location.pathname}${window.location.search}`;
      if (want) window.history.pushState(null, "", `${base}#${encodeURIComponent(want)}`);
      else window.history.replaceState(null, "", base);
    } catch {
      /* ignore */
    }
  }, [active?.partnerUsername, showSaved]);

  if (isLoading) {
    return (
      <main dir="ltr" className="mx-auto flex h-dvh max-w-none flex-col">
        <div className="tg flex min-h-0 flex-1 items-center justify-center">
          <p style={{ color: "var(--color-text-secondary)" }}>Loading…</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main dir="ltr" className="relative mx-auto flex h-dvh max-w-2xl flex-col items-center justify-center overflow-hidden px-3">
        {/* Brand atmosphere (shared with error/not-found states) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(480px 260px at 50% 34%, var(--color-active-soft), transparent 70%)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.18] dark:opacity-[0.12]"
          style={{
            backgroundImage:
              'radial-gradient(circle, color-mix(in srgb, currentColor 18%, transparent) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(380px 280px at 50% 40%, black, transparent)',
          }}
        />
        <div
          className="tab-swap relative z-10 w-full max-w-sm overflow-hidden rounded-3xl border p-10 text-center"
          style={{
            background: 'var(--color-background)',
            borderColor: 'var(--color-border)',
            boxShadow: '0 20px 50px var(--color-active-soft)',
          }}
        >
          <div
            className="mx-auto mb-5 inline-flex rounded-2xl p-4"
            style={{
              background: 'var(--color-active-soft)',
              boxShadow: 'inset 0 0 0 1px var(--color-border), 0 10px 30px var(--color-active-soft)',
            }}
          >
            <Icon name="Send" size={32} color="var(--color-active)" />
          </div>
          <p className="font-bold text-[var(--color-text-primary)]">Sign in to view messages.</p>
          <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">
            Your conversations are waiting for you.
          </p>
          <Link
            href="/auth/login"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-active)] px-8 py-3 text-sm font-bold text-white transition-transform active:scale-[0.96]"
          >
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  const counts: Record<ChatFolder, number> = {
    all: allConvos.length,
    unread: allConvos.filter((c) => c.unreadCount > 0).length,
    bots: allConvos.filter(isBotConvo).reduce((n, c) => n + c.unreadCount, 0),
    groups: allConvos.filter(isGroupConvo).reduce((n, c) => n + c.unreadCount, 0),
  };
  const totalUnread = allConvos.reduce((n, c) => n + c.unreadCount, 0);

  const q = search.trim().toLowerCase();
  const visible = allConvos.filter((c) => {
    if (folder === "unread" && c.unreadCount === 0) return false;
    if (folder === "bots" && !isBotConvo(c)) return false;
    if (folder === "groups" && !isGroupConvo(c)) return false;
    if (q && !`${c.partnerDisplayName} ${c.partnerUsername} ${c.lastBody}`.toLowerCase().includes(q)) return false;
    return true;
  });

  // Row tap: same-chat re-taps remount the thread (revive + bottom
  // landing) instead of no-op-ing on the identical object.
  const selectConvo = (c: SocialConversation) => {
    if (active?.partnerUsername.toLowerCase() === c.partnerUsername.toLowerCase()) {
      openLane(() => {
        setShowSaved(false);
        setMobileListOpen(false);
        setThreadNonce((n) => n + 1);
      });
      return;
    }
    openLane(() => { setShowSaved(false); setMobileListOpen(false); setActive(c); });
  };

  const startNewMessage = () => {
    setShowNewChat(true);
  };

  return (
    <main dir="ltr" className="mx-auto flex max-w-none flex-col" style={{ height: "var(--vv-h, 100dvh)" }}>
      <div className="tg flex min-h-0 flex-1">
        <div className="app-wallpaper doodles" aria-hidden="true" style={wallpaperStyle(wallpaper)} />
        <div ref={listColRef} className={clsx("tg-pane-list relative z-[1] flex min-h-0 w-[78vw] shrink-0 flex-col overflow-hidden bg-tg-bg", "lg:mb-2.5 lg:ml-2.5 lg:mt-2.5 lg:w-[22.5rem] lg:rounded-2xl lg:border lg:border-tg-border")}>
          {/* Left header (LeftMainHeader parity): hamburger + ONE search. The
              old double header — brand strip wordmark + a second search/hamburger
              in its route links — read as duplicated chrome; route navigation
              lives in the menu drawer now. ~56px reclaimed on mobile. */}
          <div className="tg-list-header shrink-0 bg-tg-bg">
            <div className="flex h-14 items-center gap-0.5 px-2 py-2 pl-[13px]">
              <TgIconButton label={menuOpen ? "Close menu" : "Open menu"} title="Menu" active={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                <HamburgerIcon open={menuOpen} />
              </TgIconButton>
              <div className="min-w-0 flex-1">
                <div className={tgSearchBox()}>
                  <Icon name="Search" size={16} />
                  <input
                    id="tg-left-search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search"
                    aria-label="Search chats"
                    autoComplete="off"
                    style={NO_INPUT_RING}
                    className="w-full bg-transparent font-[inherit] text-[15px] text-tg-text outline-none placeholder:text-tg-sub"
                  />
                  {search && (
                    <button aria-label="Clear search" onClick={() => setSearch("")} className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-tg-hover text-tg-sub">
                      <Icon name="Close" size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
          {menuOpen && (
            <MainMenu
              onClose={() => setMenuOpen(false)}
              onToast={(t) => { setMenuOpen(false); showLeftToast(t); }}
              onOpenSaved={() => { setThreadIn(false); setActive(null); setShowSaved(true); }}
              onOpenContacts={() => setShowContacts(true)}
              onNewGroup={() => setShowCreateGroup(true)}
              onNewChannel={() => setShowCreateChannel(true)}
              displayName={(ownProfile as { displayName?: string } | undefined)?.displayName ?? (user as { displayName?: string })?.displayName ?? ""}
              username={(ownProfile as { username?: string } | undefined)?.username ?? (user as { username?: string })?.username ?? ""}
            />
          )}
          <FolderRail folder={folder} setFolder={setFolder} counts={counts} />
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-[72px] pt-1">
              {convosLoading &&
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="mb-0.5 animate-[tg-fade-in_0.15s_ease-out]">
                    <div className="flex w-full items-center gap-2 rounded-2xl p-[9px]">
                      <span className="skeleton h-[54px] w-[54px] shrink-0 rounded-full" aria-hidden="true" />
                      <span className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
                        <span className="skeleton h-4 w-2/5 rounded-md" aria-hidden="true" />
                        <span className="skeleton h-3.5 w-4/5 rounded-md" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                ))}
              {!convosLoading && visible.length === 0 && (
                <p className="px-3 py-8 text-center text-sm text-tg-sub">
                  {folder === "unread" ? "No unread chats." : folder === "bots" ? "No bots yet." : folder === "groups" ? "No groups yet." : q ? `No results for "${search.trim()}".` : "No conversations yet."}
                </p>
              )}
              {visible.map((c) => (
                <ConversationRow
                  key={c.partnerUsername}
                  convo={c}
                  active={active?.partnerUsername === c.partnerUsername}
                  onSelect={() => selectConvo(c)}
                />
              ))}
          </div>
          <NewChatFab
            onNewMessage={startNewMessage}
            onNewGroup={() => setShowCreateGroup(true)}
            onNewChannel={() => setShowCreateChannel(true)}
          />
          {/* List-only lane (mobile, list actually visible): glass mini player
              floats above the FAB — same hub snapshot, so the song keeps going
              while you browse the chat list. Hidden while a chat is slid over
              the list (the thread's dock capsule shows there instead). */}
          {(mobileListOpen || !active) && <MusicBar variant="float" />}
          {/* Rail visibility mirrors MusicBar: show exactly when the list
              pane is actually on screen (no thread covering it). Keeping
              `active` truthy on mobile-after-back no longer hides it. */}
          <GlassNavRail hidden={!(!active || mobileListOpen)} username={
              (ownProfile as { username?: string } | undefined)?.username ??
              (user as { username?: string } | undefined)?.username ??
              undefined
            }
          />
          {leftToast && (
            <TgToast text={leftToast} />
          )}
        </div>

        <div ref={threadColRef} key={active?.partnerUsername ?? "empty"} className={clsx("tg-pane-thread relative min-h-0 min-w-0 flex-1 flex-col max-lg:absolute max-lg:inset-0 max-lg:z-[2] max-lg:transition-transform max-lg:duration-[300ms] max-lg:ease-[cubic-bezier(.29,.81,.27,.99)]", (active || showSaved) ? "flex" : "hidden", (mobileListOpen || !threadIn) ? "max-lg:translate-x-full" : "max-lg:translate-x-0")}>
          {/* The thread carries its own opaque wallpaper so, on mobile, it can
              slide in over the stationary list and fully cover it the whole way
              (no blank gap, no wallpaper flashing through). */}
          <div className="app-wallpaper doodles in-pane hidden max-lg:block" aria-hidden="true" style={wallpaperStyle(wallpaper)} />
          <div className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col">
          {showSaved ? (
            <SavedMessagesView
              onBack={() => setShowSaved(false)}
              onOpenChat={(uname) => openThreadFor(uname)}
            />
          ) : active && isRoomId(active.partnerUsername) ? (
            <RoomThread
              key={`${active.partnerUsername}:${threadNonce}`}
              room={active.partnerUsername}
              meta={rooms?.find((r) => r.room === active.partnerUsername)}
              onBack={() => { if (isMobile) setMobileListOpen(true); else { setMobileListOpen(false); setActive(null); } }}
              onSwipeBack={() => setMobileListOpen(true)}
              wallpaper={wallpaper}
            />
          ) : active ? (
            <ThreadView
              key={`${active.partnerUsername}:${threadNonce}`}
              username={active.partnerUsername}
              displayName={active.partnerDisplayName}
              avatarUrl={active.partnerAvatarUrl}
              onBack={() => { if (isMobile) setMobileListOpen(true); else { setMobileListOpen(false); setActive(null); } }}
              onSwipeBack={() => setMobileListOpen(true)}
              onTogglePanel={() => {
                if (rightPane === "symbol" && panelOpen) closePanel();
                else {
                  setRightPane("symbol");
                  setPanelOpen(true);
                }
              }}
              panelOpen={panelOpen && rightPane === "symbol"}
              onClosePanel={closePanel}
              onOpenStickers={() => {
                setSymbolTab("stickers");
                setRightPane("symbol");
                setPanelOpen(true);
              }}
              convos={allConvos}
              wallpaper={wallpaper}
              onOpenProfile={() => {
                setRightPane("profile");
                setPanelOpen(true);
              }}
            />
          ) : (
            <div className="MiddleColumn">
              <div className="relative z-[1] flex flex-1 items-center justify-center text-sm" style={{ color: "var(--color-text-secondary)" }}>
                Select a chat to start messaging.
              </div>
            </div>
          )}
          </div>
        </div>

        {active && (
          <SidePanel
            open={panelOpen && rightPane === "symbol"}
            tab={symbolTab}
            onTabChange={setSymbolTab}
            onPickEmoji={(emoji) => {
              window.dispatchEvent(new CustomEvent("artemify:insert-emoji", { detail: { emoji } }));
            }}
            onSendSticker={(slug) => {
              window.dispatchEvent(new CustomEvent("artemify:send-sticker", { detail: { slug } }));
            }}
            onSendGif={(url) => {
              window.dispatchEvent(new CustomEvent("artemify:send-gif", { detail: { url } }));
            }}
            onClose={closePanel}
          />
        )}
        {active && (
          <ProfilePane
            open={panelOpen && rightPane === "profile"}
            username={active.partnerUsername}
            displayName={active.partnerDisplayName}
            avatarUrl={active.partnerAvatarUrl}
            wallpaper={wallpaper}
            onWallpaper={onWallpaper}
            onClose={closePanel}
          />
        )}
        {panelOpen && active && (
          <div className="RightSheetBackdrop min-[1276px]:hidden" onClick={closePanel} />
        )}
        {showNewChat && (
          <NewChatSheet onClose={() => setShowNewChat(false)} onPick={openThreadFor} />
        )}
        {showContacts && (
          <ContactsSheet onClose={() => setShowContacts(false)} onPick={openThreadFor} />
        )}
        {showCreateGroup && (
          <CreateSpaceSheet
            kind="group"
            onClose={() => setShowCreateGroup(false)}
            onCreated={(slug) => {
              setShowCreateGroup(false);
              router.push(`/g/${slug}`);
            }}
          />
        )}
        {showCreateChannel && (
          <CreateSpaceSheet
            kind="channel"
            onClose={() => setShowCreateChannel(false)}
            onCreated={(slug) => {
              setShowCreateChannel(false);
              router.push(`/c/${slug}`);
            }}
          />
        )}
      </div>
    </main>
  );
}

/** Room ids are typed: "g:slug" (group) | "c:slug" (channel). */
function isRoomId(id: string): boolean {
  return id.startsWith("g:") || id.startsWith("c:");
}
