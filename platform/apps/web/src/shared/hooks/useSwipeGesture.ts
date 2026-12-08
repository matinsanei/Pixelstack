"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * useSwipeGesture
 *
 * A single, delegated pointer recognizer for the messages surface — the
 * lightweight answer to Telegram Web's `util/captureEvents.ts` +
 * `util/swipeController.ts`. One listener pair lives on a container and
 * resolves the touched row via `closest(itemSelector)`, so it scales to a
 * list of hundreds of rows without a hook per row.
 *
 * Design goals (mirrors Telegram's engine, minus the WebGL/zoom extras):
 * - Axis lock: nothing is reported until the drag clearly commits to one
 *   axis, so vertical list scrolling never fights the gesture.
 * - No React re-renders while dragging: consumers mutate the DOM directly
 *   inside `onMove` (transform/opacity), exactly like fasterdom does.
 * - Selection-safe: while a horizontal swipe is active a `selectstart`
 *   guard stops mouse-drag from selecting text mid-gesture.
 * - Touch friendly: sets `touch-action` so the browser keeps panning the
 *   cross axis (the list still scrolls) while we own the swipe axis.
 * - Opt-out everywhere: `disabled`, `excludedSelector`, `pointerTypes`
 *   and `prefers-reduced-motion` are all honoured.
 */

export type SwipeAxis = "x" | "y";
export type SwipeDirection = "both" | "positive" | "negative";
export type PointerKind = "mouse" | "touch" | "pen";

export interface SwipeMoveInfo {
  /** Offset along the swipe axis (already clamped/rubber-banded). */
  dx: number;
  /** Offset along the cross axis (raw, never clamped). */
  dy: number;
  /** 0..1 progress toward `threshold`, drives reveal animations. */
  progress: number;
  /** True once |offset| >= threshold (in the allowed direction). */
  passed: boolean;
  element: HTMLElement;
}

export interface SwipeEndInfo {
  dx: number;
  dy: number;
  /** Pointer velocity in px/s along the swipe axis. */
  velocity: number;
  passed: boolean;
  element: HTMLElement;
}

export interface SwipeGestureOptions {
  /** Rows the gesture can start on, resolved with `closest`. */
  itemSelector: string;
  /** Interactive descendants that must never start a swipe. */
  excludedSelector?: string;
  axis?: SwipeAxis;
  direction?: SwipeDirection;
  /** Travel in px that counts as a completed swipe. */
  threshold?: number;
  /** Movement in px before the axis is locked. */
  lockThreshold?: number;
  /** Hard clamp on the reported offset. */
  maxOffset?: number;
  /** Rubber-band factor applied past `maxOffset` (0 = none, 1 = none). */
  resistance?: number;
  pointerTypes?: PointerKind[];
  /** Extra gate evaluated on pointerdown — e.g. only arm from the header. */
  startPredicate?: (event: PointerEvent, item: HTMLElement) => boolean;
  disabled?: boolean;
  onStart?: (element: HTMLElement, event: PointerEvent) => void;
  onMove?: (info: SwipeMoveInfo) => void;
  onEnd?: (info: SwipeEndInfo) => void;
  onCancel?: (element: HTMLElement) => void;
}

const DEFAULTS = {
  axis: "x" as SwipeAxis,
  direction: "both" as SwipeDirection,
  threshold: 64,
  lockThreshold: 8,
  maxOffset: 96,
  resistance: 0.4,
};

function clampOffset(raw: number, max: number, resistance: number, direction: SwipeDirection) {
  const dirOk = direction === "both" || (direction === "positive" ? raw > 0 : raw < 0);
  if (!dirOk) return 0;
  const abs = Math.abs(raw);
  if (abs <= max) return raw;
  return Math.sign(raw) * (max + (abs - max) * resistance);
}

// A locked swipe can end on top of a link/button; swallow the synthetic
// click it would otherwise fire so the drag is never read as a tap.
const CLICK_SUPPRESS_MS = 400;
function suppressNextClick() {
  const handler = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  document.addEventListener("click", handler, { capture: true, once: true });
  window.setTimeout(
    () => document.removeEventListener("click", handler, { capture: true }),
    CLICK_SUPPRESS_MS,
  );
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function useSwipeGesture(
  containerRef: RefObject<HTMLElement | null>,
  options: SwipeGestureOptions,
) {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // The container may mount after this hook (e.g. once auth resolves), or
  // be swapped under our feet (React `key` remounts are silent — the ref
  // just points at a new node with no effect re-run). Track element
  // identity so listeners always live on the node that is on-screen.
  const [boundNode, setBoundNode] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = containerRef.current;
    if (el !== boundNode) setBoundNode(el);
    if (el) return undefined;
    const id = window.setInterval(() => {
      if (containerRef.current) setBoundNode(containerRef.current);
    }, 120);
    return () => window.clearInterval(id);
  });

  useEffect(() => {
    const container = boundNode;
    if (!container) return undefined;
    if (prefersReducedMotion()) return undefined;

    const wantedAxis = optionsRef.current.axis ?? DEFAULTS.axis;
    container.style.touchAction = wantedAxis === "x" ? "pan-y" : "pan-x";

    let pointerId: number | null = null;
    let element: HTMLElement | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastT = 0;
    let axis: SwipeAxis | null = null;
    let locked = false;

    const blockSelection = (event: Event) => event.preventDefault();

    const reset = (cancelled: boolean) => {
      if (locked && element) {
        if (cancelled) optionsRef.current.onCancel?.(element);
        element.classList.remove("swiping");
      }
      document.removeEventListener("selectstart", blockSelection);
      pointerId = null;
      element = null;
      axis = null;
      locked = false;
    };

    const onPointerDown = (event: PointerEvent) => {
      const opts = optionsRef.current;
      if (opts.disabled) return;
      if (event.button !== 0) return;
      if (opts.pointerTypes && !opts.pointerTypes.includes(event.pointerType as PointerKind)) return;
      if (pointerId !== null) return;

      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (opts.excludedSelector && target.closest(opts.excludedSelector)) return;

      const item = target.closest<HTMLElement>(opts.itemSelector);
      if (!item || !container.contains(item)) return;
      if (opts.startPredicate && !opts.startPredicate(event, item)) return;

      pointerId = event.pointerId;
      element = item;
      startX = lastX = event.clientX;
      startY = event.clientY;
      lastT = performance.now();
      axis = null;
      locked = false;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (pointerId === null || event.pointerId !== pointerId || !element) return;
      const opts = optionsRef.current;

      const dx = event.clientX - startX;
      const dy = event.clientY - startY;

      if (!locked) {
        if (Math.hypot(dx, dy) < (opts.lockThreshold ?? DEFAULTS.lockThreshold)) return;

        const want = opts.axis ?? DEFAULTS.axis;
        const along = want === "x" ? Math.abs(dx) : Math.abs(dy);
        const cross = want === "x" ? Math.abs(dy) : Math.abs(dx);
        if (along <= cross) {
          reset(false);
          return;
        }

        axis = want;
        locked = true;
        document.addEventListener("selectstart", blockSelection);
        element.classList.add("swiping");
        optionsRef.current.onStart?.(element, event);
      }

      if (event.cancelable) event.preventDefault();

      const raw = axis === "x" ? dx : dy;
      const offset = clampOffset(
        raw,
        opts.maxOffset ?? DEFAULTS.maxOffset,
        opts.resistance ?? DEFAULTS.resistance,
        opts.direction ?? DEFAULTS.direction,
      );
      const threshold = opts.threshold ?? DEFAULTS.threshold;
      const progress = Math.min(1, Math.abs(offset) / threshold);
      const passed = Math.abs(offset) >= threshold;

      lastX = axis === "x" ? event.clientX : event.clientY;
      lastT = performance.now();

      optionsRef.current.onMove?.({
        dx: axis === "x" ? offset : dx,
        dy: axis === "y" ? offset : dy,
        progress,
        passed,
        element,
      });
    };

    const onPointerUp = (event: PointerEvent) => {
      if (pointerId === null || event.pointerId !== pointerId || !element) return;
      const opts = optionsRef.current;
      const el = element;
      const wasLocked = locked;
      const lockAxis = axis ?? (opts.axis ?? DEFAULTS.axis);

      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      const raw = lockAxis === "x" ? dx : dy;
      const offset = clampOffset(
        raw,
        opts.maxOffset ?? DEFAULTS.maxOffset,
        opts.resistance ?? DEFAULTS.resistance,
        opts.direction ?? DEFAULTS.direction,
      );
      const passed = wasLocked && Math.abs(offset) >= (opts.threshold ?? DEFAULTS.threshold);

      const current = lockAxis === "x" ? event.clientX : event.clientY;
      const dt = Math.max(1, performance.now() - lastT);
      const velocity = ((current - lastX) / dt) * 1000;

      reset(false);
      if (wasLocked) {
        suppressNextClick();
        opts.onEnd?.({ dx, dy, velocity, passed, element: el });
      }
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (pointerId === null || event.pointerId !== pointerId) return;
      reset(true);
    };

    container.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);

    return () => {
      container.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      document.removeEventListener("selectstart", blockSelection);
    };
    // Re-bind whenever the bound element identity changes (late mount or
    // keyed remount).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, boundNode]);
}
