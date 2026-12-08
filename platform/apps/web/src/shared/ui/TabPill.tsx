'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * TabPill — sliding-pill tab bar, zero animation dependencies.
 *
 * The indicator is an absolutely positioned span that translates to the
 * active button using offsetLeft/offsetWidth (physical px, so RTL/LTR are
 * both correct). The "spring" feel comes from the --ease-spring cubic-bezier
 * in CSS — no JS animation loop, no library, so the cost is ~3KB total and
 * it runs on the compositor even on old devices.
 */
export function TabPill<T extends string>({
  tabs,
  active,
  onChange,
  size = 'md',
  className,
  indicatorBg,
  iconPort,
}: {
  tabs: { id: T; label?: string; icon?: React.ComponentType<{ size?: number | string; strokeWidth?: number }> }[];
  active: T;
  onChange: (id: T) => void;
  size?: 'sm' | 'md';
  className?: string;
  indicatorBg?: string;
  iconPort?: number;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const relocate = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const el = wrap.querySelector<HTMLButtonElement>(`button[data-tab="${CSS.escape(active)}"]`);
    if (!el) return;
    setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
  }, [active]);

  useEffect(() => {
    relocate();
    // Tab labels can re-measure after the web font swaps in or the viewport
    // (font weight) changes; keep the pill glued without any animation loop.
    const ro = new ResizeObserver(relocate);
    if (wrapRef.current) ro.observe(wrapRef.current);
    if (typeof document !== 'undefined' && 'fonts' in document && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(relocate).catch(() => {});
    }
    return () => ro.disconnect();
  }, [relocate]);

  return (
    <div ref={wrapRef} role="tablist" data-size={size} data-ready={pill.ready ? '' : undefined} className={`tab-pill-box ${className ?? ''}`}>
      {/* Inline styles on purpose: the paint must not depend on selector
         cascade/order — theme vars resolve against :root(:root.dark). */}
      <span
        aria-hidden
        className="tab-pill-indicator"
        data-ready={pill.ready ? '' : undefined}
        style={{
          width: pill.width || undefined,
          transform: `translateX(${pill.left}px)`,
          background: indicatorBg ?? 'var(--tab-pill-indicator-bg, #0A0A0A)',
        }}
      />
      {tabs.map((t) => {
        const Icon = t.icon;
        const on = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            data-tab={t.id}
            role="tab"
            aria-selected={on}
            className={`tab-pill-btn ${on ? 'is-active' : ''}`}
            style={on ? { color: pill.ready ? 'var(--tab-pill-indicator-fg, #FFFFFF)' : 'var(--color-text-secondary, #52525B)' } : undefined}
            onClick={() => onChange(t.id)}
          >
            {Icon ? (
              <Icon size={size === 'sm' ? 14 : 16} strokeWidth={iconPort ?? 2.2} />
            ) : null}
            {t.label ? <span>{t.label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
