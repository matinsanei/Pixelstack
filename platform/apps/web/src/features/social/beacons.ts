"use client";

/**
 * Passive telemetry beacons (P0-2a) — the ranker's future fuel.
 * Impression + dwell + share events batch into POST /events. Quiet by
 * design: failures drop silently, flushes ride keepalive, pagehide uses
 * sendBeacon. This module never renders anything and never throws.
 */
import { useEffect, useRef } from "react";
import { publicApiUrl } from "@/config/domains";

export type BeaconType = "impression" | "dwell" | "share";

interface BeaconEvent {
  type: BeaconType;
  postId?: string;
  dwellMs?: number;
}

// Absolute backend origin: the relative path hits the Next.js mock route
// (503 unless NEXT_PUBLIC_MOCKED=1). The axios sibling service already
// targets the backend directly — beacons must too (sendBeacon needs a URL).
function beaconEndpoint(): string {
  const base = (publicApiUrl() || "").replace(/\/+$/, "");
  return `${base}/api/hub/social/events`;
}
const FLUSH_MS = 15_000;
const BATCH_TRIGGER = 20;
const IMPRESSION_AFTER_MS = 1_000;
const DWELL_MIN_MS = 3_000;

const queue: BeaconEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export function trackBeaconEvent(e: BeaconEvent) {
  queue.push(e);
  if (queue.length >= BATCH_TRIGGER) {
    void flushBeacons();
  } else if (flushTimer === null && typeof window !== "undefined") {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      void flushBeacons();
    }, FLUSH_MS);
  }
}

export async function flushBeacons() {
  if (queue.length === 0 || typeof window === "undefined") return;
  const batch = queue.splice(0, 50);
  try {
    await fetch(beaconEndpoint(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      keepalive: true,
      body: JSON.stringify({ events: batch }),
    });
  } catch {
    // Telemetry never retries noisily — a lost batch is just lost signal.
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    if (queue.length === 0) return;
    try {
      const blob = new Blob([JSON.stringify({ events: queue.splice(0, 50) })], {
        type: "application/json",
      });
      navigator.sendBeacon(beaconEndpoint(), blob);
    } catch {
      /* ignore */
    }
  });
}

/**
 * Observe a post card: after 1s of ≥50% visibility queue one impression;
 * accumulate visible time and queue dwell on unmount (if ≥3s). Returns a
 * ref to attach to the card element.
 */
export function useImpressionBeacon(postId: string) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    let visibleSince: number | null = null;
    let totalVisible = 0;
    let impressionSent = false;
    let impressionTimer: ReturnType<typeof setTimeout> | null = null;

    const clearImpressionTimer = () => {
      if (impressionTimer !== null) {
        clearTimeout(impressionTimer);
        impressionTimer = null;
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const now = Date.now();
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (visibleSince === null) {
            visibleSince = now;
            if (!impressionSent) {
              impressionTimer = setTimeout(() => {
                impressionTimer = null;
                impressionSent = true;
                trackBeaconEvent({ type: "impression", postId });
              }, IMPRESSION_AFTER_MS);
            }
          }
        } else if (visibleSince !== null) {
          totalVisible += now - visibleSince;
          visibleSince = null;
          clearImpressionTimer();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);

    return () => {
      clearImpressionTimer();
      if (visibleSince !== null) totalVisible += Date.now() - visibleSince;
      io.disconnect();
      if (totalVisible >= DWELL_MIN_MS) {
        trackBeaconEvent({ type: "dwell", postId, dwellMs: totalVisible });
      }
    };
  }, [postId]);

  return ref;
}
