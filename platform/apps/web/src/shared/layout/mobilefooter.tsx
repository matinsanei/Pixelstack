"use client";

import React, { memo, useEffect, useRef, useState, useMemo } from "react";
import { useRouter, usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import { useCart } from "@/core/providers/CartContext";

interface MobileMenuLink {
  title: string;
  path: string;
  icon: string;
}

type GlassMode = "light" | "dark" | "tinted";

interface MobileFooterProps {
  cartItemsCount?: number;
  glassMode?: GlassMode;
  tintColor?: string;
  // وقتی true باشد فوتر همیشه در حالت docked (چسبیده و کوچک) می‌ماند —
  // برای صفحات تراکنشی مثل سبد خرید و محصول که morph وسط اسکرول حواس‌پرتی است.
  forceDocked?: boolean;
}

const MORPH_START = 500;

const MobileFooter: React.FC<MobileFooterProps> = ({ cartItemsCount = 0, forceDocked = false }) => {
  const pathname = usePathname();
  const router = useRouter();
  const footerRef = useRef<HTMLElement>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [touchedItem, setTouchedItem] = useState<string | null>(null);
  const [isDocked, setIsDocked] = useState(false);
  const t = useTranslations("nav");

  // تعداد واقعی اقلام سبد خرید از CartContext (نه هاردکد) — بج روی کلید سبد خرید
  const { cart } = useCart();
  const liveCartCount = cart?.lines?.reduce((s: number, l) => s + (l.quantity || 0), 0) ?? 0;
  const cartCount = cartItemsCount > 0 ? cartItemsCount : liveCartCount;

  const mobileMenuLinks: MobileMenuLink[] = useMemo(
    () => [
      { title: t("home"), path: "/", icon: "Home" },
      { title: t("categories"), path: "/categories", icon: "Grid" },
      { title: t("products"), path: "/products", icon: "Package" },
      
      { title: t("cart"), path: "/cart", icon: "ShoppingCart" },
      { title: t("dashboard"), path: "/dashboard", icon: "User" },
    ],
    [t]
  );

  // پیش‌کش همه مقصدهای فوتر تا نویگیشن مثل SPA فوری شود — حتی روی دستگاه‌های
  // کم‌رم: چانک‌های JS و پیلود RSC جلوتر از کلیک دانلود می‌شوند و کلیک فقط
  // سوییچ می‌کند (به‌جای صبر برای دانلود + هیدریشن).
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

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDarkMode(root.classList.contains("dark"));
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // اسکرول کاملا هماهنگ با فریم‌ریت (بدون فشار به پردازنده).
  // در حالت forceDocked لیسنر اسکرول اصلا نصب نمی‌شود — همیشه docked.
  useEffect(() => {
    if (forceDocked) {
      setIsDocked(true);
      return;
    }
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setIsDocked(window.scrollY > MORPH_START);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [forceDocked]);

  const docked = forceDocked || isDocked;

  const getGlassStyles = () => ({
    background: isDarkMode ? "rgba(23,24,31,0.82)" : "rgba(255,255,255,0.78)",
    backdropFilter: "blur(20px) saturate(160%)",
    WebkitBackdropFilter: "blur(20px) saturate(160%)",
    border: `1px solid ${isDarkMode ? "rgba(255,255,255,0.1)" : "rgba(127,127,127,0.14)"}`,
    boxShadow: isDarkMode
      ? "0 10px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06)"
      : "0 10px 32px rgba(31,38,135,0.12), inset 0 1px 0 rgba(255,255,255,0.7)",
  });

  return (
    <footer
      ref={footerRef}
      className={`
        lg:hidden fixed z-[100] mx-auto max-w-lg
        flex items-center justify-evenly gap-2 overflow-hidden
        transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]
        ${
          docked
            ? "bottom-0 inset-x-0 rounded-none py-1.5 px-1 border-x-0 border-b-0 h-[60px]" // Docked state
            : "bottom-2 inset-x-3 rounded-[20px] py-2.5 px-3 h-[68px]" // Floating state
        }
      `}
      style={{
        ...getGlassStyles(),
        paddingBottom: docked ? "calc(6px + env(safe-area-inset-bottom))" : "10px",
      }}
    >
      {/* --- دکمه‌ها و آیکون‌ها --- */}
      {mobileMenuLinks.map((link) => {
        const isActive = isActivePage(link.path);

        return (
          <Link
            key={link.title}
            href={link.path}
            onTouchStart={() => setTouchedItem(link.path)}
            onTouchEnd={() => setTouchedItem(null)}
            className={`
              relative z-10 flex flex-col items-center justify-center gap-1
              w-14 h-full rounded-xl
              transition-all duration-300 ease-out
              ${touchedItem === link.path ? "scale-95" : ""}
              ${
                isActive
                  ? "text-purple-600 dark:text-[#C084FC] bg-[#F5F3FF] dark:bg-purple-500/15 shadow-sm"
                  : "text-gray-500 dark:text-white/60 hover:text-gray-800 dark:hover:text-white/90 hover:bg-gray-50 dark:hover:bg-white/5"
              }
            `}
            aria-label={link.title}
            aria-current={isActive ? "page" : undefined}
          >
            {/* سایز آیکون در DOM ثابت است (22)؛ وزن fill/regular حالت فعال را
                متمایز می‌کند و از scale برای واکنش به حالت docked استفاده می‌کنیم. */}
            <div className={`relative transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] origin-bottom ${docked ? "scale-[0.88] translate-y-[2px]" : "scale-100 translate-y-0"}`}>
              <Icon
                name={link.icon}
                size={22}
                // آیکون فعال با وزن fill (سیلوئت پر) — رنگ از رنگ متن دکمه می‌آید
                weight={isActive ? "fill" : "regular"}
              />
              {link.path === "/cart" && cartCount > 0 && (
                <span className="absolute -top-2 -end-2 bg-purple-600 dark:bg-purple-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center shadow-md border-2 border-white dark:border-gray-950">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </div>

            {/* تکست هم با scale و opacity انیمیت می‌شود */}
            <span
              className={`
                text-[11px] leading-tight
                ${isActive ? "font-bold" : "font-medium"}
                transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top
                ${docked ? "scale-90 opacity-80 -translate-y-[1px]" : "scale-100 opacity-100 translate-y-0"}
              `}
            >
              {link.title}
            </span>
          </Link>
        );
      })}
    </footer>
  );
};

export default memo(MobileFooter);