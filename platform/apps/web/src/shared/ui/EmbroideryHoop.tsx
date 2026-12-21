"use client";

import React, { useEffect, useState } from "react";
import {
  EmbroideryHoopIcon,
  StitchBlossomIcon,
  ThreadedNeedleIcon,
} from "@/shared/ui/EmbroideryIcons";

type PatternId = "wildflowers" | "lavender" | "rose";

interface PatternMeta {
  id: PatternId;
  title: string;
  subtitle: string;
  gifSrc: string;
  staticSrc: string;
  palette: { hex: string; name: string }[];
  Icon: React.FC<{ size?: number; className?: string }>;
}

const PATTERNS: PatternMeta[] = [
  {
    id: "wildflowers",
    title: "مرتع گل‌های صحرایی",
    subtitle: "دوخت زنجیره، برگ‌های مریم‌گلی و گره فرانسوی",
    gifSrc: "/images/embroidery/wildflowers-hoop.gif",
    staticSrc: "/images/embroidery/wildflowers-hoop-static.png",
    palette: [
      { hex: "#5F6F52", name: "سبز مریم‌گلی" },
      { hex: "#D4A037", name: "خردلی" },
      { hex: "#C46B49", name: "آجری" },
      { hex: "#C87D87", name: "رز چرک" },
    ],
    Icon: StitchBlossomIcon,
  },
  {
    id: "lavender",
    title: "شاخه اسطوخودوس",
    subtitle: "ساقه‌های کشیده و غنچه‌های ظریف روی لنین خام",
    gifSrc: "/images/embroidery/lavender-hoop.gif",
    staticSrc: "/images/embroidery/lavender-hoop-static.png",
    palette: [
      { hex: "#6B7B5C", name: "زیتونی" },
      { hex: "#8A7A9C", name: "اسطوخودوس" },
      { hex: "#B0A2C0", name: "یاسی ملایم" },
      { hex: "#C87D87", name: "نوار رز" },
    ],
    Icon: ThreadedNeedleIcon,
  },
  {
    id: "rose",
    title: "گل رز بافت‌دار",
    subtitle: "رز عنکبوتی برجسته در حلقه برگ‌های زیتون",
    gifSrc: "/images/embroidery/rose-hoop.gif",
    staticSrc: "/images/embroidery/rose-hoop-static.png",
    palette: [
      { hex: "#A85C66", name: "رز عمیق" },
      { hex: "#C87D87", name: "رز چرک" },
      { hex: "#5F6F52", name: "برگ زیتون" },
      { hex: "#D4A037", name: "مرکز طلایی" },
    ],
    Icon: EmbroideryHoopIcon,
  },
];

/**
 * Lightweight animated GIF embroidery hoop showcase.
 * Replaces the heavy 1,700-line runtime SVG animation engine so pages stay
 * silky smooth on mobile and low-memory devices while honoring reduced motion.
 */
export default function EmbroideryHoop() {
  const [activeId, setActiveId] = useState<PatternId>("wildflowers");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    try {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mq.addEventListener?.("change", onChange);
      return () => mq.removeEventListener?.("change", onChange);
    } catch {
      return undefined;
    }
  }, []);

  const current = PATTERNS.find((p) => p.id === activeId) ?? PATTERNS[0];

  return (
    <div
      dir="rtl"
      className="relative flex w-full max-w-[360px] flex-col items-center gap-4 px-4 py-6"
    >
      {/* Pattern switcher — compact sage/linen tabs */}
      <div
        role="tablist"
        aria-label="انتخاب طرح کارگاه"
        className="flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
      >
        {PATTERNS.map(({ id, title, Icon }) => {
          const active = id === activeId;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveId(id)}
              className={`inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-150 enabled:active:scale-[0.96] ${
                active
                  ? "bg-[#5B7344] text-[#FAF7F2] dark:bg-[#8CA86E] dark:text-[#172118]"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon size={13} className="shrink-0" />
              <span className="whitespace-nowrap">{title.split(" ")[0]} {title.split(" ")[1]}</span>
            </button>
          );
        })}
      </div>

      {/* Hoop GIF frame — zero SVG animation overhead */}
      <div className="relative flex aspect-square w-[260px] items-center justify-center rounded-full bg-[var(--bg-accent-soft)]/50 p-2 sm:w-[280px]">
        <img
          key={`${current.id}-${reducedMotion ? "static" : "gif"}`}
          src={reducedMotion ? current.staticSrc : current.gifSrc}
          alt={current.title}
          width={280}
          height={280}
          loading="eager"
          decoding="async"
          className="h-full w-full select-none object-contain"
          draggable={false}
        />
      </div>

      {/* Caption & thread palette swatches */}
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {current.title}
        </p>
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          {current.subtitle}
        </p>
        <div
          className="mt-1 flex items-center gap-2"
          aria-label="پالت رنگ نخ‌های طرح"
        >
          {current.palette.map((swatch) => (
            <span
              key={swatch.hex}
              title={swatch.name}
              className="h-3.5 w-3.5 rounded-full border border-black/15 dark:border-white/20"
              style={{ backgroundColor: swatch.hex }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
