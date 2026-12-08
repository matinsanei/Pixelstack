/* MusicBar — the glass mini player that rides within the chat while a song
 * plays. Single hub-backed audio (music-hub.ts), so chat switches, pane
 * remounts and closes never drop playback. Deliberately chromefree: glass
 * fills only, NO accent color. Drag the cover tile vertically to set the
 * volume — the equalizer bars breathe with the level you get. Skip buttons
 * walk the conversation's audio queue (published by thread-view). */

"use client";

import React from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { parseSpecialBody } from "@/features/social/chat-media";
import { musicHub, useMusic, type MusicState } from "./music-hub";

// Glass mono — derived from the text token so it self-adapts to theme.
const GLASS_FILL = "color-mix(in srgb, var(--color-tg-text, #a1a1aa) 16%, transparent)";
const GLASS_SOLID = "var(--color-tg-text, #a1a1aa)";
const BAR_PHASES = [0.38, 0.72, 1, 0.62, 0.34];
const BAR_MS = [300, 380, 340, 420, 360];

function fmt(s: number) {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

function EqBars({ vol, playing }: { vol: number; playing: boolean }) {
  return (
    <span
      className="pointer-events-none flex h-4 items-end gap-[3px]"
      style={{ ["--eq-max" as string]: String(Math.max(0.18, vol)) }}
      aria-hidden="true"
    >
      {BAR_PHASES.map((h, i) => (
        <span
          key={i}
          className="eqbar block w-[2px] origin-bottom rounded-full bg-tg-text/80"
          style={{
            height: `${(h * 13).toFixed(1)}px`,
            transform: playing ? undefined : `scaleY(${(vol * h).toFixed(2)})`,
            opacity: vol < 0.02 ? 0.25 : undefined,
            animation: playing ? `eqPulse ${BAR_MS[i]}ms ease-in-out ${i * 60}ms infinite alternate` : undefined,
          }}
        />
      ))}
    </span>
  );
}

function CoverVolume({
  music,
  children,
}: {
  music: MusicState;
  children: React.ReactNode;
}) {
  return (
    <span
      role="slider"
      aria-label="Volume (drag up and down)"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(music.volume * 100)}
      title={`Volume ${Math.round(music.volume * 100)}% — drag to change`}
      className="relative flex h-8 w-8 shrink-0 touch-none select-none items-center justify-center overflow-hidden rounded-lg border border-tg-border/60"
      style={{ background: GLASS_FILL }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        musicHub.setVolume(1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const r = e.currentTarget.getBoundingClientRect();
        musicHub.setVolume(1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
      }}
    >
      {children}
    </span>
  );
}

function MusicTrack({ music }: { music: MusicState }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const dragging = React.useRef(false);
  const pct = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
  };
  const m = music.m;
  const wallPct = music.dur > 0 ? (music.pos / music.dur) * 100 : 0;
  return (
    <div
      ref={ref}
      role="slider"
      aria-label="Seek music"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(wallPct)}
      className="group relative h-3 min-w-0 flex-1 cursor-pointer touch-none"
      onPointerDown={(e) => {
        if (!m) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = true;
        musicHub.requestSeek(m, pct(e));
      }}
      onPointerMove={(e) => {
        if (dragging.current && m) musicHub.requestSeek(m, pct(e));
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
    >
      <div className="absolute top-1/2 h-0.5 w-full -translate-y-1/2 overflow-hidden rounded-full bg-tg-text/15">
        <div
          className="h-full rounded-full transition-[width] duration-150"
          style={{ width: `${wallPct}%`, background: GLASS_SOLID }}
        />
      </div>
    </div>
  );
}

function SkipButton({ dir, label }: { dir: 1 | -1; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => musicHub.skip(dir)}
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-tg-text/85 transition-colors hover:bg-tg-hover"
    >
      <Icon name={dir === -1 ? "SkipBack" : "SkipForward"} size={14} />
    </button>
  );
}

