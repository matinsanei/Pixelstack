"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/core/providers/AuthContext";
import Icon from "@/shared/ui/AppIcon";
import Logo from "./navbarcomponents/Logo";
import NavBar from "./navbarcomponents/navbar";
import UserMenu from "./navbarcomponents/UserMenu";
import ThemeSwitcher from "@/shared/ui/ThemeSwitcher";
import LanguageSwitcher from "./navbarcomponents/LanguageSwitcher";
import { useTranslations } from "next-intl";

interface MenuItem {
  title: string;
  path?: string;
  action?: () => Promise<void>;
  icon: string;
}

interface MainHeaderProps {
  variant?: "dynamic" | "sticky" | "floating";
}

// ─── Desktop Header ───
const DesktopHeader: React.FC<{ variant: string }> = ({ variant }) => {
  const { user, logout } = useAuth();
  const t = useTranslations();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const [scrollY, setScrollY] = useState(0);
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);

  const TRANSFORM_THRESHOLD = 500;
  const TRANSFORM_DURATION = 300;
  const STICKY_DURATION = 1200;
  const HIDE_THRESHOLD = TRANSFORM_THRESHOLD + TRANSFORM_DURATION + STICKY_DURATION;

  const calculateTransform = useCallback(
    (scroll: number, start: number, end: number, fromValue: number, toValue: number) => {
      if (scroll <= start) return fromValue;
      if (scroll >= end) return toValue;
      const progress = (scroll - start) / (end - start);
      return fromValue + (toValue - fromValue) * progress;
    },
    []
  );

  const transformStart = TRANSFORM_THRESHOLD;
  const transformEnd = TRANSFORM_THRESHOLD + TRANSFORM_DURATION;

  const top = calculateTransform(scrollY, transformStart, transformEnd, 8, 0);
  const leftRight = calculateTransform(scrollY, transformStart, transformEnd, 16, 0);
  const height = calculateTransform(scrollY, transformStart, transformEnd, 64, 56);
  const borderRadius = calculateTransform(scrollY, transformStart, transformEnd, 8, 0);
  const innerPadding = calculateTransform(scrollY, transformStart, transformEnd, 6, 2);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setScrollY(currentScrollY);

      if (variant === "dynamic") {
        setIsHidden(currentScrollY > lastScrollY.current && currentScrollY > HIDE_THRESHOLD);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [variant, HIDE_THRESHOLD]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setMenuOpen(false);
    }
  }, []);

  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [menuOpen, handleClickOutside, handleKeyDown]);

  const menuItems: MenuItem[] = useMemo(() => [
    { title: t('dashboard.title'), path: "/dashboard", icon: "LayoutDashboard" },
    { title: t('common.profile'), path: "/profile", icon: "User" },
    { title: t('common.settings'), path: "/settings", icon: "Settings" },
    {
      title: t('common.logout'),
      action: async () => { try { await logout(); } catch (error) { console.error("Logout error:", error); } },
      icon: "LogOut",
    },
  ], [logout, t]);

  const userName = user
    ? user.authMethods?.email?.email?.split("@")[0] || user.username || "User"
    : null;

  const headerStyle: React.CSSProperties = variant === "dynamic"
    ? {
        top: `${top}px`,
        left: `${leftRight}px`,
        right: `${leftRight}px`,
        height: `${height}px`,
        borderRadius: `${borderRadius}px`,
        paddingTop: `${innerPadding}px`,
        paddingBottom: `${innerPadding}px`,
        transform: isHidden ? "translateY(-110%)" : "translateY(0)",
        transition: "all 0.25s cubic-bezier(0.64, 0, 0.36, 1)",
      }
    : { top: 0, left: 0, right: 0, height: 56, borderRadius: 0 };

  return (
    <header
      className="fixed z-50 backdrop-blur-sm bg-white/80 dark:bg-[#0c0c0e]/95 border-b border-gray-200 dark:border-white/10 shadow-sm shadow-black/5 dark:shadow-black/50 transition-all duration-300"
      style={headerStyle}
      role="banner"
    >
      <div className="max-w-screen-2xl mx-auto px-4 md:px-6 flex items-center h-full gap-6">
        <div className="flex items-center flex-shrink-0">
          <Logo showText size={36} />
        </div>

        <div className="flex items-center flex-grow">
          <NavBar />
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <LanguageSwitcher />
          <ThemeSwitcher />

          {user && userName ? (
            <div className="relative" ref={menuRef}>
              <button onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center gap-2 px-3.5 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-200 rounded-xl transition-all duration-200 font-medium text-sm shadow-sm border border-gray-800 dark:border-gray-200"
                aria-expanded={menuOpen} aria-controls="user-menu">
                <Icon name="User" size={16} />
                <span className="whitespace-nowrap max-w-[120px] truncate">{userName}</span>
              </button>
              <UserMenu menuOpen={menuOpen} setMenuOpen={setMenuOpen} menuItems={menuItems} />
            </div>
          ) : (
            <button onClick={() => router.push("/auth")}
              className="flex items-center gap-2 px-3.5 py-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-200 rounded-xl transition-all duration-200 font-medium text-sm shadow-sm border border-gray-800 dark:border-gray-200">
              <Icon name="User" size={16} />
              <span>{t('common.login')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

// ─── Mobile Header ───
const MobileHeader: React.FC = () => {
  const t = useTranslations();

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 h-14 bg-white dark:bg-[#0c0c0e] border-b border-gray-200 dark:border-white/10 transition-colors duration-300"
      role="banner"
    >
      <div className="flex items-center h-full px-3 gap-2">
        <div className="flex items-center flex-shrink-0">
          <Logo showText size={36} />
        </div>

        <div className="flex-grow" />

        <div className="flex-shrink-0">
          <LanguageSwitcher />
        </div>

        <div className="flex-shrink-0">
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  );
};

// ─── Main Export ───
const MainHeader: React.FC<MainHeaderProps> = ({ variant = "dynamic" }) => {
  return (
    <>
      <div className="hidden lg:block">
        <DesktopHeader variant={variant} />
      </div>
      <div className="lg:hidden">
        <MobileHeader />
      </div>
    </>
  );
};

export default MainHeader;
