/* Inline SVG icon set + Avatar, read ticks, message meta, Lottie view. */
"use client";
import React, { useEffect, useRef, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { avatarColor, clockTime } from "./format";
import type { SocialMessage } from "@/features/social/types";

// Telegram gradient avatar (initial, or photo when available).
export function Avatar({ username, displayName, avatarUrl, size }: {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  size: "tiny" | "small" | "middle" | "large" | "jumbo";
}) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={`Avatar size-${size}`} data-color={avatarColor(username)}>
      {avatarUrl && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={displayName || username} loading="lazy" onError={() => setBroken(true)} />
      ) : (
        <span>{(displayName || username || "?").slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}

// Line smile icon (composer + panel footer share it).
export function SmileIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9.2" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <path d="M8.2 14.2c1 1.3 2.3 2 3.8 2s2.8-0.7 3.8-2" />
    </svg>
  );
}

// Feather-style line icons (not in our icon-library; exact feather paths).
export function CopyIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}
export function ImageIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}
export function MicIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}
export function DiceIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <circle cx="8.2" cy="8.2" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15.8" cy="8.2" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="8.2" cy="15.8" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="15.8" cy="15.8" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}
export function MoreIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="5" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}
export function ReplyIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 14 4 9 9 4" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  );
}
export function SelectIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 11 12 14 22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}
export function FileDocIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}
export function MusicIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

// Outgoing status: single tick sent, double tick read (white on own).
export function Ticks({ read }: { read: boolean }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-label={read ? "Read" : "Sent"}>
      <path d="M3 12.5 6 15.5 11.5 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      {read && (
        <path d="M9.5 12.5 12.5 15.5 18 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

// Pending send: clock while the bubble is still optimistic (not acked yet).
export function ClockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="Sending">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 7.5V12l3 2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Droplet joint: no tail SVG — the last-in-group bubble's joint corner
// itself is the droplet point (4px radius via --border-*-radius overrides).

// Time + ticks + views + edited (MessageMeta.scss).
export function Meta({ m, mine, overlay }: { m: SocialMessage; mine: boolean; overlay?: boolean }) {
  return (
    <span className={`MessageMeta ${overlay ? "on-media" : "in-text"}`}>
      {m.views != null && (
        <span className="message-views">
          <Icon name="Eye" size={14} />
          {m.views}
        </span>
      )}
      {m.edited && <span className="message-edited">edited</span>}
      <span className="message-time">{clockTime(m.createdAt)}</span>
      {mine && (
        <span className="MessageOutgoingStatus">
          {m.status === "sending" ? (
            <ClockIcon />
          ) : m.status === "failed" ? null : (
            <Ticks read={!!m.readAt} />
          )}
        </span>
      )}
    </span>
  );
}

// ── Lottie stickers ──

export function LottieView({ src, data, loop, autoplay, className, fallback }: { src?: string; data?: unknown; loop: boolean; autoplay: boolean; className?: string; fallback?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const [player, setPlayer] = useState<{ loadAnimation: (o: Record<string, unknown>) => { destroy: () => void } } | null>(null);
  useEffect(() => {
    let alive = true;
    void import("lottie-web").then((m) => {
      if (alive) setPlayer((m as { default?: unknown }).default as never ?? (m as never));
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!player || !ref.current) return;
    let cancelled = false;
    let anim: { destroy: () => void } | null = null;
    const ready = (d: unknown) => {
      if (cancelled || !ref.current) return;
      if (!d || !Array.isArray((d as { layers?: unknown }).layers)) throw new Error("bad lottie");
      anim = player.loadAnimation({
        container: ref.current,
        renderer: "svg",
        loop,
        autoplay,
        animationData: d,
      });
    };
    if (data !== undefined) {
      // Inline Bodymovin data (e.g. the authored reaction burst): no fetch.
      try {
        ready(data);
      } catch {
        setFailed(true);
      }
      return () => {
        cancelled = true;
        try {
          anim?.destroy();
        } catch {
          /* ignore */
        }
      };
    }
    if (!src) {
      setFailed(true);
      return;
    }
    // Validate the JSON ourselves first: a truncated/corrupt file must show
    // the fallback, never throw uncaught out of lottie internals.
    fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(`sticker ${r.status}`);
        return r.json();
      })
      .then((d: unknown) => ready(d))
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      try {
        anim?.destroy();
      } catch {
        /* ignore */
      }
    };
  }, [player, src, data, loop, autoplay]);
  if (failed) return <div className={className}>{fallback ?? null}</div>;
  return <div ref={ref} className={className} />;
}