export function MusicBar({
  variant = "dock",
  top,
}: {
  variant?: "dock" | "float";
  /** y of the 0-height flow anchor inside the pane (thread-view measures);
   * the capsule drops 4px below it, matching the header lane rhythm. */
  top?: number;
}) {
  const music = useMusic();
  const m = music.m;
  if (!m) return null;
  const sp = parseSpecialBody(m.body);
  const title = sp?.kind === "audio" ? sp.title : sp?.kind === "article" ? sp.title : "Audio";
  const artist = sp?.kind === "audio" ? sp.performer : "";

  const bar = (
    <div
      role="region"
      aria-label="Audio player"
      className={clsx(
        // 40px glass capsule matching the floating header language — flat
        // accent, token-based glass, ~zero chrome. On the thread it FLOATS
        // just under the header capsule and never eats message-list space;
        // in the list lane it hovers above the FAB.
        "flex h-10 items-center gap-1.5 overflow-hidden rounded-[2rem] border border-tg-border bg-tg-bg/85 pl-1 pr-1 text-start shadow-[0_10px_30px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl",
        variant === "dock" ? "w-fit min-w-[15rem] max-w-[min(23rem,85vw)]" : "w-full",
        music.error && "opacity-80",
      )}
    >
      <style>
        {`@keyframes eqPulse {
            from { transform: scaleY(0.28); }
            to   { transform: scaleY(var(--eq-max, 1)); }
          }
          @media (prefers-reduced-motion: reduce) {
            .eqbar { animation: none !important; transform: scaleY(var(--eq-max, 1)) !important; }
          }`}
      </style>

      <CoverVolume music={music}>
        {music.playing ? (
          <EqBars vol={music.volume} playing />
        ) : (
          <Icon name={music.error ? "WarningCircle" : "SpeakerSimpleHigh"} size={15} className="text-tg-text/90" />
        )}
      </CoverVolume>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0">
        <div className="flex min-w-0 items-baseline gap-1.5">
          <span className="min-w-0 truncate text-[12px] font-bold leading-tight text-tg-text">{title}</span>
          {artist && (
            <span className="hidden min-w-0 truncate text-[10px] leading-tight text-tg-sub md:inline">
              {artist}
            </span>
          )}
          <span className="ml-auto shrink-0 text-[10px] tabular-nums leading-tight text-tg-sub">
            {music.error ? "n/a" : `${fmt(music.pos)} / ${music.dur > 0 ? fmt(music.dur) : fmt((m.durationMs ?? 0) / 1000)}`}
          </span>
        </div>
        <MusicTrack music={music} />
      </div>

      <SkipButton dir={-1} label="Previous audio" />
      {music.buffering && music.playing ? (
        <span className="flex h-8 w-8 items-center justify-center" aria-hidden="true">
          <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-tg-text/25 border-t-tg-text" />
        </span>
      ) : (
        <button
          type="button"
          onClick={() => musicHub.toggle()}
          aria-label={music.playing ? "Pause" : "Play"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tg-text text-tg-bg transition-transform duration-100 hover:brightness-110 active:scale-[0.96]"
        >
          <Icon name={music.playing ? "Pause" : "Play"} size={14} className="text-tg-bg" />
        </button>
      )}
      <SkipButton dir={1} label="Next audio" />

      <button
        type="button"
        onClick={() => musicHub.close()}
        aria-label="Close player"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-tg-sub transition-colors hover:bg-tg-hover hover:text-tg-text"
      >
        <Icon name="Close" size={13} />
      </button>
    </div>
  );

  if (variant === "dock") {
    // Absolute → zero layout consumption. Positioned 4px under the flow
    // anchor measured by thread-view (below header / search / pinned bar).
    return (
      <div
        className="pointer-events-none absolute inset-x-0 z-[5] flex animate-[tg-drop-in_0.15s_ease-out] justify-center px-4 max-sm:px-2"
        style={{ top: top != null ? top + 4 : 68 }}
      >
        <div className="pointer-events-auto">{bar}</div>
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-[4.9rem] z-[6] hidden justify-center max-lg:flex">
      <div className="pointer-events-auto w-full max-w-[23rem]">{bar}</div>
    </div>
  );
}
