"use client";

import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import { useCart } from "@/core/providers/CartContext";

interface MobileMenuLink {
  title: string;
  path: string;
  icon: string;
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
 * - 4 focused thumb-zone destinations (Home, Categories, Cart, Profile)
 * - Auto-hides gently on scroll down, reappears on scroll up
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
      { title: t("home"), path: "/", icon: "Home" },
      { title: t("categories"), path: "/categories", icon: "Grid" },
      { title: t("cart"), path: "/cart", icon: "ShoppingBag" },
      { title: t("dashboard"), path: "/dashboard", icon: "User" },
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

  // Hide on Product Detail Pages so the sticky Add-to-Cart bar has full ownership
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

  // Scroll-direction auto-hide (smooth iOS 26 style)
  const [scrollHide, setScrollHide] = useState(false);
  const lastScrollY = useRef(0);
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const diff = y - lastScrollY.current;
      if (Math.abs(diff) < 10) return;

      if (diff > 0 && y > 90) {
        setScrollHide(true);
      } else if (diff < 0) {
        setScrollHide(false);
      }
      lastScrollY.current = y <= 0 ? 0 : y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (isProductDetail) return null;

  const hidden = kbHide || scrollHide;

  return (
    <div
      className={`lg:hidden fixed z-[100] inset-x-0 flex justify-center pointer-events-none transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        hidden ? "translate-y-[150%] opacity-0" : "translate-y-0 opacity-100"
      }`}
      style={{
        bottom: "calc(12px + env(safe-area-inset-bottom))",
      }}
    >
      <nav
        aria-label="Tabs"
        className="pointer-events-auto w-[92%] max-w-[400px] grid grid-cols-4 gap-1 p-1.5 rounded-[22px] bg-[#FAF7F2]/85 dark:bg-[#1c261a]/90 backdrop-blur-xl border border-[#DCD5C6] dark:border-[#454d42] shadow-[0_10px_30px_rgba(23,33,24,0.10)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.42)]"
      >
        {mobileMenuLinks.map((link) => {
          const isActive = isActivePage(link.path);

          return (
            <Link
              key={link.path}
              href={link.path}
              aria-label={link.title}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 h-[50px] rounded-[16px] transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.94] ${
                isActive
                  ? "bg-[#5B7344]/12 text-[#425531] dark:bg-[#d7d7cb]/14 dark:text-[#d7d7cb] font-medium"
                  : "text-[#535C52] dark:text-[#d7d7cb]/65 hover:text-[#172118] dark:hover:text-[#d7d7cb] font-normal"
              }`}
            >
              <div className="relative">
                <Icon
                  name={link.icon}
                  size={19}
                  className={isActive ? "stroke-[1.9]" : "stroke-[1.4]"}
                />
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
