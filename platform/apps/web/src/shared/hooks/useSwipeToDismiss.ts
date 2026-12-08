"use client";

import type { RefObject } from "react";

import useSwipeGesture from "./useSwipeGesture";

/**
 * useSwipeToDismiss
 *
 * Drag a mobile bottom sheet down by its grab handle to dismiss it — the
 * Telegram/Android idiom. The gesture is scoped to a `.sheet-grabber`
 * element (rendered only on mobile), so it can never fight the sheet's own
 * vertical scrolling content.
 *
 * `containerRef` is the sheet root; the hook translates it live and, past
 * the threshold, slides it off-screen before calling `onDismiss`.
 */

const THRESHOLD = 96;
const MAX_OFFSET = 320;

export interface SwipeToDismissOptions {
  onDismiss: () => void;
  disabled?: boolean;
}

export default function useSwipeToDismiss(
  containerRef: RefObject<HTMLElement | null>,
  { onDismiss, disabled }: SwipeToDismissOptions,
) {
  useSwipeGesture(containerRef, {
    itemSelector: ".sheet-grabber",
    axis: "y",
    direction: "positive",
    threshold: THRESHOLD,
    maxOffset: MAX_OFFSET,
    pointerTypes: ["touch", "pen"],
    disabled,
    onStart() {
      const sheet = getSheet(containerRef.current);
      if (sheet) sheet.style.transition = "none";
    },
    onMove({ dy, element }) {
      const sheet = getSheet(element);
      if (!sheet) return;
      sheet.style.transform = `translate3d(0, ${Math.max(0, dy)}px, 0)`;
    },
    onEnd({ passed, dy, velocity, element }) {
      const sheet = getSheet(element);
      if (!sheet) return;
      if (passed || velocity > 800) {
        sheet.style.transition = "transform 200ms cubic-bezier(0.4, 0, 1, 1)";
        sheet.style.transform = `translate3d(0, ${Math.max(dy, sheet.offsetHeight) + 24}px, 0)`;
        window.setTimeout(() => {
          onDismiss();
          sheet.style.transition = "";
          sheet.style.transform = "";
        }, 200);
      } else {
        sheet.style.transition = "transform 220ms cubic-bezier(0.29, 0.81, 0.27, 0.99)";
        sheet.style.transform = "translate3d(0, 0, 0)";
        window.setTimeout(() => {
          sheet.style.transition = "";
        }, 220);
      }
    },
  });
}

function getSheet(from: HTMLElement | null) {
  return from?.closest<HTMLElement>(".mobile-sheet") ?? null;
}
