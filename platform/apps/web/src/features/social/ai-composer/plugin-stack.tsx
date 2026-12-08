/**
 * Expandable plugin stack — the height system, enforced in UI.
 *
 * Contract (mirrors the feed CMS):
 *   COLLAPSED  fixed budget (~560px): caption clamp + hero full + peek
 *              strip + expand key. Collapsed height NEVER follows content.
 *   EXPANDED   inline, capped at 80dvh with inner scroll + sticky collapse.
 *   FULLSCREEN borderless sheet, no cap. The max height IS extendable.
 *
 * Stages: collapsed -> expanded -> fullscreen -> collapsed.
 * Animations are transform/opacity only (perf rule).
 */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "@/shared/ui/AppIcon";
import { MessageBody } from "../message-body";
import { MockPluginFull, MockPluginPeek } from "./mock-plugin-views";
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";
import PluginViewBox from "@/modules/artemis/components/PluginViewBox";
import { ARTEMIS_SANDBOX_ENABLED } from "@/modules/artemis/lib/sandbox-flag";

/**
 * Viewport gate (directive C): the sandboxed host mounts only when the slot
 * is within ±400px of the viewport; off-screen slots unmount → the host
 * effect disposes the plugin's live Boa context → zero memory accumulation.
 */
function useInView(rootMarginPx = 400): [React.RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true); // graceful degradation: always active
      return;
    }
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { rootMargin: `${rootMarginPx}px`, threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMarginPx]);
  return [ref, inView];
}

// ── real plugin resolution (slug → component_id → transpiled code) ──────────

// Module-level cache: the published-plugin list is a small, hot lookup and
// every stack item on the feed needs it. Refreshed per browser session.
// Session cache with a short TTL: a publish can land mid-session (this same
// tab via the composer), so a forever-stale list would show "not available"
// for freshly published plugins. 60s keeps the hot path cheap while making
// new plugins appear within a minute or raw miss → single refetch.
const PLUGINS_CACHE_TTL_MS = 60_000;
let _pluginsCache: { map: Map<string, string>; at: number } | null = null;
let _pluginsInflight: Promise<Map<string, string>> | null = null;

async function fetchPublishedPlugins(): Promise<Map<string, string>> {
  try {
    const r = await fetch("/api/artemis/feed/plugins");
    const data = r.ok ? await r.json() : { plugins: [] };
    const map = new Map<string, string>();
    for (const p of data?.plugins ?? []) {
      if (p?.slug && p?.component_id) map.set(p.slug, p.component_id);
    }
    return map;
  } catch {
    return new Map();
  }
}

async function resolvePluginMeta(
  slug: string,
): Promise<{ componentId: string | null }> {
  try {
    const fresh =
      _pluginsCache && Date.now() - _pluginsCache.at < PLUGINS_CACHE_TTL_MS;
    if (!fresh && !_pluginsInflight) {
      _pluginsInflight = fetchPublishedPlugins()
        .then((map) => {
          _pluginsCache = { map, at: Date.now() };
          return map;
        })
        .finally(() => {
          _pluginsInflight = null;
        });
    }
    const map = fresh ? _pluginsCache!.map : await _pluginsInflight!;
    return { componentId: map.get(slug) ?? null };
  } catch {
    return { componentId: null };
  }
}

/**
 * One stack item: renders the REAL published plugin when one is wired,
 * otherwise falls back to the mock view (current stand-in path).
 *
 * Real path = Artemis component lookup by the plugin's component_id, code
 * rendered through ArtemisComponentHost with the sandbox enabled — the guard
 * ran at publish time, and the WASM path re-checks on the client.
 */
function StackSlot({
  slug,
  props,
  fallbackKey,
}: {
  slug: string;
  props: Record<string, unknown>;
  fallbackKey: string;
}) {
  const [done, setDone] = useState(false);
  const [real, setReal] = useState<{ componentId: string; code: string } | null>(null);
  // Viewport gate — heroic for the memory budget: off-screen slots never
  // mount the WASM host, and unmounted ones dispose their live context.
  const [slotRef, inView] = useInView();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { componentId } = await resolvePluginMeta(slug);
        if (!componentId) {
          if (!cancelled) setDone(true);
          return;
        }
        const r = await fetch(`/api/artemis/component/${encodeURIComponent(componentId)}`);
        const data = r.ok ? await r.json().catch(() => null) : null;
        const code = typeof data?.code === "string" && data.code.trim() ? data.code : null;
        if (!cancelled) {
          if (code) setReal({ componentId, code });
          setDone(true);
        }
      } catch {
        if (!cancelled) setDone(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div ref={slotRef as React.RefObject<HTMLDivElement | null>}>
      {inView ? (
        !done ? (
          <div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5" />
        ) : real ? (
          // PluginViewBox hard-containment: plugin code can never stretch
          // the feed (width scale-fit + height cap + paint containment).
          <PluginViewBox scrollY componentId={real.componentId}>
            <ArtemisComponentHost
              initialCode={real.code}
              props={props as Record<string, any>}
              componentId={real.componentId}
              sandbox={ARTEMIS_SANDBOX_ENABLED}
            />
          </PluginViewBox>
        ) : (
          <MockPluginFull key={fallbackKey} slug={slug} props={props as never} />
        )
      ) : (
        // Off-screen: inert placeholder, no sandbox runtime, no network chip
        <div className="h-40 rounded-xl bg-zinc-50 dark:bg-white/[0.03] border border-dashed border-zinc-200 dark:border-zinc-800" />
      )}
    </div>
  );
}

