"use client";

import React, { memo, useEffect, useMemo, useState } from "react";
import { useRouter, usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import { useCart } from "@/core/providers/CartContext";
import { useShop } from "@/core/providers/ShopContext";
import { isSocialPath } from "@/lib/social-paths";
import { useOwnProfileQuery } from "@/features/social/queries";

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
  const shop = useShop();
  const [isDarkMode, setIsDarkMode] = useState(true);
  const t = useTranslations("nav");

  // Real cart item count from CartContext (not hardcoded)
  const { cart } = useCart();
  const liveCartCount = cart?.lines?.reduce((s: number, l) => s + (l.quantity || 0), 0) ?? 0;
  const cartCount = cartItemsCount > 0 ? cartItemsCount : liveCartCount;

  // Real platform profile handle (claimed username) for the Profile tab.
  // Falls back to login when the session has no claimed profile yet.
  const me = useOwnProfileQuery();
  const profilePath = me.data?.username ? `/u/${me.data.username}` : "/auth/login";

  const mobileMenuLinks: MobileMenuLink[] = useMemo(() => {
    // Social surface gets its own tabs (Feed/Explore/Post/Messages/Profile).
    // Shop tabs stay exactly as they were everywhere else. The Artemify apex
    // is social on every path (including /dashboard).
    if (isSocialPath(pathname) || shop.id === 'artemify') {
      return [
        { title: t("feed"), path: "/feed", icon: "Home", activeIcon: "HomeFill" },
        // Compass: explore = discovery, not literal text search.
        { title: t("explore"), path: "/explore", icon: "Compass", activeIcon: "CompassFill" },
        // Messages active fill uses the contrast chip so the plane's fold
        // notch reads as inverse-color interior lines (user request).
        { title: t("messages"), path: "/messages", icon: "Send", activeIcon: "SendFill" },
        { title: t("profile"), path: profilePath, icon: "User", activeIcon: "UserFill" },
      ];
    }
    return [
      { title: t("home"), path: "/", icon: "Home" },
      { title: t("categories"), path: "/categories", icon: "Grid" },
      { title: t("products"), path: "/products", icon: "Package" },
      { title: t("cart"), path: "/cart", icon: "ShoppingCart" },
      { title: t("dashboard"), path: "/dashboard", icon: "User" },
    ];
  }, [t, pathname, profilePath, shop.id]);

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
    // 8pt grid: 64px bar, 6px rail all around, 44px tab targets (iOS).
    // The active fill is its own 44px chip — it never stretches to the
    // bar edge, so it can't "stick" to the top border.
    <footer
      className={`lg:hidden fixed z-[100] bottom-3 inset-x-3 mx-auto max-w-lg flex flex-col rounded-[20px] px-2 pt-1.5 overflow-hidden transition-transform duration-200 ${kbHide ? "pointer-events-none translate-y-[140%]" : ""}`}
      style={{
        // Solid, opaque surfaces — NO backdrop-filter. Firefox drops the
        // fill on fixed + border-radius + translucent bg + backdrop-filter
        // and paints the pill white in dark mode. Blur is not worth that.
        background: isDarkMode ? "#27272a" : "#ffffff",
        border: `1px solid ${isDarkMode ? "rgba(255,255,255,0.10)" : "#e4e4e7"}`,
        boxShadow: isDarkMode
          ? "0 8px 24px rgba(0,0,0,0.5)"
          : "0 8px 24px rgba(0,0,0,0.12)",
        paddingBottom: "calc(6px + env(safe-area-inset-bottom))",
      }}
    >
      <nav className="flex items-stretch gap-1" aria-label="Tabs">
        {mobileMenuLinks.map((link) => {
          const isActive = isActivePage(link.path);

          return (
            <Link
              key={link.title}
              href={link.path}
              className={`
                relative z-10 flex flex-1 h-11 min-w-0 flex-col items-center justify-center
                rounded-xl
                ${
                  isActive
                    // Active tab = solid inverse chip (Telegram-parity): icon
                    // fills with the OPPOSITE color, so a filled plane/house
                    // keeps its interior lines readable (user request).
                    ? "text-white dark:text-black bg-black dark:bg-white font-bold"
                    : "text-zinc-500 dark:text-white/60 font-medium"
                }
                transition-colors duration-200
              `}
              aria-label={link.title}
              aria-current={isActive ? "page" : undefined}
            >
              <div className="relative tab-pop" key={isActive ? pathname : "idle"}>
                <Icon
                  name={isActive && link.activeIcon ? link.activeIcon : link.icon}
                  size={20}
                  // Active = filled silhouette from activeIcon; inactive = outline.
                />
                {link.path === "/cart" && cartCount > 0 && (
                  <span className="absolute -top-[7px] -end-[7px] bg-black dark:bg-white text-white dark:text-black text-[9px] font-bold rounded-full min-w-[15px] h-[15px] px-1 flex items-center justify-center leading-none">
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </div>

              <span className="mt-[3px] text-[10px] leading-[1.2] tracking-wide truncate max-w-full px-0.5">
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
