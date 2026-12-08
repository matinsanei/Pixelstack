/**
 * Realtime WS client (rt.v1) — true push delivery for DMs.
 *
 * Flow: POST /realtime/ticket (cookie session) → WS wss://rt.<domain>/ws →
 * first frame Connect{ticket, device_id, after_id} (JSON text — the server
 * accepts JSON inbound) → server streams BINARY protobuf ServerFrames
 * (decoded by rt-proto.ts) + 25s Heartbeat{} keeps the 90s idle timeout away.
 *
 * Inbound Msg/Read/Reaction/Connected frames notify subscribers (the chat
 * page invalidates React Query caches → instant render, <300ms). REST
 * polling stays as the fallback: if this socket is down, the thread still
 * converges on the next tick (2.5s cadence). after_id resume replays
 * missed[] from the Rust outbox (REST-sent DMs are mirrored there by
 * realtime-bus.service.js).
 *
 * Weak-network hardening (the "works on GPRS" checklist):
 * - OPEN TIMEOUT: a socket that never finishes the handshake (captive portal,
 *   black-holed TCP) is killed after OPEN_TIMEOUT_MS — otherwise it would
 *   silently park in CONNECTING forever and the user sees a dead chat.
 * - INACTIVITY WATCHDOG: half-open connections (NAT drops, GPRS cell handover)
 *   look "open" but pass nothing. We track last inbound frame; silence beyond
 *   IDLE_KILL_MS → force close + reconnect. The server's own 90s idle timeout
 *   never gets to save us.
 * - NETWORK-AWAKE DIAL: browser `online` event, tab visibility, and
 *   `navigator.connection` cell/Wi-Fi handovers all trigger an IMMEDIATE
 *   dial (backoff skipped) — the classic "open the app and it's instantly
 *   connected again" beat. Backoff state resets on those transitions.
 * - TUNED BACKOFF: 0.3s→0.6s→1.2s→2.4s→… capped 30s with jitter, so brief
 *   brownouts recover in under a second instead of waiting a full second.
 *
 * Reconnect: fresh 60s ticket every attempt.
 */
import { decodeServerFrame, encodeConnect, encodeHeartbeat, encodeSendMsg, encodeTyping, type RtFrame, type RtMsg } from "./rt-proto";
import { fetchRtConfig, fetchRtTicket } from "./social.api.service";

export type RtEventHandler = (frame: RtFrame) => void;

const DEVICE_KEY = "rt-device-id";
const LAST_MSG_KEY = "rt-last-msg-id";
const HEARTBEAT_MS = 25_000;
const IDLE_KILL_MS = 70_000;
const OPEN_TIMEOUT_MS = 12_000;
const MAX_BACKOFF_MS = 30_000;
// First four attempts are short (brownout recovery), then exponential.
const FAST_BACKOFF_MS = [300, 600, 1200, 2400];
// in-flight socket-send resolvers: req_id → resolve/reject on SendAck/RtError.
const SEND_ACK_TIMEOUT_MS = 8_000;

interface PendingSend {
  resolve: (msg: RtMsg) => void;
  reject: (err: Error) => void;
}

function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      id = (crypto.randomUUID?.() || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return `d-${Date.now().toString(36)}`;
  }
}

function lastMsgId(): string {
  try {
    return localStorage.getItem(LAST_MSG_KEY) || "";
  } catch {
    return "";
  }
}

function rememberMsgId(id: string): void {
  if (!id) return;
  try {
    localStorage.setItem(LAST_MSG_KEY, id);
  } catch {
    /* private mode — resume degrades to refetch, fine */
  }
}

class RealtimeClient {
  private ws: WebSocket | null = null;
  private handlers = new Set<RtEventHandler>();
  private wanted = false;
  private attempt = 0;
  private timer: number | null = null;
  private heartbeat: number | null = null;
  private watchdog: number | null = null;
  private openKiller: number | null = null;
  private generation = 0;
  /** A ticket/config round-trip is in flight — knocks must not dial again. */
  private connecting = false;
  private live = false;
  private boundNetwork = false;
  private liveListeners = new Set<(live: boolean) => void>();
  /** Last transition, mirrored to window.__rt for filter-proof inspection. */
  private note = "idle";
  /** Connection churn diagnostics: reconnect count + last close reason. */
  private reconnects = 0;
  private lastClose = "-";
  private lastInbound = 0;

  private outbound = new Map<string, PendingSend>();

