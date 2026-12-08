"use client";

import type { RefObject } from "react";

import useSwipeGesture from "./useSwipeGesture";

/**
 * useSwipeToReply
 *
 * Telegram-style swipe-to-reply on the message list. Dragging a row to the
 * left slides its bubble and grows a circular reply affordance that rides
 * along the bubble edge (`.swipe-reply-hint`, rendered per row in the
 * messages page). Releasing past the threshold fires `onReply(id)`.
 *
 * Dragging the OPPOSITE way (to the right) fires `onSwipeBack` — on mobile
 * the caller uses it to slide back from the open chat to the conversation
 * list, so the whole thread doubles as a back gesture.
 *
 * Everything happens on the DOM inside the move callback — the React tree
 * never re-renders while the finger is down.
 */

// Full travel of the gesture. The reply only arms once the finger has covered
// 40% of it; past that point the affordance lights up as a commit cue.
const MAX_OFFSET = 80;
const THRESHOLD = Math.round(MAX_OFFSET * 0.4);
// The back swipe needs a comparable, deliberate pull to avoid navigating
// while the user is just nudging a bubble.
const BACK_THRESHOLD = 64;
const HINT_BASE_SCALE = 0.6;

export interface SwipeToReplyOptions {
  onReply: (messageId: string) => void;
  /** Opposite-direction swipe (toward the chat list). */
  onSwipeBack?: () => void;
  disabled?: boolean;
}

export default function useSwipeToReply(
  containerRef: RefObject<HTMLElement | null>,
  { onReply, onSwipeBack, disabled }: SwipeToReplyOptions,
) {
  useSwipeGesture(containerRef, {
    itemSelector: ".Message",
    // Never hijack a drag that started on something interactive — except
    // media links (.PhotoBubble <a>), which are large tap targets that
    // telegram also allows you to swipe. Inline text links stay excluded so
    // text selection still works.
    excludedSelector: ".text-content a, button, input, textarea, select, [contenteditable='true']",
    axis: "x",
    // Telegram Web A replies on a left swipe (see `useOuterHandlers`); a
    // right swipe is the "back to list" gesture on mobile.
    direction: "both",
    threshold: THRESHOLD,
    maxOffset: MAX_OFFSET,
    // Telegram parity: mouse drag stays reserved for text selection, so the
    // swipe only arms for touch/pen. Add "mouse" here to opt desktop in.
    pointerTypes: ["touch", "pen"],
    disabled,
    onStart(element) {
      const wrapper = getWrapper(element);
      const hint = getHint(element);
      if (wrapper) wrapper.style.transition = "none";
      if (hint) {
        hint.style.transition = "none";
        hint.classList.remove("active");
      }
    },
    onMove({ dx, passed, element }) {
      // The back swipe (to the right) only navigates on release — it drives
      // no per-message visuals, so leave the bubble put.
      if (dx > 0) return;
      const wrapper = getWrapper(element);
      if (wrapper) wrapper.style.transform = `translate3d(${dx}px, 0, 0)`;
      const hint = getHint(element);
      if (hint) {
        // Fade in over the whole travel, but only "commit" (active/bright)
        // once the threshold is crossed — the icon itself tells the user.
        const travel = Math.min(1, Math.abs(dx) / MAX_OFFSET);
        hint.style.opacity = String(Math.min(1, travel * 1.6));
        hint.style.transform = `translateY(-50%) scale(${HINT_BASE_SCALE + travel * (1 - HINT_BASE_SCALE)})`;
        hint.classList.toggle("active", passed);
      }
    },
    onEnd({ dx, passed, element }) {
      settle(element);
      if (dx < 0) {
        if (passed) {
          const id = element.id.replace(/^msg-/, "");
          if (id) onReply(id);
        }
      } else if (dx >= BACK_THRESHOLD) {
        onSwipeBack?.();
      }
    },
    onCancel(element) {
      settle(element);
    },
  });
}

const SETTLE_MS = 220;

function settle(element: HTMLElement) {
  const wrapper = getWrapper(element);
  const hint = getHint(element);
  if (wrapper) {
    wrapper.style.transition = `transform ${SETTLE_MS}ms cubic-bezier(0.29, 0.81, 0.27, 0.99)`;
    wrapper.style.transform = "translate3d(0, 0, 0)";
  }
  if (hint) {
    hint.classList.remove("active");
    hint.style.transition = "opacity 140ms ease-out, transform 180ms cubic-bezier(0.29, 0.81, 0.27, 0.99), background-color 140ms ease-out, color 140ms ease-out";
    hint.style.opacity = "0";
    hint.style.transform = `translateY(-50%) scale(${HINT_BASE_SCALE})`;
  }
  window.setTimeout(() => {
    if (wrapper) wrapper.style.transition = "";
    if (hint) hint.style.transition = "";
  }, SETTLE_MS);
}

function getWrapper(element: HTMLElement) {
  return element.querySelector<HTMLElement>(".message-content-wrapper");
}

function getHint(element: HTMLElement) {
  return element.querySelector<HTMLElement>(".swipe-reply-hint");
}
