/* TypingStatus — Telegram-parity chat action indicator for the thread header.
 *
 * The old header swapped "typing" in/out in one frame — a jarring pop that
 * killed the app's big edge (RT latency UX parity). This wide-source design
 * + swap detection smooths it:
 *
 * 1. Crossfade: the outgoing label keeps rendering ~180ms (opacity +
 *    translate-x), the incoming animates in on the same trigger.
 * 2. Min-display: an action label holds ≥1.2s even when its pulse stops —
 *    status churn collapses when the sender streams typing pings between
 *    media uploads.
 * 3. Typing shows the 3 bouncing dots (TypingLottie — the same asset idea
 *    as tweb's Typing.tgs). Uploads show a spinner, recording a pulsing mic.
 */
"use client";
import React from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import { TypingLottie } from "../tg-ui";

export type TypingAction = 0 | 1 | 2 | 3 | 4;
/** Matches rt.RealtimeTyping.action: 0 typing, 1 recording, 2 photo,
 * 3 audio, 4 file. Keep in sync with rt-proto + Rust. */
export const ACTION: Record<TypingAction, string> = {
  0: "typing",
  1: "recording",
  2: "photo",
  3: "audio",
  4: "file",
};

export type TypingEntry = {
  /** Sender name (rooms) — "" renders the bare status (DM parity). */
  name?: string;
  action: number;
};

const MIN_DISPLAY_MS = 1200;
const CROSSFADE_MS = 180;

const STATUS_LABEL: Record<string, (name?: string) => string> = {
  // Bare typing in a DM renders dots ONLY (Telegram parity): a third
  // "…" after the animated dots read as a glitch (four ellipsis marks).
  // Rooms keep the name-bearing label, without the tail ellipsis.
  typing: (n) => (n ? `${n} is typing` : ""),
  recording: (n) => (n ? `${n} is recording a voice message` : "Recording a voice message"),
  photo: (n) => (n ? `${n} is sending a photo` : "Sending a photo"),
  audio: (n) => (n ? `${n} is sending a song` : "Sending a song"),
  file: (n) => (n ? `${n} is sending a file` : "Sending a file"),
};

function actionOf(action: number): string {
  return ACTION[(action as TypingAction)] ?? "typing";
}

export function TypingStatus({ entry, className }: { entry: TypingEntry | null; className?: string }) {
  // Stable "displayed" entry: the status keeps its previous content while a
  // crossfade runs, and holds for MinDisplayMs even after the pulse ends
  // (flicker-proofing the RT cadence: burst-pause-burst reads as one
  // continuous status).
  const [displayed, setDisplayed] = React.useState<TypingEntry | null>(null);
  const lastSwitch = React.useRef(0);
  const holdTimer = React.useRef<number | null>(null);
  const key = entry ? `${entry.action}:${entry.name ?? ""}` : null;

  React.useEffect(() => {
    if (entry) {
      // Label changed (new action/name): swap with a crossfade (the keyed
      // span remounts), restart the min-display clock.
      if (holdTimer.current !== null) {
        window.clearTimeout(holdTimer.current);
        holdTimer.current = null;
      }
      lastSwitch.current = Date.now();
      setDisplayed(entry);
      return;
    }
    // Pulse ended: hold briefly — recognizably stable beats flickering —
    // then clear.
    const elapsed = Date.now() - lastSwitch.current;
    const wait = Math.max(0, MIN_DISPLAY_MS - elapsed);
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      setDisplayed(null);
    }, wait);
    return () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    };
  }, [key]);

  React.useEffect(() => {
    return () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    };
  }, []);

  const visible = !!displayed;
  const kind = displayed ? actionOf(displayed.action) : "typing";
  const withName = displayed?.name || "";  return (
    <span className={clsx("relative inline-flex items-center overflow-hidden align-middle", className)}>
      {/* Fading swap: outgoing + incoming stacked; each keyed span animates
          opacity/translate. Height is the newest row; old row is absolute. */}
      <span
        key={key ?? "empty"}
        className={clsx(
          "inline-flex items-center gap-1 transition-opacity",
          visible ? "opacity-100" : "opacity-0",
        )}
        style={{ animation: visible ? `tg-typing-fade-in ${CROSSFADE_MS}ms ease-out` : `tg-typing-fade-out ${CROSSFADE_MS}ms ease-out forwards` }}
      >
        {visible && displayContent(kind, withName)}
      </span>
    </span>
  );
}

function displayContent(kind: string, withName: string): React.ReactNode {
  const label = STATUS_LABEL[kind]?.(withName) ?? "typing…";
  const dots = kind === "typing";
  return (
    <>
      {dots ? (
        <TypingLottie size={18} />
      ) : kind === "recording" ? (
        <span className="relative flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
          <span className="absolute h-4 w-4 animate-ping rounded-full bg-[#ff595a]/40" />
          <Icon name="Mic" size={12} className="text-[#ff595a]" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-tg-accent/30 border-t-tg-accent"
        />
      )}
      {/* Bare DM typing is dots-only — no doubled ellipsis after the Lottie. */}
      {label ? <span>{label}</span> : null}
    </>
  );
}
