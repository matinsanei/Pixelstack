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
  { title: "Home", path: "/", icon: "Home" },
  { title: "Categories", path: "/categories", icon: "Grid" },
  { title: "Cart", path: "/cart", icon: "ShoppingCart" },
  { title: "Profile", path: "/dashboard", icon: "User" },
];

type GlassMode = "light" | "dark" | "tinted";

interface MobileFooterProps {
  cartItemsCount?: number;
  glassMode?: GlassMode;
  tintColor?: string;
}

const MobileFooter: React.FC<MobileFooterProps> = ({
  cartItemsCount = 0,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const footerRef = useRef<HTMLElement>(null);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [touchedItem, setTouchedItem] = useState<string | null>(null);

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

  // Reserved effect hook for scroll-related interactions if needed in future
  useEffect(() => {
    // Scroll-related behavior intentionally disabled
  }, []);

  // Detect system theme preference changes
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDarkMode(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setIsDarkMode(e.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  // Generate enterprise-grade liquid glass styling based on theme
  const getGlassStyles = () => {
    if (isDarkMode) {
      return {
        background:
          "linear-gradient(135deg, rgba(20,20,30,0.85) 0%, rgba(30,30,40,0.75) 100%)",
        backdropFilter: "blur(24px) saturate(180%) contrast(120%)",
        WebkitBackdropFilter: "blur(24px) saturate(180%) contrast(120%)",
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
        "linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.75) 100%)",
      backdropFilter: "blur(24px) saturate(180%) contrast(120%)",
      WebkitBackdropFilter: "blur(24px) saturate(180%) contrast(120%)",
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
    lg:hidden fixed bottom-2 left-3 right-3 z-[100]
    flex items-center justify-evenly px-3 gap-2 rounded-[20px]
    mx-auto max-w-lg transition-all duration-300 ease-out py-2.5 mb-1
    safe-area-bottom
  `.trim();

  return (
    <footer
      ref={footerRef}
      className={footerClasses}
      style={{
        ...getGlassStyles(),
        position: "fixed",
        bottom: "0.5rem",
        left: "0.75rem",
        right: "0.75rem",
        borderRadius: "20px",
        overflow: "hidden",
        zIndex: 100,
      }}
    >
      {/* Multi-layer liquid glass visual system */}
      <div className="absolute inset-0 rounded-[20px] pointer-events-none z-0 overflow-hidden">
        {/* Primary gradient layer */}
        <div
          className="absolute inset-0 rounded-[20px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 50%, rgba(0,0,0,0.1) 100%)"
              : "linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0.6) 100%)",
          }}
        />

        {/* Subtle shimmer animation */}
        <div
          className="absolute inset-0 rounded-[20px] opacity-40"
          style={{
            background: isDarkMode
              ? "linear-gradient(110deg, transparent 25%, rgba(255,255,255,0.1) 50%, transparent 75%)"
              : "linear-gradient(110deg, transparent 25%, rgba(255,255,255,0.6) 50%, transparent 75%)",
            backgroundSize: "200% 100%",
            animation: "shimmer-effect 3s infinite linear",
          }}
        />

        {/* Top highlight edge */}
        <div
          className="absolute top-0 left-0 right-0 h-[1px] rounded-t-[20px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)"
              : "linear-gradient(90deg, transparent, rgba(255,255,255,0.9), transparent)",
          }}
        />

        {/* Bottom shadow edge */}
        <div
          className="absolute bottom-0 left-0 right-0 h-[1px] rounded-b-[20px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(90deg, transparent, rgba(0,0,0,0.4), transparent)"
              : "linear-gradient(90deg, transparent, rgba(0,0,0,0.08), transparent)",
          }}
        />

        {/* Side glow accents */}
        <div
          className="absolute top-0 bottom-0 left-0 w-[1px] rounded-l-[20px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(180deg, transparent, rgba(255,255,255,0.15), transparent)"
              : "linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)",
          }}
        />

        <div
          className="absolute top-0 bottom-0 right-0 w-[1px] rounded-r-[20px]"
          style={{
            background: isDarkMode
              ? "linear-gradient(180deg, transparent, rgba(255,255,255,0.15), transparent)"
              : "linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)",
          }}
        />

        {/* Frosted glass texture */}
        <div
          className="absolute inset-0 opacity-[0.15] mix-blend-overlay rounded-[20px]"
          style={{
            backgroundImage:
              'url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'200\' height=\'200\'><filter id=\'noise\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23noise)\' opacity=\'1\'/></svg>")',
            backgroundSize: "128px 128px",
          }}
        />

        {/* Inner light reflection */}
        <div
          className="absolute inset-0 rounded-[20px]"
          style={{
            boxShadow: isDarkMode
              ? "inset 0 1px 2px rgba(255,255,255,0.1), inset 0 -1px 2px rgba(0,0,0,0.3)"
              : "inset 0 1px 2px rgba(255,255,255,0.8), inset 0 -1px 2px rgba(0,0,0,0.05)",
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
              relative z-10 flex items-center justify-center
              w-12 h-12 rounded-2xl
              transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
              hover:scale-105 active:scale-95 group overflow-hidden
              ${touchedItem === link.path ? "scale-95" : ""}
              ${
                isActive
                  ? isDarkMode
                    ? "text-white"
                    : "text-gray-900"
                  : `${
                      isInactiveDark ? "text-white/60" : "text-gray-600"
                    } hover:text-gray-900 dark:hover:text-white`
              }
            `}
            style={
              isActive
                ? {
                    background: isDarkMode
                      ? "linear-gradient(135deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.08) 100%)"
                      : "linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.75) 100%)",
                    backdropFilter: "blur(12px)",
                    WebkitBackdropFilter: "blur(12px)",
                    boxShadow: isDarkMode
                      ? "0 4px 16px rgba(255,255,255,0.1), inset 0 1px 0 rgba(255,255,255,0.15)"
                      : "0 4px 16px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9)",
                    border: isDarkMode
                      ? "1px solid rgba(255,255,255,0.2)"
                      : "1px solid rgba(0,0,0,0.08)",
                  }
                : {}
            }
            aria-label={link.title}
          >
            <span className="relative flex items-center justify-center">
              <Icon
                name={link.icon}
                size={22}
                className={`
                  transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
                  group-hover:scale-110
                  ${touchedItem === link.path ? "scale-90" : ""}
                  ${
                    isActive
                      ? isDarkMode
                        ? "text-white"
                        : "text-gray-900"
                      : isInactiveDark
                      ? "text-white/60"
                      : "text-gray-600"
                  }
                `}
              />

              {link.path === "/cart" && cartItemsCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-blue-500 text-white text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-[0_1px_5px_rgba(59,130,246,0.5)] animate-pulse">
                  {cartItemsCount > 99 ? "99+" : cartItemsCount}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </footer>
  );
};

export default memo(MobileFooter);