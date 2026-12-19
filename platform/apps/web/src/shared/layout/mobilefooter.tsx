"use client";

import React, { memo, useEffect, useMemo, useState } from "react";
import { useRouter, usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import { useCart } from "@/core/providers/CartContext";

interface MobileMenuLink {
  title: string;
  path: string;
  icon: string;
  /** Filled silhouette shown for the ACTIVE tab (solid chip style). */
  activeIcon?: string;
}

interface MobileFooterProps {
  cartItemsCount?: number;
  /** Legacy props — kept for call-site compat, intentionally ignored:
   *  the bar is always a fixed floating pill (no morph, ever). */
  glassMode?: "light" | "dark" | "tinted";
  tintColor?: string;
  forceDocked?: boolean;
}

// ENTERPRISE TAB BAR: fixed floating pill with side margins (Telegram-style).
// No scroll morph, no scale/fade animation on icons or labels — the bar is
// structurally static; only the active-tab fill changes, instantly.
const MobileFooter: React.FC<MobileFooterProps> = ({ cartItemsCount = 0 }) => {
  const pathname = usePathname();
  const router = useRouter();
  const [isDarkMode, setIsDarkMode] = useState(true);
  const t = useTranslations("nav");

  // Real cart item count from CartContext (not hardcoded)
  const { cart } = useCart();
  const liveCartCount = cart?.lines?.reduce((s: number, l) => s + (l.quantity || 0), 0) ?? 0;
  const cartCount = cartItemsCount > 0 ? cartItemsCount : liveCartCount;

  // Real platform profile handle (claimed username) for the Profile tab.
  const mobileMenuLinks: MobileMenuLink[] = useMemo(() => {
    return [
      { title: t("home"), path: "/", icon: "Home" },
      { title: t("categories"), path: "/categories", icon: "Grid" },
      { title: t("products"), path: "/products", icon: "Package" },
      { title: t("cart"), path: "/cart", icon: "ShoppingCart" },
      { title: t("dashboard"), path: "/dashboard", icon: "User" },
    ];
  }, [t]);

  // Prefetch all destinations so navigation feels instant like an SPA.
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
    return current === target || (target !== "/" && current.startsWith(target + "/"));
  };

  // Keyboard-aware hide: while ANY text field is focused the fixed bar slides
  // away — on phones the keyboard + fixed-bottom overlay covered the feed
  // composer's send button and made the field visually jump on every resize.
  const [kbHide, setKbHide] = useState(false);
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && !!t.closest("textarea, input, [contenteditable]");
    const onFocusIn = (e: FocusEvent) => setKbHide(isField(e.target));
    const onFocusOut = (e: FocusEvent) => {
      window.setTimeout(() => {
        const el = document.activeElement;
        setKbHide(!!el && isField(el));
      }, 120);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDarkMode(root.classList.contains("dark"));
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return (
    <footer
      className={`lg:hidden fixed z-[100] bottom-0 inset-x-0 bg-alabaster dark:bg-[#181513] border-t border-hairline dark:border-[#3A332C] transition-transform duration-200 ${
        kbHide ? "pointer-events-none translate-y-full" : ""
      }`}
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <nav className="grid grid-cols-5 items-stretch" aria-label="Tabs">
        {mobileMenuLinks.map((link) => {
          const isActive = isActivePage(link.path);

          return (
            <Link
              key={link.title}
              href={link.path}
              className={`relative flex flex-col items-center justify-center gap-1 h-14 min-w-0 transition-colors duration-150 ${
                isActive
                  ? "text-forest-ink dark:text-ivory font-medium"
                  : "text-muted-olive dark:text-[#A39B8F] font-normal hover:text-forest-ink dark:hover:text-ivory"
              }`}
              aria-label={link.title}
              aria-current={isActive ? "page" : undefined}
            >
              {/* Crisp top active hairline indicator */}
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-3 h-[2px] transition-opacity duration-150 ${
                  isActive
                    ? "bg-forest-ink dark:bg-sage-core opacity-100"
                    : "opacity-0"
                }`}
              />
              <div className="relative">
                <Icon
                  name={isActive && link.activeIcon ? link.activeIcon : link.icon}
                  size={19}
                  className="stroke-[1.4]"
                />
                {link.path === "/cart" && cartCount > 0 && (
                  <span className="absolute -top-1.5 -end-2 bg-sage-cta dark:bg-sage-core text-alabaster dark:text-[#172118] text-[9px] font-medium min-w-[14px] h-[14px] px-1 flex items-center justify-center leading-none">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </div>

              <span className="text-[10px] leading-[1.2] tracking-normal truncate max-w-full px-0.5">
                {link.title}
              </span>
            </Link>
          );
        })}
      </nav>
    </footer>
  );
};

export default memo(MobileFooter);
