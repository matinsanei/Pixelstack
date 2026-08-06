"use client";

import React, { memo, useEffect, useRef, useState, useMemo } from "react";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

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
}

const MORPH_START = 500;

const MobileFooter: React.FC<MobileFooterProps> = ({ cartItemsCount = 0 }) => {
  const pathname = usePathname();
  const router = useRouter();
  const footerRef = useRef<HTMLElement>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [touchedItem, setTouchedItem] = useState<string | null>(null);
  const [isDocked, setIsDocked] = useState(false);
  const t = useTranslations("nav");

  const mobileMenuLinks: MobileMenuLink[] = useMemo(
    () => [
      { title: t("home"), path: "/", icon: "Home" },
      { title: t("categories"), path: "/categories", icon: "Grid" },
      { title: t("products"), path: "/products", icon: "Package" },
      { title: t("dashboard"), path: "/dashboard", icon: "User" },
    ],
    [t]
  );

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

  // اسکرول کاملا هماهنگ با فریم‌ریت (بدون فشار به پردازنده)
  useEffect(() => {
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
  }, []);

  const getGlassStyles = () => {
    if (isDarkMode) {
      return {
        background: "linear-gradient(135deg, rgba(20,20,30,0.95) 0%, rgba(30,30,40,0.92) 100%)",
        boxShadow: `
          0 8px 32px rgba(0,0,0,0.5),
          0 2px 8px rgba(0,0,0,0.4),
          inset 0 1px 0 rgba(255,255,255,0.12),
          inset 0 -1px 0 rgba(0,0,0,0.6)
        `,
        border: "1px solid rgba(255,255,255,0.1)",
      };
    }
    return {
      background: "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.93) 100%)",
      boxShadow: `
        0 8px 32px rgba(31,38,135,0.12),
        0 4px 16px rgba(31,38,135,0.08),
        inset 0 1px 0 rgba(255,255,255,0.9),
        inset 0 -1px 0 rgba(0,0,0,0.04)
      `,
      border: "1px solid rgba(255,255,255,0.6)",
    };
  };

  return (
    <footer
      ref={footerRef}
      className={`
        lg:hidden fixed z-[100] mx-auto max-w-lg
        flex items-center justify-evenly gap-2 overflow-hidden
        transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]
        ${
          isDocked
            ? "bottom-0 inset-x-0 rounded-none py-1.5 px-1 border-x-0 border-b-0 h-[60px]" // Docked state
            : "bottom-2 inset-x-3 rounded-[20px] py-2.5 px-3 h-[68px]" // Floating state
        }
      `}
      style={{
        ...getGlassStyles(),
        paddingBottom: isDocked ? "calc(6px + env(safe-area-inset-bottom))" : "10px",
      }}
    >
      {/* --- لایه‌های گرافیکی نویز و شیشه (بدون هیچ تغییری) --- */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDarkMode
              ? "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 50%, rgba(0,0,0,0.1) 100%)"
              : "linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.6) 100%)",
          }}
        />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage: isDarkMode
              ? "linear-gradient(110deg, transparent 25%, rgba(255,255,255,0.1) 50%, transparent 75%)"
              : "linear-gradient(110deg, transparent 25%, rgba(255,255,255,0.6) 50%, transparent 75%)",
            backgroundSize: "200% 100%",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "0 0",
            animation: "shimmer-effect 3s infinite linear",
          }}
        />
        <div className="absolute top-0 inset-x-0 h-[1px]" style={{ background: isDarkMode ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)" : "linear-gradient(90deg, transparent, rgba(255,255,255,0.9), transparent)" }} />
        <div className="absolute bottom-0 inset-x-0 h-[1px]" style={{ background: isDarkMode ? "linear-gradient(90deg, transparent, rgba(0,0,0,0.4), transparent)" : "linear-gradient(90deg, transparent, rgba(0,0,0,0.08), transparent)" }} />
        <div className="absolute inset-y-0 start-0 w-[1px]" style={{ background: isDarkMode ? "linear-gradient(180deg, transparent, rgba(255,255,255,0.15), transparent)" : "linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)" }} />
        <div className="absolute inset-y-0 end-0 w-[1px]" style={{ background: isDarkMode ? "linear-gradient(180deg, transparent, rgba(255,255,255,0.15), transparent)" : "linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)" }} />
        <div
          className={`absolute inset-0 ${isDarkMode ? "opacity-[0.15] mix-blend-overlay" : "opacity-[0.25] mix-blend-multiply"}`}
          style={{
            backgroundImage: 'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\'><filter id=\'noise\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23noise)\' opacity=\'1\'/></svg>")',
            backgroundSize: "128px 128px",
            filter: isDarkMode ? undefined : "grayscale(1) brightness(1.45)",
          }}
        />
      </div>

      {/* --- دکمه‌ها و آیکون‌ها --- */}
      {mobileMenuLinks.map((link) => {
        const isActive = isActivePage(link.path);

        return (
          <button
            key={link.title}
            onClick={() => router.push(link.path)}
            onTouchStart={() => setTouchedItem(link.path)}
            onTouchEnd={() => setTouchedItem(null)}
            className={`
              relative z-10 flex flex-col items-center justify-center gap-1
              w-14 h-full 
              transition-transform duration-300 ease-out
              ${touchedItem === link.path ? "scale-95" : ""}
              ${
                isActive
                  ? "text-purple-600 dark:text-[#C084FC]"
                  : "text-gray-500 dark:text-white/60 hover:text-gray-800 dark:hover:text-white/90"
              }
            `}
            aria-label={link.title}
            aria-current={isActive ? "page" : undefined}
          >
            {/* تغییر اصلی اینجاست: 
              سایز آیکون در DOM همیشه ثابت است (20). 
              ما از scale برای کوچک کردن آن استفاده می‌کنیم تا مرورگر لگ نزند. 
            */}
            <div className={`transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] origin-bottom ${isDocked ? "scale-[0.85] translate-y-[2px]" : "scale-100 translate-y-0"}`}>
              <Icon
                name={link.icon}
                size={20} // سایز ثابت برای جلوگیری از Reflow
                strokeWidth={isActive ? 3 : 2}
              />
            </div>

            {/* تکست هم با scale و opacity انیمیت می‌شود */}
            <span 
              className={`
                text-[9.5px] font-semibold leading-none
                transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top
                ${isDocked ? "scale-90 opacity-70 -translate-y-[1px]" : "scale-100 opacity-100 translate-y-0"}
              `}
            >
              {link.title}
            </span>
          </button>
        );
      })}
    </footer>
  );
};

export default memo(MobileFooter);