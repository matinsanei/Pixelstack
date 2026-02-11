"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Icon from "@/components/AppIcon";

interface MobileMenuLink {
  title: string;
  path: string;
  icon: string;
}

const mobileMenuLinks: MobileMenuLink[] = [
  { title: "خانه", path: "/", icon: "Home" },
  { title: "دسته‌بندی", path: "/categories", icon: "Grid" },
  { title: "سبد خرید", path: "/cart", icon: "ShoppingCart" },
  { title: "پروفایل", path: "/dashboard", icon: "User" },
];

type GlassMode = "light" | "dark" | "tinted";

interface MobileFooterProps {
  cartItemsCount?: number;
  glassMode?: GlassMode;
  tintColor?: string;
}

const MobileFooter: React.FC<MobileFooterProps> = ({
  cartItemsCount = 0,
  glassMode = "light",
  tintColor = "rgba(255,255,255,0.1)",
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const footerRef = useRef<HTMLElement>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [touchedItem, setTouchedItem] = useState<string | null>(null);

  // Normalize paths and check for active route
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

  // Handle scroll effects
  useEffect(() => {
    // Scroll effects removed as requested
  }, []);

  // Handle system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDarkMode(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setIsDarkMode(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  // Generate dynamic styles based on mode and theme
  const getGlassStyles = () => {
    const baseStyles = {
      background: tintColor,
      backdropFilter: "blur(12px) saturate(150%) contrast(110%)",
      boxShadow: "0 -2px 10px rgba(0,0,0,0.05)",
      borderColor: "rgba(255,255,255,0.12)",
    };

    if (isDarkMode) {
      return {
        ...baseStyles,
        background: "rgba(0,0,0,0.25)",
        borderColor: "rgba(255,255,255,0.1)",
        boxShadow: "0 -2px 10px rgba(0,0,0,0.15)",
      };
    }

    if (glassMode === "tinted" && tintColor) {
      return {
        ...baseStyles,
        background: tintColor,
      };
    }

    return baseStyles;
  };

  const footerClasses = `
    lg:hidden fixed bottom-1 left-2 right-2 z-[100]
    border-t border-white/10
    flex items-center justify-evenly px-3 gap-1.5 rounded-2xl
    mx-auto max-w-lg transition-all duration-200 ease-out py-1.5 mb-0.5
    safe-area-bottom shadow-md backdrop-blur-[8px]
    bg-white/40 dark:bg-black/30
  `.trim();

  return (
    <footer
      ref={footerRef}
      className={footerClasses}
      style={{ ...getGlassStyles(), background: isDarkMode ? "rgba(20,20,20,0.28)" : "rgba(255,255,255,0.38)", borderRadius: "1rem", marginBottom: 4 }}
    >
      {/* Glass effect overlays */}
      <div className="absolute inset-0 rounded-2xl pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-white/20 to-transparent rounded-2xl" />
        <div className="absolute inset-0 shadow-[inset_0_2px_6px_rgba(255,255,255,0.15)] rounded-2xl" />
        <div
          className="absolute inset-0 opacity-20 mix-blend-overlay"
          style={{
            backgroundImage:
              'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'400\' height=\'400\'><filter id=\'n\'><feTurbulence baseFrequency=\'0.035\' numOctaves=\'3\' stitchTiles=\'stitch\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23n)\' opacity=\'0.03\' fill=\'white\'/></svg>")',
          }}
        />
      </div>

      {mobileMenuLinks.map((link) => {
        const isActive = isActivePage(link.path);
        const isInactiveDark = !isActive && isDarkMode;
        return (
          <button
            key={link.title}
            onClick={() => router.push(link.path)}
            onTouchStart={() => setTouchedItem(link.path)}
            onTouchEnd={() => setTouchedItem(null)}
            className={`
              relative z-10 flex flex-col items-center justify-center
              w-12 py-1.5 px-1 rounded-xl font-semibold text-[11px]
              transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
              hover:scale-105 active:scale-95 group
              ${touchedItem === link.path ? "scale-95" : ""}
              ${
                isActive
                  ? "text-blue-600 bg-white/70 scale-[1.03] shadow-[0_2px_6px_rgba(59,130,246,0.12)] backdrop-blur-md border border-blue-100"
                  : `${isInactiveDark ? "text-white" : "text-gray-800"} hover:bg-white/40 hover:text-blue-500 border border-transparent`}
            `}
            style={{ minWidth: 0 }}
            aria-label={link.title}
          >
            <span className="relative flex items-center justify-center">
              <Icon
                name={link.icon}
                size={18}
                className={`
                  transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
                  group-hover:scale-110
                  ${touchedItem === link.path ? "scale-90" : ""}
                  ${isActive ? "text-blue-600" : isInactiveDark ? "text-white" : "text-gray-700"}
                `}
              />
              {link.path === "/cart" && cartItemsCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-blue-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-[0_1px_5px_rgba(59,130,246,0.5)] animate-pulse">
                  {cartItemsCount > 99 ? "99+" : cartItemsCount}
                </span>
              )}
            </span>
            <span className="mt-0.5 text-[10px] whitespace-nowrap font-medium tracking-tight">
              {link.title}
            </span>
          </button>
        );
      })}
    </footer>
  );
};

export default memo(MobileFooter);