  constructor() {
    // Module singleton runs once per client — bind browser network events
    // here so every consumer benefits without wiring anything.
    if (typeof window === "undefined") return;
    this.bindNetwork();
  }

  isLive(): boolean {
    return this.live;
  }

  /** Socket-send text. TRUE when the frame went out over an open socket and
   * a SendAck resolver was installed (caller then awaits the Promise and
   * must fall back to REST on rejection). FALSE → caller uses REST directly. */
  sendText(to: string, body: string, clientId: string, reqId: string): Promise<RtMsg> | null {
    const ws = this.ws;
    if (!this.live || !ws || ws.readyState !== WebSocket.OPEN) return null;
    try {
      ws.send(encodeSendMsg(to, body, clientId, reqId));
    } catch {
      return null;
    }
    return new Promise<RtMsg>((resolve, reject) => {
      this.outbound.set(reqId, { resolve, reject });
      window.setTimeout(() => {
        if (this.outbound.has(reqId)) {
          this.outbound.delete(reqId);
          reject(new Error("send-ack timeout"));
        }
      }, SEND_ACK_TIMEOUT_MS);
    });
  }

  private resolveAllPending(err: Error): void {
    for (const [, p] of this.outbound) p.reject(err);
    this.outbound.clear();
  }

  /** Typing over the socket (server bucket: 30/min, fan-out TypingEv).
   * action: 0 typing, 1 recording, 2 photo, 3 audio, 4 file.
   * Returns false when offline — the caller falls back to the REST ping. */
  sendTyping(to: string, action = 0): boolean {
    const ws = this.ws;
    if (!this.live || !ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(encodeTyping(to, action));
      return true;
    } catch {
      return false;
    }
  }

  onLiveChange(fn: (live: boolean) => void): () => void {
    this.liveListeners.add(fn);
    return () => {
      this.liveListeners.delete(fn);
    };
  }

  private setLive(v: boolean): void {
    if (this.live === v) return;
    this.live = v;
    this.stamp(v ? "live" : "down");
    for (const fn of this.liveListeners) {
      try {
        fn(v);
      } catch {
        /* listener bug must never kill the socket */
      }
    }
  }

  /** Filter-proof debug handle: window.__rt = {live, note, at, reconnects, lastClose}. */
  private stamp(note: string): void {
    this.note = note;
    try {
      (window as unknown as { __rt?: unknown }).__rt = {
        live: this.live,
        note,
        at: new Date().toISOString(),
        reconnects: this.reconnects,
        lastClose: this.lastClose,
      };
    } catch {
      /* non-browser render */
    }
  }

  onFrame(fn: RtEventHandler): () => void {
    this.handlers.add(fn);
    return () => {
      this.handlers.delete(fn);
    };
  }

  private emit(frame: RtFrame): void {
    if (frame.type === "msg") {
      rememberMsgId(frame.msg.id);
      // Delivery-lag telemetry: server-stamped created_at_ms vs arrival.
      // This is THE number that proves push works (<300ms) or not.
      const lag = Date.now() - (frame.msg.createdAtMs || Date.now());
      console.info(`[rt] msg from @${frame.msg.from} lag=${lag}ms`);
      try {
        window.dispatchEvent(
          new CustomEvent("artemify:rt-lag", { detail: { from: frame.msg.from, lagMs: lag } }),
        );
      } catch {
        /* ignore */
      }
    }
    if (frame.type === "connected") {
      const missed = frame.missed;
      if (missed.length > 0) rememberMsgId(missed[missed.length - 1]!.id);
    }
    for (const fn of this.handlers) {
      try {
        fn(frame);
      } catch {
        /* subscriber bug must never kill the socket */
      }
    }
  }

  connect(): void {
    this.wanted = true;
    this.bindNetwork();
    this.stamp("connect-wanted");
    if (this.connecting) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    void this.dial();
  }

  disconnect(): void {
    this.wanted = false;
    this.attempt = 0;
    this.connecting = false;
    this.stamp("disconnected");
    this.resolveAllPending(new Error("client disconnected"));
    this.clearTimers();
    try {
      this.ws?.close();
    } catch {
      /* already gone */
    }
    this.ws = null;
    this.setLive(false);
  }

