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

// KDE-Plasma-style morph: stays a floating pill until 500px, then docks flush to edges
const FOOTER_FLOAT_BOTTOM = 8;
const FOOTER_FLOAT_INSET = 12;
const FOOTER_FLOAT_RADIUS = 20;
const FOOTER_FLOAT_PADDING_Y = 10;
const FOOTER_DOCK_BOTTOM = 0;
const FOOTER_DOCK_INSET = 0;
const FOOTER_DOCK_RADIUS = 0;
const FOOTER_DOCK_PADDING_Y = 4;
const MORPH_START = 500;

const MobileFooter: React.FC<MobileFooterProps> = ({
  cartItemsCount = 0,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const footerRef = useRef<HTMLElement>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [touchedItem, setTouchedItem] = useState<string | null>(null);
  const [isDocked, setIsDocked] = useState(false);
  const t = useTranslations("nav");

  const mobileMenuLinks: MobileMenuLink[] = useMemo(() => [
    { title: t("home"), path: "/", icon: "Home" },
    { title: t("categories"), path: "/categories", icon: "Grid" },
    { title: t("products"), path: "/products", icon: "Package" },
    { title: t("dashboard"), path: "/dashboard", icon: "User" },
  ], [t]);

  // Normalize paths and determine active navigation state
  const normalizePath = (p?: string | null) => {
    if (!p) return "/";
    if (p === "/") return "/";
    return p.replace(/\/+$/, "");
  };

  const isActivePage = (path: string) => {
    const current = normalizePath(pathname);
    const target = normalizePath(path);
    return (
      current === target ||
      (target !== "/" && current.startsWith(target + "/"))
    );
  };

  // Follow the site theme (dark class on <html>), not the OS preference
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setIsDarkMode(root.classList.contains("dark"));
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Dock morph: flip a class once past the threshold — CSS transition does the animation (no per-frame writes)
  useEffect(() => {
    let ticking = false;

    const update = () => {
      ticking = false;
      const docked = window.scrollY > MORPH_START;
      setIsDocked((prev) => (prev === docked ? prev : docked));
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Generate enterprise-grade liquid glass styling based on theme
  const getGlassStyles = () => {
    if (isDarkMode) {
      return {
        background:
          "linear-gradient(135deg, rgba(20,20,30,0.95) 0%, rgba(30,30,40,0.92) 100%)",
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
      background:
        "linear-gradient(135deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.93) 100%)",
      boxShadow: `
        0 8px 32px rgba(31,38,135,0.12),
        0 4px 16px rgba(31,38,135,0.08),
        inset 0 1px 0 rgba(255,255,255,0.9),
        inset 0 -1px 0 rgba(0,0,0,0.04)
      `,
      border: "1px solid rgba(255,255,255,0.6)",
    };
  };

  const footerClasses = `
    lg:hidden fixed z-[100]
    flex items-center justify-evenly px-3 gap-2
    mx-auto max-w-lg
    transition-[bottom,inset-inline-start,inset-inline-end,border-radius,padding-top,padding-bottom] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]
  `.trim();

  return (
    <footer
      ref={footerRef}
      className={footerClasses}
      style={{
        ...getGlassStyles(),
        position: "fixed",
        bottom: isDocked ? FOOTER_DOCK_BOTTOM : FOOTER_FLOAT_BOTTOM,
        insetInlineStart: isDocked ? FOOTER_DOCK_INSET : FOOTER_FLOAT_INSET,
        insetInlineEnd: isDocked ? FOOTER_DOCK_INSET : FOOTER_FLOAT_INSET,
        borderRadius: isDocked ? FOOTER_DOCK_RADIUS : FOOTER_FLOAT_RADIUS,
        paddingTop: isDocked ? FOOTER_DOCK_PADDING_Y : FOOTER_FLOAT_PADDING_Y,
        paddingBottom: isDocked ? FOOTER_DOCK_PADDING_Y : FOOTER_FLOAT_PADDING_Y,
        overflow: "hidden",
        zIndex: 100,
      }}
    >
      {/* Multi-layer glass visual layers */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Primary gradient layer */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: isDarkMode
              ? "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 50%, rgba(0,0,0,0.1) 100%)"
              : "linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.6) 100%)",
          }}
        />

        {/* ✅ Fixed shimmer animation (no style conflict now) */}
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

        {/* Decorative edges */}
        <div
          className="absolute top-0 inset-x-0 h-[1px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)"
              : "linear-gradient(90deg, transparent, rgba(255,255,255,0.9), transparent)",
          }}
        />
        <div
          className="absolute bottom-0 inset-x-0 h-[1px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(90deg, transparent, rgba(0,0,0,0.4), transparent)"
              : "linear-gradient(90deg, transparent, rgba(0,0,0,0.08), transparent)",
          }}
        />
        <div
          className="absolute inset-y-0 start-0 w-[1px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(180deg, transparent, rgba(255,255,255,0.15), transparent)"
              : "linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)",
          }}
        />
        <div
          className="absolute inset-y-0 end-0 w-[1px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(180deg, transparent, rgba(255,255,255,0.15), transparent)"
              : "linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)",
          }}
        />

        {/* Sub-noise and reflection */}
        <div
          className={`absolute inset-0 ${
            isDarkMode ? "opacity-[0.15] mix-blend-overlay" : "opacity-[0.25] mix-blend-multiply"
          }`}
          style={{
            backgroundImage:
              'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\'><filter id=\'noise\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23noise)\' opacity=\'1\'/></svg>")',
            backgroundSize: "128px 128px",
            filter: isDarkMode ? undefined : "grayscale(1) brightness(1.45)",
          }}
        />
      </div>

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
              w-14 ${isDocked ? "h-10" : "h-12"}
              transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
              active:scale-95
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
            <Icon
              name={link.icon}
              size={isDocked ? 18 : 20}
              strokeWidth={isActive ? 3 : 2}
            />
            <span className="text-[9.5px] font-semibold leading-none">
              {link.title}
            </span>
          </button>
        );
      })}
    </footer>
  );
};

export default memo(MobileFooter);
