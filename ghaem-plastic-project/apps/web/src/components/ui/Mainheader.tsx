"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, useScroll, useTransform, useMotionValueEvent } from "framer-motion";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import Icon from "@/components/AppIcon";
import Logo from "./navbarcomponents/Logo";
import NavBar from "./navbarcomponents/navbar";
import CartButton from "./navbarcomponents/CartButton";
import MobileSearchOverlay from "./navbarcomponents/MobileSearchOverlay";
import UserMenu from "./navbarcomponents/UserMenu";
import useIsMobile from "@/hooks/useIsMobile";
import ThemeSwitcher from './ThemeSwitcher';
import Image from 'next/image';

interface MenuItem {
  title: string;
  path?: string;
  action?: () => Promise<void>;
  icon: string;
}

const SCROLL_CONFIG = {
  TRANSFORM_THRESHOLD: 500,
  TRANSFORM_DURATION: 300,
  STICKY_DURATION: 1200,
};

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Suggestion {
  type: "product" | "category";
  label: string;
  icon: string;
  image?: string;
}

const demoSuggestions: Suggestion[] = [
  { type: "product", label: "ظرف درب دار بزرگ", icon: "Package", image: "/demo/box1.jpg" },
  { type: "category", label: "ظروف پلاستیکی", icon: "Box", image: "" },
  { type: "product", label: "آبکش بزرگ", icon: "Package", image: "/demo/abkesh.jpg" },
  { type: "category", label: "کیسه فریزر", icon: "Bag", image: "" },
];

function useCartBump() {
  const [cartBump, setCartBump] = useState(false);

  useEffect(() => {
    const handleBump = () => {
      setCartBump(true);
      setTimeout(() => setCartBump(false), 100);
    };
    window.addEventListener("cart-bump", handleBump);
    return () => window.removeEventListener("cart-bump", handleBump);
  }, []);

  return cartBump;
}

interface MainHeaderProps {
  variant?: "dynamic" | "sticky" | "floating";
}