export interface StackItemView {
  pluginSlug: string;
  props: Record<string, string | number | boolean>;
  hero?: boolean;
}

type Stage = "collapsed" | "expanded" | "fullscreen";

function ExpandKey({ onExpand, count }: { onExpand: () => void; count: number }) {
  return (
    <button
      onClick={onExpand}
      aria-label="Show full post"
      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 py-2 text-[13px] font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
    >
      <Icon name="ChevronDown" size={16} weight="bold" />
      Show more{count > 1 ? ` · ${count} plugins` : ""}
    </button>
  );
}

function CollapseBar({ onCollapse }: { onCollapse: () => void }) {
  return (
    <div className="sticky bottom-0 -mx-1 mt-2 bg-gradient-to-t from-white via-white to-transparent dark:from-black dark:via-black pt-4 pb-1">
      <button
        onClick={onCollapse}
        aria-label="Show less"
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-[var(--color-surface-muted)] py-2 text-[13px] font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
      >
        <Icon name="CaretUp" size={16} weight="bold" />
        Show less
      </button>
    </div>
  );
}

function FullscreenKey({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      aria-label="Open fullscreen"
      className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-bold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
    >
      <Icon name="ArrowsOut" size={16} weight="bold" />
      Open fullscreen
    </button>
  );
}

export function ExpandablePluginStack({
  caption,
  stack,
}: {
  caption: string;
  stack: StackItemView[];
}) {
  const [stage, setStage] = useState<Stage>("collapsed");
  if (stack.length === 0) return null;

  const heroIdx = Math.max(0, stack.findIndex((s) => s.hero));
  const hero = stack[heroIdx];
  const rest = stack.filter((_, i) => i !== heroIdx);

  const fullList = (keyPrefix: string) => (
    <div className="space-y-2">
      {stack.map((s, i) => (
        <StackSlot key={`${keyPrefix}-${i}-${s.pluginSlug}`} slug={s.pluginSlug} props={s.props} fallbackKey={`${keyPrefix}-${i}-${s.pluginSlug}`} />
      ))}
    </div>
  );

  if (stage === "fullscreen") {
    return createPortal(
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--color-surface-muted)]" role="dialog" aria-modal="true" aria-label="Post fullscreen">
        <div className="mx-auto w-full max-w-2xl px-3 py-4 pb-10">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-bold uppercase tracking-wide text-zinc-400">Fullscreen</span>
            <button
              onClick={() => setStage("collapsed")}
              aria-label="Close fullscreen"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
            >
              <Icon name="X" size={18} weight="bold" />
            </button>
          </div>
          <p dir="auto" className="whitespace-pre-wrap text-[14px] leading-7 text-zinc-900 dark:text-zinc-200">
            <MessageBody text={caption} />
          </p>
          <div className="mt-2">{fullList("fs")}</div>
        </div>
      </div>,
      document.body,
    );
  }

  if (stage === "expanded") {
    return (
      <div className="mt-2">
        <p dir="auto" className="whitespace-pre-wrap text-[14px] leading-7 text-zinc-900 dark:text-zinc-200">
          <MessageBody text={caption} />
        </p>
        <div className="mt-2 max-h-[80dvh] overflow-y-auto pr-0.5">
          {fullList("ex")}
          <FullscreenKey onOpen={() => setStage("fullscreen")} />
          <CollapseBar onCollapse={() => setStage("collapsed")} />
        </div>
      </div>
    );
  }

  // collapsed — fixed budget, never follows content
  return (
    <div className="mt-2">
      <p dir="auto" className="line-clamp-3 whitespace-pre-wrap text-[14px] leading-7 text-zinc-900 dark:text-zinc-200">
        <MessageBody text={caption} />
      </p>
      <div className="mt-2 overflow-hidden" style={{ maxHeight: 420 }}>
        <StackSlot slug={hero.pluginSlug} props={hero.props} fallbackKey={`hero-${hero.pluginSlug}`} />
      </div>
      {rest.length > 0 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1" aria-label="More plugins">
          {rest.map((s, i) => (
            <div key={`peek-${i}-${s.pluginSlug}`} className="w-56 shrink-0">
              <MockPluginPeek slug={s.pluginSlug} props={s.props} />
            </div>
          ))}
        </div>
      )}
      <ExpandKey onExpand={() => setStage("expanded")} count={stack.length} />
    </div>
  );
}
