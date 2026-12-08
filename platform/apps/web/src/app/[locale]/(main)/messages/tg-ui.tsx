"use client";

/**
 * Enterprise styling system — Tailwind primitives for the messages surface.
 * Hard-dark hub theme (Vercel-dry): near-black panels, hairline borders,
 * HN-orange accent. Rule: layout/typography/state via these Tailwind
 * building blocks. Raw CSS (messages/telegram.css) is reserved for what
 * Tailwind cannot do: bubble geometry, spoiler particles, keyframes.
 */

import React from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";

/* ── menu item (hamburger dropdown, FAB popup, attach menu) ── */

export function TgMenuItem({
  icon,
  children,
  onClick,
  badge,
  destructive,
}: {
  icon: string | React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  badge?: number;
  destructive?: boolean;
}) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={clsx(
        "flex w-full items-center gap-3 rounded-lg px-3 py-[9px] text-left text-[15px]",
        destructive ? "text-[#ff595a]" : "text-tg-text",
        "hover:bg-tg-hover",
      )}
    >
      <span className={clsx("flex shrink-0", destructive ? "text-[#ff595a]" : "text-tg-sub")}>
        {typeof icon === "string" ? <Icon name={icon} size={20} /> : icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge != null && badge > 0 && (
        <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-xl bg-tg-accent px-1.5 text-[13px] text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </button>
  );
}

/* ── unread badge ── */

export function TgBadge({ count, muted, inverted }: { count: number; muted?: boolean; inverted?: boolean }) {
  if (count <= 0) return null;
  return (
    <span
      className={clsx(
        "flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full px-1.5 text-[13px] font-medium leading-none tabular-nums",
        inverted
          ? "bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-tg-active"
          : muted
            ? "bg-tg-gray text-[#18181b] dark:text-white"
            : "text-white",
        !inverted && (muted ? "bg-tg-gray" : "bg-tg-accent"),
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/* ── circular icon button (header, search clear, composer actions) ── */

export function TgIconButton({
  label,
  title,
  onClick,
  active,
  children,
  className,
}: {
  label: string;
  title?: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  active?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      aria-label={label}
      title={title ?? label}
      onClick={onClick}
      className={clsx(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform duration-100 active:scale-90",
        active ? "text-tg-text" : "text-tg-sub",
        "hover:bg-tg-hover",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ── popup panel shell (dropdowns, context menus) ── */

export function TgPopup({
  children,
  className,
  label,
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="menu"
      aria-label={label}
      className={clsx(
        "rounded-xl border border-tg-border bg-tg-bg p-1.5 text-tg-text shadow-[0_8px_32px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.6)]",
        "animate-[tg-menu-pop_0.15s_ease-out]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ── inputs: kill the @tailwindcss/forms focus ring ──
 * The forms plugin paints its focus ring with box-shadow, so
 * `outline-none` alone can't remove it. Inline style wins over
 * every stylesheet — spread onto every text input/textarea. */
export const NO_INPUT_RING: React.CSSProperties = {
  outline: "none",
  boxShadow: "none",
  borderStyle: "none",
  borderWidth: 0,
};

/* ── variant helpers (replace BEM modifier classes) ── */
export const tgChatRow = (active: boolean) =>
  clsx(
    "flex w-full items-center gap-2 rounded-2xl p-[9px] text-start transition-all duration-100 active:scale-[0.99]",
    active ? "bg-tg-active text-tg-text" : "text-tg-text hover:bg-tg-hover",
  );

export const tgFolderTab = (active: boolean) =>
  clsx(
    "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-[15px] font-medium leading-[1.4] transition-colors duration-100 active:scale-95",
    active ? "bg-[rgba(255,102,0,0.12)] text-tg-accent" : "text-tg-sub hover:bg-tg-hover",
  );

export const tgSearchBox = (extra?: string) =>
  clsx(
    "flex h-10 items-center gap-2 rounded-xl border border-tg-border bg-tg-hover px-3 text-tg-sub transition-colors focus-within:border-tg-accent focus-within:bg-tg-active",
    extra,
  );

/* ── toast (unavailable actions, errors) ── */

export function TgToast({ text }: { text: string }) {
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-[150] max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-[tg-fade-in_0.15s_ease-out] rounded-3xl border border-tg-border bg-white px-4 py-2.5 text-center text-[15px] text-[#18181b] shadow-[0_8px_32px_rgba(0,0,0,0.15)] dark:bg-[#17171a] dark:text-white dark:shadow-[0_8px_32px_rgba(0,0,0,0.6)]"
    >
      {text}
    </div>
  );
}

/* ── typing indicator (three bouncing dots, telegram style) ── */

export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-[5px] w-[5px] animate-[tg-typing-dot_1.2s_ease-in-out_infinite] rounded-full bg-tg-accent"
          style={{ animationDelay: `${i * 0.2}s` }}
        />
      ))}
    </span>
  );
}

/* Telegram's own "typing" Lottie (assets/tgs/message/Typing.tgs, decompressed
 * and tinted to our accent). Plays the puddle→three-dots morph in the header
 * and chat rows; falls back to the CSS dots if lottie or the asset is absent. */
export function TypingLottie({ size = 18 }: { size?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    if (failed) return undefined;
    let alive = true;
    let anim: { destroy: () => void } | null = null;
    // Fetch the animation data ourselves: lottie-web's built-in path loader
    // sets XMLHttpRequest responseType='json' and then reads responseText,
    // which throws InvalidStateError on every modern browser.
    void Promise.all([
      import("lottie-web"),
      fetch("/lottie/typing.json")
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("missing typing lottie"))))
        .then((j) => j as unknown),
    ])
      .then(([m, animationData]) => {
        if (!alive || !ref.current) return;
        const player = ((m as { default?: unknown }).default ?? m) as {
          loadAnimation: (o: Record<string, unknown>) => { destroy: () => void };
        };
        anim = player.loadAnimation({
          container: ref.current,
          renderer: "svg",
          loop: true,
          autoplay: true,
          animationData,
        });
      })
      .catch(() => setFailed(true));
    return () => {
      alive = false;
      try {
        anim?.destroy();
      } catch {
        /* ignore */
      }
    };
  }, [failed]);
  if (failed) return <TypingDots />;
  return <span ref={ref} className="inline-block shrink-0 align-middle" style={{ width: size, height: size }} aria-hidden="true" />;
}
