"use client";

import { useSyncExternalStore } from "react";

/**
 * MusicHub — ONE audio element for the whole messenger (module singleton).
 *
 * Chat bubbles and the glass mini bar both drive it; the element itself
 * lives outside the React tree, so switching chats, closing a thread or
 * remounting a pane never drops playback. Position memory per URL lets a
 * song resume where it stopped when re-opened. Consumers subscribe with
 * useSyncExternalStore — no context, no provider, no re-render storms
 * (timeupdate batches through a single snapshot replacement).
 */

import type { SocialMessage } from "@/features/social/types";

export interface MusicState {
  m: SocialMessage | null;
  playing: boolean;
  buffering: boolean;
  error: boolean;
  pos: number;
  dur: number;
  volume: number;
}

const IDLE: MusicState = {
  m: null,
  playing: false,
  buffering: false,
  error: false,
  pos: 0,
  dur: 0,
  volume: 1,
};

type Listener = () => void;

function readVolume(): number {
  try {
    const v = Number(localStorage.getItem("dm-vol"));
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 1;
  } catch {
    return 1;
  }
}

class MusicHub {
  private listeners = new Set<Listener>();
  private audio: HTMLAudioElement | null = null;
  private resume = new Map<string, number>();
  // The active thread's audio messages (thread-view publishes on data
  // change) — powers skip back / skip forward along the conversation.
  private queue: SocialMessage[] = [];
  private snap: MusicState = { ...IDLE, volume: 1 };

  subscribe = (l: Listener) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  getState = (): MusicState => this.snap;

  private emit(patch: Partial<MusicState>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  private ensure(): HTMLAudioElement {
    if (this.audio) return this.audio;
    this.snap = { ...IDLE, volume: readVolume() };
    const el = new Audio();
    el.preload = "metadata";
    el.volume = this.snap.volume;
    const onMeta = () =>
      this.emit({ dur: Number.isFinite(el.duration) && el.duration > 0 ? el.duration : this.snap.dur });
    const onTime = () => this.emit({ pos: el.currentTime });
    const onPlay = () => this.emit({ playing: true, buffering: false, error: false });
    const onWaiting = () => this.emit({ buffering: true });
    const onPlaying = () => this.emit({ buffering: false });
    const onPause = () => this.emit({ playing: false, buffering: false });
    const onEnded = () => {
      this.resume.delete(el.currentSrc || el.src);
      el.currentTime = 0;
      this.emit({ playing: false, pos: 0 });
    };
    const onError = () => this.emit({ error: true, playing: false, buffering: false });
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("play", onPlay);
    el.addEventListener("playing", onPlaying);
    el.addEventListener("waiting", onWaiting);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    el.addEventListener("error", onError);
    this.audio = el;
    return el;
  }

  /** Deterministic pause of every OTHER audio surface (voice mind players,
   * legacy bubbles) — one thing talks at a time, Telegram rules. */
  private solo(el: HTMLAudioElement) {
    document.querySelectorAll("audio").forEach((a) => {
      if (a !== (el as HTMLAudioElement) && !a.paused) a.pause();
    });
  }

  play(m: SocialMessage, seekPct?: number) {
    if (!m.url) {
      this.emit({ error: true, playing: false, buffering: false });
      return;
    }
    const url = m.url;
    const el = this.ensure();
    this.solo(el);
    const same = this.snap.m?.url === url && !this.snap.error;
    if (!same) {
      if (this.snap.m?.url && (el.currentSrc || el.src)) {
        this.resume.set(this.snap.m.url, el.currentTime);
      }
      el.src = url;
      this.emit({ m, pos: 0, dur: (m.durationMs ?? 0) / 1000, buffering: true, error: false });
      if (seekPct !== undefined) {
        // Metadata-first seek: hold the target until the duration lands.
        const apply = () => {
          el.removeEventListener("loadedmetadata", apply);
          el.currentTime = seekPct! * (Number.isFinite(el.duration) ? el.duration : 0);
        };
        el.addEventListener("loadedmetadata", apply);
      } else {
        const saved = this.resume.get(url);
        if (saved && saved > 0.5) {
          const apply = () => {
            el.removeEventListener("loadedmetadata", apply);
            if (Number.isFinite(el.duration)) el.currentTime = Math.min(saved, el.duration - 0.25);
          };
          el.addEventListener("loadedmetadata", apply);
        }
      }
    }
    void el.play().catch(() => this.emit({ error: true, playing: false, buffering: false }));
  }

  /** Toggle play/pause. Idles to "no song" — never starts from silance. */
  toggle() {
    const el = this.ensure();
    this.solo(el);
    if (!this.snap.m) return;
    if (el.paused || el.ended) void el.play().catch(() => this.emit({ error: true, playing: false }));
    else el.pause();
  }

  seekTo(pct: number) {
    const el = this.ensure();
    if (!this.snap.m || !Number.isFinite(el.duration) || el.duration <= 0) {
      if (this.snap.m) this.emit({ pos: 0 });
      return;
    }
    const t = Math.min(el.duration - 0.05, Math.max(0, pct * el.duration));
    el.currentTime = t;
    this.emit({ pos: t });
  }

  requestSeek(m: SocialMessage, pct: number) {
    if (this.snap.m?.url !== m.url) this.play(m, pct);
    else this.seekTo(pct);
  }

  setVolume(v: number) {
    const vol = Math.min(1, Math.max(0, v));
    const el = this.ensure();
    el.volume = vol;
    try {
      localStorage.setItem("dm-vol", String(vol));
    } catch {
      /* private mode */
    }
    this.emit({ volume: vol });
  }

  /** Thread playlist — the incoming audio set, NOT a snapshot identity:
   * skip buttons only care about membership/current position. */
  setQueue = (msgs: SocialMessage[]) => {
    this.queue = msgs;
  };

  skip = (dir: 1 | -1) => {
    if (this.queue.length === 0) return;
    const idx = this.queue.findIndex((q) => q.id === this.snap.m?.id);
    const next = idx === -1 ? 0 : (idx + dir + this.queue.length) % this.queue.length;
    const target = this.queue[next];
    if (target && target.id !== this.snap.m?.id) this.play(target);
  };

  /** Stop + dismiss the bar. Position is remembered for a resume later. */
  close() {
    const el = this.audio;
    if (el) {
      if (this.snap.m?.url) this.resume.set(this.snap.m.url, el.currentTime);
      el.pause();
    }
    this.emit({ m: null, playing: false, buffering: false, pos: 0 });
  }
}

export const musicHub = new MusicHub();

const SERVER_SNAPSHOT = { ...IDLE };

export function useMusic(): MusicState {
  return useSyncExternalStore(musicHub.subscribe, musicHub.getState, () => SERVER_SNAPSHOT);
}