  /** Why wait for the backoff? (browser just came online, tab visible again,
   * cell↔Wi-Fi handover). Kills any pending timer and dials now. */
  knock(): void {
    if (!this.wanted) return;
    this.attempt = 0;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.connecting) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.stamp("knock");
    void this.dial();
  }

  /** Bind ONCE per page lifetime: online restore, tab wake-up, connection
   * handovers. Every event resets patience and dials immediately. */
  private bindNetwork(): void {
    if (this.boundNetwork || typeof window === "undefined") return;
    this.boundNetwork = true;
    window.addEventListener("online", () => {
      // Radio just came up (flight mode off, GPRS re-registers): dial NOW.
      this.stamp("browser-online");
      this.knock();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      // Tabs are frozen in background on mobile — chances are the socket
      // died while we were away. Wake + immediate dial if anything's off.
      if (!this.live || !this.wanted) this.knock();
    });
    const nav = navigator as Navigator & {
      connection?: EventTarget & { addEventListener: (t: string, fn: () => void) => void };
    };
    // Cell↔Wi-Fi handover / network-type flips: the old socket is dead
    // (its route is gone) even if the close event hasn't landed yet.
    nav.connection?.addEventListener?.("change", () => {
      this.stamp("conn-type-change");
      try {
        this.ws?.close();
      } catch {
        /* reconnect loop handles it */
      }
      this.knock();
    });
  }

  private clearTimers(): void {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
    this.stopHeartbeat();
    this.stopWatchdog();
    this.stopOpenKiller();
  }

  private scheduleReconnect(): void {
    if (!this.wanted || this.timer !== null) return;
    // Short fast lane first, then exponential with jitter (brownouts recover
    // in <1s; dead networks stop hammering the radio at ~30s).
    const fast = FAST_BACKOFF_MS[Math.min(this.attempt, FAST_BACKOFF_MS.length - 1)];
    const backoff = this.attempt < FAST_BACKOFF_MS.length ? fast : Math.min(1000 * 2 ** this.attempt, MAX_BACKOFF_MS);
    const delay = backoff + Math.random() * 800;
    this.attempt += 1;
    this.stamp(`reconnect-in-${Math.round(delay)}ms`);
    console.info(`[rt] reconnect in ${Math.round(delay)}ms (attempt ${this.attempt})`);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (this.wanted) void this.dial();
    }, delay);
  }

  private stopHeartbeat(): void {
    if (this.heartbeat !== null) {
      window.clearInterval(this.heartbeat);
      this.heartbeat = null;
    }
  }

  private stopWatchdog(): void {
    if (this.watchdog !== null) {
      window.clearInterval(this.watchdog);
      this.watchdog = null;
    }
  }

  private stopOpenKiller(): void {
    if (this.openKiller !== null) {
      window.clearTimeout(this.openKiller);
      this.openKiller = null;
    }
  }

  private async dial(): Promise<void> {
    // In-flight guard: this.ws is only assigned AFTER the ticket/config
    // fetch, so knock() during the handshake used to pass the
    // readyState check and mint a second ticket (prod symptom: two
    // ticket/config pairs ~1.4s apart, half-open sockets until server
    // idle reaping).
    if (this.connecting) return;
    this.connecting = true;
    const gen = ++this.generation;
    try {
      const [config, ticket] = await Promise.all([fetchRtConfig(), fetchRtTicket()]);
      if (!this.wanted || gen !== this.generation) return;
      if (!config.wsUrl || !ticket.ticket) throw new Error("realtime not advertised");
      // Retire any superseded socket (e.g. generation raced past a
      // half-dead one) BEFORE parking the replacement.
      try {
        this.ws?.close();
      } catch {
        /* already gone */
      }
      this.ws = null;
      const ws = new WebSocket(config.wsUrl);
      this.ws = ws;
      ws.binaryType = "arraybuffer";
      // OPEN timeout: never-finishes handshakes die loudly instead of
      // parking the chat in CONNECTING (captive Wi-Fi loves this path).
      this.stopOpenKiller();
      this.openKiller = window.setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          console.warn("[rt] open timeout — killing black-holed socket");
          try {
            ws.close();
          } catch {
            down();
          }
        }
      }, OPEN_TIMEOUT_MS);
      ws.onopen = () => {
        if (gen !== this.generation) return;
        this.stopOpenKiller();
        this.lastInbound = Date.now();
        this.stamp("socket-open");
        console.info("[rt] socket open, sending Connect");
        // BINARY Connect (see rt-proto.ts): JSON text caused silent closes.
        ws.send(encodeConnect(ticket.ticket, deviceId(), lastMsgId(), 1));
        this.stopHeartbeat();
        this.heartbeat = window.setInterval(() => {
          try {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(encodeHeartbeat());
              // A heartbeat we cannot even SEND means the radio dropped
              // under us — close now rather than teeter on a corpse.
            } else {
              try {
                ws.close();
              } catch {
                down();
              }
            }
          } catch {
            try {
              ws.close();
            } catch {
              down();
            }
          }
        }, HEARTBEAT_MS);
        // Half-open watchdog: inbound silence on an "open" socket is the
        // classic weak-network signature (cell handover drops the route.
        // The server's 90s idle timeout is too slow to matter client-side).
        this.stopWatchdog();
        this.watchdog = window.setInterval(() => {
          if (ws.readyState !== WebSocket.OPEN) return;
          if (Date.now() - this.lastInbound > IDLE_KILL_MS) {
            console.warn("[rt] idle watchdog — no inbound frames, forcing reconnect");
            try {
              ws.close();
            } catch {
              down();
            }
          }
        }, 15_000);
      };
      ws.onmessage = (ev) => {
        if (gen !== this.generation) return;
        this.lastInbound = Date.now();
        const data = ev.data;
        let frame: RtFrame | null = null;
        if (typeof data === "string") {
          // Server speaks binary; JSON tolerated defensively.
          try {
            const obj = JSON.parse(data) as Record<string, unknown>;
            void obj;
          } catch {
            /* ignore */
          }
        } else if (data instanceof ArrayBuffer) {
          frame = decodeServerFrame(data);
        }
        if (!frame) return;
        if (frame.type === "error") {
          console.warn(`[rt] server error ${frame.code}: ${frame.message}`);
        }
        if (frame.type === "error") {
          console.warn(`[rt] server error ${frame.code}: ${frame.message}`);
        }
        if (frame.type === "connected") {
          this.attempt = 0;
          this.setLive(true);
          this.resolveAllPending(new Error("connection reset before ack"));
          console.info(
            `[rt] connected resumed=${frame.resumed} missed=${frame.missed.length} unread=${frame.unreadTotal}`,
          );
        } else if (frame.type === "error" && frame.code === 401) {
          // Ticket rejected — reconnect immediately with a fresh one.
          try {
            ws.close();
          } catch {
            /* fall through to reconnect */
          }
          return;
        } else if (frame.type === "sendAck") {
          // Socket-send heartbeat of the send pipeline: req_id → resolver.
          // The acked Msg replaces the optimistic bubble (same as REST POST),
          // but with ~zero round-trip and zero REST rate budget.
          const pending = this.outbound.get(frame.reqId);
          if (pending && frame.msg) {
            this.outbound.delete(frame.reqId);
            pending.resolve(frame.msg);
            if (frame.deduped) console.info(`[rt] send deduped client_id=${frame.clientId}`);
          }
        } else if (frame.type === "error" && frame.reqId) {
          // RtError{req_id} resolves the pending socket send IMMEDIATELY:
          // 429 burst / 400 validation / 404 target → the caller falls back
          // to the REST ladder in milliseconds instead of waiting out the
          // 8s ack timeout. (Rust echoes req_id in err(code, msg, retry, req_id).)
          const pending = this.outbound.get(frame.reqId);
          if (pending) {
            this.outbound.delete(frame.reqId);
            pending.reject(new Error(`rt ${frame.code}: ${frame.message}`));
          }
        }
        this.emit(frame);
      };
        const down = (ev?: { code?: number; reason?: string }) => {
          if (gen !== this.generation) return;
          const code = typeof ev?.code === "number" ? ev.code : -1;
          this.lastClose = `${code}${ev?.reason ? `:${ev.reason}` : ""}`;
          this.reconnects += 1;
          console.info(`[rt] socket down (code=${code})`);
          this.stopOpenKiller();
          this.stopHeartbeat();
          this.stopWatchdog();
          this.resolveAllPending(new Error("socket down before ack"));
          this.setLive(false);
          this.scheduleReconnect();
        };
      ws.onclose = (ev) => down(ev);
      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          down();
        }
      };
    } catch {
      this.scheduleReconnect();
    } finally {
      // Ticket fetch done either way; knocks may dial again from now on.
      this.connecting = false;
    }
  }
}

export const rtClient = new RealtimeClient();
export function rtIsLive(): boolean {
  return rtClient.isLive();
}
export type { RtMsg };
