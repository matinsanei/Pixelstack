/**
 * MOCK plugin renderers honoring the peek/full contract.
 *
 * Each plugin exposes two renderers: a collapsed peek and the full view.
 * TODO: replace with the real renderer — ArtemisComponentHost (transpiled
 * code from /api/feed) inside a sandboxed iframe with postMessage height
 * sync. The peek/full boundary stays exactly where it is here.
 */
"use client";

import React from "react";
import Icon from "@/shared/ui/AppIcon";
type Props = Record<string, string | number | boolean>;

function Shell({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <div className={`overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800 ${tone}`}>
      {children}
    </div>
  );
}

// ── poll ──────────────────────────────────────────────────────────────────

function PollPeek({ props }: { props: Props }) {
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <div className="flex items-center gap-2 p-3">
        <Icon name="ChartBar" size={18} className="shrink-0 text-zinc-400" />
        <p className="truncate text-[13px] font-bold text-zinc-800 dark:text-zinc-100">
          {String(props.question ?? "Poll")}
        </p>
        <span className="ml-auto shrink-0 rounded-md bg-zinc-900 dark:bg-white px-1.5 py-0.5 text-[10px] font-bold text-white dark:text-black">
          POLL
        </span>
      </div>
    </Shell>
  );
}

function PollFull({ props }: { props: Props }) {
  const options = String(props.options ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean)
    .slice(0, 4);
  const shown = options.length > 0 ? options : ["Option one", "Option two"];
  const [picked, setPicked] = React.useState<number | null>(null);
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <div className="p-3">
        <p className="text-[14px] font-bold text-zinc-900 dark:text-white">
          {String(props.question ?? "Poll")}
        </p>
        <div className="mt-2 space-y-1.5">
          {shown.map((o, i) => (
            <button
              key={i}
              onClick={() => setPicked(i)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors ${
                picked === i
                  ? "border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-black"
                  : "border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400"
              }`}
            >
              <span className="truncate">{o}</span>
              {picked === i && <Icon name="Check" size={14} weight="bold" />}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-zinc-400">
          {picked === null ? "Tap to vote" : "Vote counted (mock)"} · {String(props.days ?? 7)} days left
        </p>
      </div>
    </Shell>
  );
}

// ── quiz ──────────────────────────────────────────────────────────────────

function QuizPeek({ props }: { props: Props }) {
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <div className="flex items-center gap-2 p-3">
        <Icon name="Question" size={18} className="shrink-0 text-zinc-400" />
        <p className="truncate text-[13px] font-bold text-zinc-800 dark:text-zinc-100">
          {String(props.title ?? "Quiz")}
        </p>
        {props.reward ? (
          <span className="ml-auto shrink-0 rounded-md bg-[#ff6600] px-1.5 py-0.5 text-[10px] font-bold text-white">
            {String(props.reward)}
          </span>
        ) : null}
      </div>
    </Shell>
  );
}

function QuizFull({ props }: { props: Props }) {
  const [started, setStarted] = React.useState(false);
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <div className="p-3">
        <p className="text-[14px] font-bold text-zinc-900 dark:text-white">
          {String(props.title ?? "Quiz")}
        </p>
        {props.intro ? (
          <p className="mt-1 text-[13px] leading-6 text-zinc-500">{String(props.intro)}</p>
        ) : null}
        <div className="mt-2 flex items-center gap-2">
          <button
            onClick={() => setStarted(true)}
            className="h-9 rounded-lg bg-zinc-900 dark:bg-white px-4 text-[13px] font-bold text-white dark:text-black"
          >
            {started ? "Playing (mock)" : "Start quiz"}
          </button>
          {props.reward ? (
            <span className="text-[12px] font-bold text-[#ff6600]">Win {String(props.reward)}</span>
          ) : null}
        </div>
      </div>
    </Shell>
  );
}

// ── mini-shop ─────────────────────────────────────────────────────────────

function ShopPeek({ props }: { props: Props }) {
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <div className="flex items-center gap-2 p-3">
        <Icon name="ShoppingCart" size={18} className="shrink-0 text-zinc-400" />
        <p className="truncate text-[13px] font-bold text-zinc-800 dark:text-zinc-100">
          {String(props.headline ?? props.product ?? "Product")}
        </p>
        <span className="ml-auto shrink-0 rounded-md bg-zinc-900 dark:bg-white px-1.5 py-0.5 text-[10px] font-bold text-white dark:text-black">
          SHOP
        </span>
      </div>
    </Shell>
  );
}

function ShopFull({ props }: { props: Props }) {
  const [added, setAdded] = React.useState(false);
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <div className="flex items-center gap-3 p-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-200 dark:bg-white/10">
          <Icon name="ShoppingCart" size={22} className="text-zinc-500" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-bold text-zinc-900 dark:text-white">
            {String(props.headline ?? "Featured product")}
          </p>
          <p className="truncate text-[12px] text-zinc-400">{String(props.product ?? "")}</p>
        </div>
        <button
          onClick={() => setAdded(true)}
          className={`h-9 shrink-0 rounded-lg px-4 text-[13px] font-bold ${
            added ? "bg-green-600 text-white" : "bg-[#ff6600] text-white"
          }`}
        >
          {added ? "Added" : String(props.cta ?? "Add to cart")}
        </button>
      </div>
    </Shell>
  );
}

// ── dispatch ──────────────────────────────────────────────────────────────

export function MockPluginPeek({ slug, props }: { slug: string; props: Props }) {
  if (slug === "poll") return <PollPeek props={props} />;
  if (slug === "quiz") return <QuizPeek props={props} />;
  if (slug === "mini-shop") return <ShopPeek props={props} />;
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <p className="p-3 text-[13px] text-zinc-500">Plugin {slug} is not available.</p>
    </Shell>
  );
}

export function MockPluginFull({ slug, props }: { slug: string; props: Props }) {
  if (slug === "poll") return <PollFull props={props} />;
  if (slug === "quiz") return <QuizFull props={props} />;
  if (slug === "mini-shop") return <ShopFull props={props} />;
  return (
    <Shell tone="bg-zinc-50 dark:bg-white/5">
      <p className="p-3 text-[13px] text-zinc-500">Plugin {slug} is not available.</p>
    </Shell>
  );
}
