"use client";

import React, { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import { useShop } from "@/core/providers/ShopContext";

// After this many ms the pill collapses to an icon-only chip.
const COLLAPSE_MS = 7000;

/**
 * Floating "Call Support" button.
 * - Always pinned to the RIGHT edge (fixed `right-6`, stays right in RTL).
 * - 90px above the bottom on desktop; raised above the floating mobile footer.
 * - Expands as a glass pill, then collapses to an icon-only chip after 7s.
 *   Hovering re-expands it on desktop.
 * - Touch devices: taps dial directly (tel:).
 * - Desktop: shows a popover with the support number (clickable to call).
 */
export default function FloatingSupportButton() {
  const t = useTranslations("faq");
  const shop = useShop();
  const supportPhone = (shop.brand.supportPhone || "").trim();
  const telHref = `tel:${supportPhone.replace(/[^+\d]/g, "")}`;
  const [isTouch, setIsTouch] = useState(false);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setIsTouch(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  // Collapse to icon-only after 7s. Any hover / open popover keeps it expanded.
  useEffect(() => {
    if (hovered || open) return;
    const timer = setTimeout(() => setExpanded(false), COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [hovered, open]);

  const showExpanded = expanded || open;

  const handleMouseEnter = () => {
    if (isTouch) return;
    setHovered(true);
    setExpanded(true);
  };
  const handleMouseLeave = () => setHovered(false);

  // Per-shop profile only: hide the button entirely when no support phone is set.
  if (!supportPhone) return null;

  const chip = (
    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center text-white">
      <span className="absolute -inset-1 rounded-full bg-zinc-900/50 animate-ping [animation-duration:2.6s]" />
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full from-indigo-500 to-violet-600 shadow-[inset_0_-6px_12px_rgba(0,0,0,0.25),0_4px_12px_rgba(0,0,0,0.3)]">
        <Icon name="Headphones" size={18} strokeWidth={3} />
      </span>
    </span>
  );

  const pill = (extra: string) =>
    `inline-flex items-center rounded-full border bg-neutral-900/90 dark:bg-white/10 backdrop-blur-xl text-white ` +
    `border-white/10 dark:border-white/15 ` +
    `shadow-[0_12px_40px_-10px_rgba(0,0,0,0.55)] dark:shadow-[0_12px_40px_-10px_rgba(0,0,0,0.75)] ` +
    `transition-all duration-500 hover:scale-[1.04] ` +
    (showExpanded ? "gap-1.5 py-1.5 ps-1.5 pe-3.5" : "gap-0 p-1.5") +
    ` ${extra}`;

  const label = (
    <span
      className={`min-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold transition-all duration-500 ${
        showExpanded ? "max-w-40 opacity-100" : "max-w-0 opacity-0"
      }`}
    >
      {t("callSupport")}
    </span>
  );

  // Touch devices: dial directly. Raised above the mobile footer + 90px floor on desktop.
  if (isTouch) {
    return (
      <a
        href={telHref}
        aria-label={t("callSupport")}
        className={`fixed bottom-24 right-6 z-50 sm:bottom-[90px] ${pill("")}`}
      >
        {chip}
        {label}
      </a>
    );
  }

  return (
    <div className="fixed bottom-24 right-6 z-50 flex flex-col items-end gap-2 sm:bottom-[90px]">
      {open && (
        <div className="animate-fade-in-up rounded-xl bg-white dark:bg-neutral-900 border border-gray-200 dark:border-white/10 shadow-xl p-3 text-sm">
          <p className="text-xs text-gray-500 dark:text-gray-400">{t("supportNumberLabel")}</p>
          <a
            href={telHref}
            className="mt-1 inline-flex items-center gap-2 font-semibold text-gray-900 dark:text-white hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <span dir="ltr">{supportPhone}</span>
            <Icon name="Phone" size={14} />
          </a>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        aria-label={t("callSupport")}
        className={pill("")}
      >
        {chip}
        {label}
      </button>
    </div>
  );
}