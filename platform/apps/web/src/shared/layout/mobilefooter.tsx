"use client";

import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCart } from "@/core/providers/CartContext";
import {
  StitchedHomeIcon,
  StitchedGridIcon,
  StitchedBagIcon,
  StitchedUserIcon,
} from "@/shared/ui/EmbroideryIcons";

interface MobileMenuLink {
  title: string;
  path: string;
  IconComp: React.ComponentType<{ size?: number; className?: string }>;
}

interface MobileFooterProps {
  cartItemsCount?: number;
  glassMode?: "light" | "dark" | "tinted";
  tintColor?: string;
  forceDocked?: boolean;
}

/**
 * Floating iOS 26-inspired Squircle Tab Bar for Sara Studio.
 * - Uses native CSS `corner-shape: squircle` (via globals.css) with rounded-[22px]
 * - Custom hand-stitched embroidery SVG icons (Home, Categories, Bag, Profile)
 * - 3-second delayed smooth auto-hide after scrolling down; instant reappear on scroll up
 * - Yields on Product Detail Pages (/product/...) to never clash with Sticky Add-to-Cart
 */
const MobileFooter: React.FC<MobileFooterProps> = ({ cartItemsCount = 0 }) => {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("nav");

  const { cart } = useCart();
  const liveCartCount =
    cart?.lines?.reduce((s: number, l) => s + (l.quantity || 0), 0) ?? 0;
  const cartCount = cartItemsCount > 0 ? cartItemsCount : liveCartCount;

  const mobileMenuLinks: MobileMenuLink[] = useMemo(
    () => [
      { title: t("home"), path: "/", IconComp: StitchedHomeIcon },
      { title: t("categories"), path: "/categories", IconComp: StitchedGridIcon },
      { title: t("cart"), path: "/cart", IconComp: StitchedBagIcon },
      { title: t("dashboard"), path: "/dashboard", IconComp: StitchedUserIcon },
    ],
    [t]
  );

  useEffect(() => {
    mobileMenuLinks.forEach((link) => router.prefetch(link.path));
  }, [mobileMenuLinks, router]);

  const normalizePath = (p?: string | null) => {
    if (!p) return "/";
    if (p === "/") return "/";
    return p.replace(/\/+$/, "");
  };

  const isActivePage = (path: string) => {
    const current = normalizePath(pathname);
    const target = normalizePath(path);
    return (
      current === target || (target !== "/" && current.startsWith(target + "/"))
    );
  };

  const isProductDetail = /^\/(fa|en)?\/?product(\/|$)/.test(pathname || "");

  // Keyboard-aware hide
  const [kbHide, setKbHide] = useState(false);
  useEffect(() => {
    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement &&
      !!el.closest("textarea, input, [contenteditable]");
    const onFocusIn = (e: FocusEvent) => setKbHide(isField(e.target));
    const onFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement;
        setKbHide(!!active && isField(active));
      }, 120);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  // 3-second delayed scroll-down auto-hide, instant smooth return on scroll up
  const [scrollHide, setScrollHide] = useState(false);
  const lastScrollY = useRef(0);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearHideTimer = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };

    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const diff = y - lastScrollY.current;
      if (Math.abs(diff) < 8) return;

      if (diff > 0 && y > 120) {
        // Start a 3-second delay timer if not already waiting to hide
        if (hideTimerRef.current === null && !scrollHide) {
          hideTimerRef.current = window.setTimeout(() => {
            setScrollHide(true);
            hideTimerRef.current = null;
          }, 3000);
        }
      } else if (diff < 0 || y <= 80) {
        // Cancel pending hide immediately and bring the bar back smoothly
        clearHideTimer();
        setScrollHide(false);
      }

      lastScrollY.current = y <= 0 ? 0 : y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearHideTimer();
      window.removeEventListener("scroll", onScroll);
    };
  }, [scrollHide]);

  if (isProductDetail) return null;

  const hidden = kbHide || scrollHide;

  return (
    <div
      className={`lg:hidden fixed z-[100] inset-x-0 flex justify-center pointer-events-none transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        hidden ? "translate-y-[150%] opacity-0" : "translate-y-0 opacity-100"
      }`}
      style={{
        bottom: "calc(12px + env(safe-area-inset-bottom))",
      }}
    >
      <nav
        aria-label="Tabs"
        className="pointer-events-auto w-[92%] max-w-[400px] grid grid-cols-4 gap-1 p-1.5 rounded-[22px] bg-[#FAF7F2]/90 dark:bg-[#1c261a]/95 backdrop-blur-xl border border-[#DCD5C6] dark:border-[#454d42] shadow-[0_10px_30px_rgba(23,33,24,0.10)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      >
        {mobileMenuLinks.map((link) => {
          const isActive = isActivePage(link.path);
          const { IconComp } = link;

          return (
            <Link
              key={link.path}
              href={link.path}
              aria-label={link.title}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 h-[50px] rounded-[16px] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.94] ${
                isActive
                  ? "bg-[#5B7344]/15 text-[#425531] dark:bg-[#d7d7cb]/15 dark:text-[#d7d7cb] font-medium"
                  : "text-[#535C52] dark:text-[#d7d7cb]/70 hover:text-[#172118] dark:hover:text-[#d7d7cb] font-normal"
              }`}
            >
              <div className="relative">
                <IconComp size={20} />
                {link.path === "/cart" && cartCount > 0 && (
                  <span className="absolute -top-1.5 -end-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#5B7344] text-[#FAF7F2] dark:bg-[#d7d7cb] dark:text-[#1c261a] text-[9px] font-medium flex items-center justify-center leading-none">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] leading-tight tracking-normal truncate max-w-full px-1">
                {link.title}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};

export default memo(MobileFooter);