const MainHeader: React.FC<MainHeaderProps> = ({ variant = "dynamic" }) => {
  const { user, logout } = useAuth();
  const cartBump = useCartBump();
  const [cartItemsCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { scrollY } = useScroll();
  const isMobile = useIsMobile();

  const effectiveVariant = isMobile ? "sticky" : variant;

  const top = useTransform(scrollY, [SCROLL_CONFIG.TRANSFORM_THRESHOLD, SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION], [8, 0]);
  const leftRight = useTransform(scrollY, [SCROLL_CONFIG.TRANSFORM_THRESHOLD, SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION], [16, 0]);
  const height = useTransform(scrollY, [SCROLL_CONFIG.TRANSFORM_THRESHOLD, SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION], [64, 48]);
  const borderRadius = useTransform(scrollY, [SCROLL_CONFIG.TRANSFORM_THRESHOLD, SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION], [8, 0]);
  const borderColor = useTransform(
    scrollY,
    [SCROLL_CONFIG.TRANSFORM_THRESHOLD, SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION],
    ["rgb(229, 231, 235)", "rgba(0,0,0,0)"]
  );

  const [isHidden, setIsHidden] = useState(false);
  const HIDE_THRESHOLD = SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION + SCROLL_CONFIG.STICKY_DURATION;

  useMotionValueEvent(scrollY, "change", (latest) => {
    if (effectiveVariant !== "dynamic") {
      setIsHidden(false);
      return;
    }
    const previous = scrollY.getPrevious() ?? 0;
    if (latest > previous && latest > HIDE_THRESHOLD) {
      setIsHidden(true);
    } else {
      setIsHidden(false);
    }
  });

  const handleSuggestionClick = useCallback(
    (sugg: Suggestion) => {
      setSearchOpen(false);
      setSearchValue("");
      if (sugg.type === "product") {
        router.push(`/product/${sugg.label.replace(/\s/g, "-")}`);
      } else if (sugg.type === "category") {
        router.push(`/products?cat=${encodeURIComponent(sugg.label)}`);
      }
    },
    [router]
  );

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (suggestions.length === 1) handleSuggestionClick(suggestions[0]);
      else if (searchValue.trim()) router.push(`/search?q=${encodeURIComponent(searchValue)}`);
      setSearchOpen(false);
    },
    [suggestions, searchValue, router, handleSuggestionClick]
  );

  const handleMobileSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!isMobile || !suggestions.length) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (suggestions.length > 0) {
          setSelectedIndex((i: number) => (i + 1) % suggestions.length);
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (suggestions.length > 0) {
          setSelectedIndex((i: number) => {
            const newIndex = (i - 1 + suggestions.length) % suggestions.length;
            return newIndex;
          });
        }
      } else if (e.key === "Enter" && selectedIndex > -1 && suggestions[selectedIndex]) {
        e.preventDefault();
        handleSuggestionClick(suggestions[selectedIndex]);
      }
    },
    [suggestions, selectedIndex, handleSuggestionClick, isMobile]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setMenuOpen(false);
      }
    },
    []
  );

  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (!isMobile && searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    },
    [isMobile]
  );

  useEffect(() => {
    if (menuOpen || (!isMobile && searchOpen)) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [menuOpen, searchOpen, handleClickOutside, handleKeyDown, isMobile]);

  useEffect(() => {
    if (!isMobile && searchValue.length > 1) {
      const timer = setTimeout(() => {
        const filtered = demoSuggestions.filter((sugg) => sugg.label.includes(searchValue));
        setSuggestions(filtered);
        setSelectedIndex(-1);
      }, 200);
      return () => clearTimeout(timer);
    } else if (!isMobile && searchValue.length <= 1) {
      setSuggestions([]);
    }
  }, [searchValue, isMobile]);

  const menuItems: MenuItem[] = [
    { title: "داشبورد", path: "/dashboard", icon: "Dashboard" },
    { title: "سفارش‌ها", path: "/orders", icon: "ShoppingBag" },
    { title: "آدرس‌ها", path: "/addresses", icon: "MapPin" },
    { title: "پروفایل", path: "/profile", icon: "User" },
    { title: "تنظیمات", path: "/settings", icon: "Settings" },
    {
      title: "خروج",
      action: async () => {
        try {
          await logout();
          router.push("/");
        } catch (error) {
          console.error("خطا در خروج:", error);
        }
      },
      icon: "LogOut",
    },
  ];

  const userName = user?.authMethods?.email?.email.split('@')[0] || user?.username || "کاربر";

  let headerStyle: React.CSSProperties = {
    willChange: "top, left, right, height, transform, opacity, borderRadius",
  };

  switch (effectiveVariant) {
    case "sticky":
      headerStyle = { ...headerStyle, top: 0, left: 0, right: 0, height: 48, borderRadius: 0 };
      break;
    case "floating":
      headerStyle = { ...headerStyle, top: 8, left: 16, right: 16, height: 48, borderRadius: 8 };
      break;
    case "dynamic":
    default:
      headerStyle = { ...headerStyle };
      break;
  }

  return (
    <>
      <motion.header
        className="fixed z-50 bg-surface/70 dark:bg-background/70 border-border/50 backdrop-blur-md"
        style={{
          ...headerStyle,
          borderColor,
          borderWidth: 1,
          borderStyle: "solid",
          top: effectiveVariant === "dynamic" ? top : headerStyle.top,
          left: effectiveVariant === "dynamic" ? leftRight : headerStyle.left,
          right: effectiveVariant === "dynamic" ? leftRight : headerStyle.right,
          height: effectiveVariant === "dynamic" ? height : headerStyle.height,
          borderRadius: effectiveVariant === "dynamic" ? borderRadius : headerStyle.borderRadius,
        }}
        animate={{ y: effectiveVariant === "dynamic" && isHidden ? "-110%" : "0%" }}
        transition={prefersReducedMotion() ? { duration: 0.05 } : { duration: 0.25, ease: [0.64, 0, 0.36, 1] }}
        role="banner"
      >
        <div className="max-w-screen-2xl mx-auto sm:pr-0 md:pr-1 flex items-center h-full">
          {!isMobile && (
            <>
              <div className="flex items-center gap-4">
                <Logo />
              </div>

              <div className="flex items-center justify-right pr-3 gap-2 flex-grow">
                <NavBar />
              </div>

              <div className="flex items-center gap-4">
                <div className="relative" ref={searchContainerRef}>
                  <div className={`relative transition-all duration-200 ${searchOpen ? 'w-[400px]' : 'w-[200px]'}`}>
                    <input
                      ref={inputRef}
                      type="text"
                      value={searchValue}
                      onChange={(e) => setSearchValue(e.target.value)}
                      onFocus={() => setSearchOpen(true)}
                      placeholder="جستجو در محصولات..."
                      className="w-full h-10 pl-12 pr-4 text-sm bg-gray-50/80 dark:bg-gray-800/50 border border-gray-200/50 dark:border-gray-700/50 
                               rounded-xl transition-all duration-200 outline-none
                               hover:bg-white dark:hover:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600
                               focus:bg-white dark:focus:bg-gray-800 focus:border-blue-400 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-400/20"
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                      <Icon name="Search" size={18} className="text-gray-400" />
                      {searchValue && (
                        <button
                          onClick={() => setSearchValue("")}
                          className="p-1 hover:bg-gray-200/70 dark:hover:bg-gray-700/70 rounded-full transition-colors"
                        >
                          <Icon name="X" size={14} className="text-gray-500" />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {/* Suggestions Dropdown */}
                  {searchOpen && suggestions.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-2 py-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-200/50 dark:border-gray-700/50 
                                shadow-lg backdrop-blur-xl backdrop-saturate-150 z-50">
                      {suggestions.map((sugg, idx) => (
                        <div
                          key={`${sugg.type}-${sugg.label}-${idx}`}
                          onClick={() => handleSuggestionClick(sugg)}
                          className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors
                                    ${selectedIndex === idx ? 'bg-gray-100 dark:bg-gray-700/50' : 'hover:bg-gray-50 dark:hover:bg-gray-700/30'}`}
                        >
                          <Icon name={sugg.icon} size={18} className="text-gray-500" />
                          <div>
                            <div className="text-sm font-medium text-gray-700 dark:text-gray-200">{sugg.label}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              {sugg.type === 'product' ? 'محصول' : 'دسته‌بندی'}
                            </div>
                          </div>
                          {sugg.image && (
                            <Image
                              src={sugg.image}
                              alt={sugg.label}
                              width={40}
                              height={40}
                              className="rounded-lg object-cover ml-auto"
                              unoptimized
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <ThemeSwitcher />

                {user ? (
                  <div className="relative" ref={menuRef}>
                    <motion.button
                      onClick={() => setMenuOpen(!menuOpen)}
                      className="text-sm font-semibold text-gray-700 whitespace-nowrap px-3 py-1.5 rounded-md bg-gray-100 border-gray-200 hover:bg-gray-200 transition-colors"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={prefersReducedMotion() ? { duration: 0.05 } : { duration: 0.1 }}
                      aria-expanded={menuOpen}
                      aria-controls="user-menu"
                    >
                      {userName}
                    </motion.button>
                    <UserMenu
                      menuOpen={menuOpen}
                      setMenuOpen={setMenuOpen}
                      menuItems={menuItems}
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => router.push("/auth")}
                    className="text-sm font-semibold text-gray-700 hover:bg-gray-100 px-4 py-2 rounded-md transition-colors"
                  >
                    ورود / ثبت‌نام
                  </button>
                )}

                {user && <CartButton cartBump={cartBump} cartItemsCount={cartItemsCount} />}
              </div>
            </>
          )}

          {isMobile && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={prefersReducedMotion() ? { duration: 0.1 } : { duration: 0.3, ease: "easeOut" }}
              className="flex items-center w-full py-2 px-2"
            >
          <motion.div
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={prefersReducedMotion() ? { duration: 0.1 } : { duration: 0.2, ease: "easeOut" }}
              onClick={() => router.push("/")}
              aria-label="صفحه اصلی IgniteStack"
              className="ml-2 flex-shrink-0"
            >
              <div className="rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center w-9 h-9">
                <Icon name="Package" size={18} className="text-gray-700 dark:text-gray-300" />
              </div>
            </motion.div>              <form onSubmit={handleSearchSubmit} className="flex-grow relative basis-0 mx-2">
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="جستجو..."
                  className="w-full h-10 pl-10 pr-3 outline-none text-sm bg-gray-100/80 dark:bg-gray-800/50 
                           rounded-lg transition-all duration-200 border border-gray-200/30 dark:border-gray-700/30
                           focus:bg-white dark:focus:bg-gray-800 focus:border-blue-400 dark:focus:border-blue-500
                           placeholder:text-gray-500 dark:placeholder:text-gray-400"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={handleMobileSearchKeyDown}
                />
                <button
                  type={searchValue ? "button" : "submit"}
                  onClick={searchValue ? () => setSearchValue("") : undefined}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-500 dark:text-gray-400"
                  aria-label={searchValue ? "پاک کردن متن" : "جستجو"}
                >
                  {searchValue ? (
                    <Icon name="X" size={16} />
                  ) : (
                    <Icon name="Search" size={16} />
                  )}
                </button>
              </form>
            </motion.div>
          )}
        </div>
        {isMobile && (
          <MobileSearchOverlay
            searchOpen={searchOpen}
            setSearchOpen={setSearchOpen}
          />
        )}
      </motion.header>
    </>
  );
};

export default MainHeader;