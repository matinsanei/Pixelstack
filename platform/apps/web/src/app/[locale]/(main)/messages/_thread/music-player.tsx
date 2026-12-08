/* MusicPlayer — the song bubble (kinds :audio:). Playback is OWNED BY THE
 * GLOBAL MusicHub: the bubble holds no <audio>, it just drives the hub and
 * mirrors its state — start here and the glass MusicBar takes over above
 * the chat; switching chats never drops the stream. The module still loads
 * LAZILY per chat (first song bubble render) so the bundle stays lean. */

"use client";

import React from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { parseSpecialBody } from "@/features/social/chat-media";
import { musicHub, useMusic } from "./music-hub";
import type { SocialMessage } from "@/features/social/types";

function fmtTime(s: number) {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

export function MusicPlayer({ m, mine }: { m: SocialMessage; mine: boolean }) {
  const music = useMusic();
  const sp = parseSpecialBody(m.body);
  const title = sp?.kind === "audio" ? sp.title : "Audio";
  const performer = sp?.kind === "audio" ? sp.performer : "";

  const isThis = music.m?.id === m.id;
  const playing = isThis && music.playing;
  const buffering = isThis && music.buffering && music.playing;
  const error = isThis && music.error;
  // db durationMs may be 0 for older rows — the hub's metadata fills the gap.
  const dur = isThis && music.dur > 0 ? music.dur : (m.durationMs ?? 0) / 1000;
  const pos = isThis ? music.pos : 0;

  const toggle = () => {
    if (isThis) musicHub.toggle();
    else musicHub.play(m);
  };

  const seekTo = (pct: number) => {
    if (dur <= 0) return;
    if (isThis) musicHub.seekTo(pct);
    else musicHub.requestSeek(m, pct);
  };

  const active = playing || buffering;
  const durLabel = error ? "unavailable" : fmtTime(dur || pos);

  return (
    <div
      className={clsx(
        "w-[min(15rem,72vw)] min-w-0 max-w-full",
        mine && "text-white",
        active && "rounded-xl ring-1 ring-inset ring-tg-text/30",
      )}
    >
      <div className="flex items-center gap-2.5 p-2.5">
        <button
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play"}
          className={clsx(
            "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform duration-100 enabled:active:scale-90",
            error && "opacity-60",
          )}
          style={
            mine
              ? { background: "rgba(255, 255, 255, 0.25)", border: "1px solid rgba(255, 255, 255, 0.3)" }
              : {
                  background: "color-mix(in srgb, var(--color-tg-text, #a1a1aa) 20%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--color-tg-text, #a1a1aa) 22%, transparent)",
                }
          }
        >
          {buffering ? (
            <span
              aria-hidden="true"
              className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-tg-text/30 border-t-tg-text"
            />
          ) : (
            <Icon name={playing ? "Pause" : "Play"} size={16} className="text-tg-text" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-bold text-tg-text">{title}</p>
          <p className="truncate text-[11px] text-tg-sub">{error ? durLabel : performer || durLabel}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 px-2.5 pb-2.5">
        <span className={clsx("w-8 shrink-0 text-right text-[11px] tabular-nums", mine ? "text-white/70" : "text-tg-sub")}>{fmtTime(pos)}</span>
        <div
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((dur > 0 ? pos / dur : 0) * 100)}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            seekToTrack(e);
          }}
          onPointerMove={(e) => {
            if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) seekToTrack(e);
          }}
          onClick={seekToTrack}
          className="group relative h-4 min-w-0 flex-1 cursor-pointer touch-none"
        >
          <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 overflow-hidden rounded-full bg-tg-text/10">
            <div
              className="h-full rounded-full transition-[width] duration-100"
              style={{
                width: `${dur > 0 ? (pos / dur) * 100 : 0}%`,
                background: mine ? "rgba(255, 255, 255, 0.9)" : "var(--color-tg-text, #a1a1aa)",
              }}
            />
          </div>
          <div
            className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition-opacity group-hover:opacity-100"
            style={{ left: `calc(${dur > 0 ? (pos / dur) * 100 : 0}% - 5px)` }}
          />
        </div>
        <span className={clsx("w-8 shrink-0 text-[11px] tabular-nums", mine ? "text-white/70" : "text-tg-sub")}>{durLabel}</span>
      </div>
    </div>
  );

  function seekToTrack(e: React.PointerEvent | React.MouseEvent) {
    const rect = e.currentTarget.getBoundingClientRect();
    seekTo(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
  }
}
