"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/core/providers/AuthContext";
import Icon from "@/shared/ui/AppIcon";
import Logo from "./navbarcomponents/Logo";
import NavBar from "./navbarcomponents/navbar";
import CartButton from "./navbarcomponents/CartButton";
import MobileSearchOverlay from "./navbarcomponents/MobileSearchOverlay";
import UserMenu from "./navbarcomponents/UserMenu";
import useIsMobile from "@/shared/hooks/useIsMobile";
import ThemeSwitcher from "@/shared/ui/ThemeSwitcher";
import Image from "next/image";
import api from "@/services/api";
import { useDebounce } from "@/shared/hooks/useDebounce";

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
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Suggestion {
  id: string | number;
  type: "product" | "category";
  name: string;
  slug: string;
  image?: string;
  price?: number;
}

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
  const [searchLoading, setSearchLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const isMobile = useIsMobile();
  const debouncedSearch = useDebounce(searchValue, 300);

  const effectiveVariant = isMobile ? "sticky" : variant;

  // Scroll-based state
  const [scrollY, setScrollY] = useState(0);
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);
  const HIDE_THRESHOLD =
    SCROLL_CONFIG.TRANSFORM_THRESHOLD +
    SCROLL_CONFIG.TRANSFORM_DURATION +
    SCROLL_CONFIG.STICKY_DURATION;

  // Calculate transform values based on scroll
  const calculateTransform = (
    scroll: number,
    start: number,
    end: number,
    fromValue: number,
    toValue: number,
  ) => {
    if (scroll <= start) return fromValue;
    if (scroll >= end) return toValue;
    const progress = (scroll - start) / (end - start);
    return fromValue + (toValue - fromValue) * progress;
  };

  const transformStart = SCROLL_CONFIG.TRANSFORM_THRESHOLD;
  const transformEnd =
    SCROLL_CONFIG.TRANSFORM_THRESHOLD + SCROLL_CONFIG.TRANSFORM_DURATION;

  const top = calculateTransform(scrollY, transformStart, transformEnd, 8, 0);
  const leftRight = calculateTransform(
    scrollY,
    transformStart,
    transformEnd,
    16,
    0,
  );
  const height = calculateTransform(
    scrollY,
    transformStart,
    transformEnd,
    64,
    56,
  );
  const borderRadius = calculateTransform(
    scrollY,
    transformStart,
    transformEnd,
    8,
    0,
  );
  const innerPadding = calculateTransform(
    scrollY,
    transformStart,
    transformEnd,
    6,
    2,
  );

  // Handle scroll events
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setScrollY(currentScrollY);

      if (effectiveVariant === "dynamic") {
        if (
          currentScrollY > lastScrollY.current &&
          currentScrollY > HIDE_THRESHOLD
        ) {
          setIsHidden(true);
        } else {
          setIsHidden(false);
        }
      } else {
        setIsHidden(false);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [effectiveVariant, HIDE_THRESHOLD]);

  const handleSuggestionClick = useCallback(
    (sugg: Suggestion) => {
      setSearchOpen(false);
      setSearchValue("");
      if (sugg.type === "product") {
        router.push(`/product/${sugg.slug}`);
      } else {
        router.push(`/products?category=${sugg.slug}`);
      }
    },
    [router],
  );

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (suggestions.length === 1) handleSuggestionClick(suggestions[0]);
      else if (searchValue.trim())
        router.push(`/search?q=${encodeURIComponent(searchValue)}`);
      setSearchOpen(false);
    },
    [suggestions, searchValue, router, handleSuggestionClick],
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
      } else if (
        e.key === "Enter" &&
        selectedIndex > -1 &&
        suggestions[selectedIndex]
      ) {
        e.preventDefault();
        handleSuggestionClick(suggestions[selectedIndex]);
      }
    },
    [suggestions, selectedIndex, handleSuggestionClick, isMobile],
  );

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setSearchOpen(false);
      setMenuOpen(false);
    }
  }, []);

  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (
        !isMobile &&
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    },
    [isMobile],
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
    if (!isMobile && debouncedSearch.length > 1) {
      let cancelled = false;
      setSearchLoading(true);
      api
        .get<{ data: Suggestion[] }>(`/api/search/suggestions?q=${debouncedSearch}`)
        .then((res) => {
          if (!cancelled) {
            setSuggestions(res.data.data || []);
            setSelectedIndex(-1);
          }
        })
        .catch(() => {
          if (!cancelled) setSuggestions([]);
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
      return () => { cancelled = true; };
    } else if (!isMobile) {
      setSuggestions([]);
    }
  }, [debouncedSearch, isMobile]);

  const menuItems: MenuItem[] = [
    { title: "Dashboard", path: "/dashboard", icon: "LayoutDashboard" },
    { title: "Orders", path: "/orders", icon: "ShoppingBag" },
    { title: "Addresses", path: "/addresses", icon: "MapPin" },
    { title: "Profile", path: "/profile", icon: "User" },
    { title: "Settings", path: "/settings", icon: "Settings" },
    {
      title: "Logout",
      action: async () => {
        try {
          await logout();
        } catch (error) {
          console.error("Logout error:", error);
        }
      },
      icon: "LogOut",
    },
  ];

  // Improved: Check for user existence and information
  const userName = user
    ? user.authMethods?.email?.email?.split("@")[0] || user.username || "User"
    : null;

  let headerStyle: React.CSSProperties = {
    willChange: "top, left, right, height, transform, opacity, borderRadius",
  };

  switch (effectiveVariant) {
    case "sticky":
      headerStyle = {
        ...headerStyle,
        top: 0,
        left: 0,
        right: 0,
        height: 56,
        borderRadius: 0,
      };
      break;
    case "floating":
      headerStyle = {
        ...headerStyle,
        top: 8,
        left: 16,
        right: 16,
        height: 64,
        borderRadius: 8,
      };
      break;
    case "dynamic":
    default:
      headerStyle = { ...headerStyle };
      break;
  }

  return (
    <>
      <header
        className="fixed z-50 backdrop-blur-xl backdrop-saturate-150 bg-white/70 dark:bg-[#0c0c0e]/90 border-b border-white/10 dark:border-white/10 shadow-sm shadow-black/30 dark:shadow-black/50 transition-all duration-300"
        style={{
          ...headerStyle,
          borderWidth: 0,
          top: effectiveVariant === "dynamic" ? `${top}px` : headerStyle.top,
          left:
            effectiveVariant === "dynamic"
              ? `${leftRight}px`
              : headerStyle.left,
          right:
            effectiveVariant === "dynamic"
              ? `${leftRight}px`
              : headerStyle.right,
          height:
            effectiveVariant === "dynamic" ? `${height}px` : headerStyle.height,
          borderRadius:
            effectiveVariant === "dynamic"
              ? `${borderRadius}px`
              : headerStyle.borderRadius,
          paddingTop:
            effectiveVariant === "dynamic" ? `${innerPadding}px` : undefined,
          paddingBottom:
            effectiveVariant === "dynamic" ? `${innerPadding}px` : undefined,
          transform:
            effectiveVariant === "dynamic" && isHidden
              ? "translateY(-110%)"
              : "translateY(0)",
          transition: prefersReducedMotion()
            ? "all 0.05s ease"
            : "all 0.25s cubic-bezier(0.64, 0, 0.36, 1)",
        }}
        role="banner"
      >
        <div className="max-w-screen-2xl mx-auto px-4 md:px-6 flex items-center h-full gap-6">
          {!isMobile && (
            <>
              {/* Logo Section */}
              <div className="flex items-center flex-shrink-0">
                <Logo />
              </div>

              {/* Navigation Section */}
              <div className="flex items-center flex-grow">
                <NavBar />
              </div>

              {/* Actions Section */}
              <div className="flex items-center gap-2.5 flex-shrink-0">
                {/* Search Bar */}
                <div className="relative" ref={searchContainerRef}>
                  <div
                    className={`relative transition-all duration-300 ${searchOpen ? "w-[380px]" : "w-[240px]"}`}
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      value={searchValue}
                      onChange={(e) => setSearchValue(e.target.value)}
                      onFocus={() => setSearchOpen(true)}
                      placeholder="Search products..."
                      className="w-full h-10 pl-11 pr-3.5 text-sm 
                               bg-gray-100/90 dark:bg-gray-900/90 
                               border border-gray-300/60 dark:border-gray-700/60 
                               text-gray-900 dark:text-gray-100
                               placeholder:text-gray-500 dark:placeholder:text-gray-400
                               rounded-xl transition-all duration-200 outline-none
                               hover:bg-gray-50 dark:hover:bg-gray-900 
                               hover:border-gray-400 dark:hover:border-gray-600
                               focus:bg-white dark:focus:bg-gray-900 
                               focus:border-blue-500 dark:focus:border-blue-400 
                               focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/20"
                    />
                    <div className="absolute left-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                      <Icon
                        name="Search"
                        size={17}
                        className="text-gray-500 dark:text-gray-400"
                      />
                      {searchValue && (
                        <button
                          onClick={() => setSearchValue("")}
                          className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors"
                        >
                          <Icon
                            name="X"
                            size={13}
                            className="text-gray-500 dark:text-gray-400"
                          />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Suggestions Dropdown */}
                  {searchOpen && (searchLoading || suggestions.length > 0) && (
                    <div
                      className="absolute top-full left-0 right-0 mt-2 py-2 
                                  bg-white dark:bg-gray-900 
                                  rounded-xl border border-gray-200 dark:border-gray-700 
                                  shadow-xl backdrop-blur-xl backdrop-saturate-150 z-50 max-h-80 overflow-y-auto"
                    >
                      {searchLoading ? (
                        <div className="flex items-center justify-center gap-2 py-4 text-gray-500 dark:text-gray-400">
                          <Icon name="LoaderCircle" size={16} className="animate-spin" />
                          <span className="text-sm">Searching...</span>
                        </div>
                      ) : (
                        <>
                          {suggestions.filter(s => s.type === "category").length > 0 && (
                            <div className="px-3 pt-2 pb-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">Categories</span>
                            </div>
                          )}
                          {suggestions.filter(s => s.type === "category").map((sugg, idx) => (
                            <div
                              key={`cat-${sugg.id}`}
                              onClick={() => handleSuggestionClick(sugg)}
                              className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors
                                        ${
                                          selectedIndex === idx
                                            ? "bg-blue-50 dark:bg-blue-900/20"
                                            : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
                                        }`}
                            >
                              <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                                <Icon name="Folder" size={16} className="text-blue-500 dark:text-blue-400" />
                              </div>
                              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{sugg.name}</span>
                            </div>
                          ))}
                          {suggestions.filter(s => s.type === "product").length > 0 && (
                            <div className="px-3 pt-2 pb-1 border-t border-gray-100 dark:border-gray-800 mt-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">Products</span>
                            </div>
                          )}
                          {suggestions.filter(s => s.type === "product").map((sugg, idx) => (
                            <div
                              key={`prod-${sugg.id}`}
                              onClick={() => handleSuggestionClick(sugg)}
                              className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors
                                        ${
                                          selectedIndex === idx
                                            ? "bg-blue-50 dark:bg-blue-900/20"
                                            : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
                                        }`}
                            >
                              {sugg.image ? (
                                <Image
                                  src={sugg.image}
                                  alt={sugg.name}
                                  width={40}
                                  height={40}
                                  className="rounded-lg object-cover border border-gray-200 dark:border-gray-700"
                                  unoptimized
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                                  <Icon name="Package" size={16} className="text-gray-400" />
                                </div>
                              )}
                              <div className="flex-grow min-w-0">
                                <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{sugg.name}</div>
                              </div>
                              {sugg.price != null && (
                                <span className="text-sm font-bold text-primary-600 dark:text-primary-400">${sugg.price}</span>
                              )}
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Cart Button - Always Visible */}
                <CartButton
                  cartBump={cartBump}
                  cartItemsCount={cartItemsCount}
                />

                {/* Theme Switcher */}
                <ThemeSwitcher />

                {/* User Menu / Login */}
                {user && userName ? (
                  <div className="relative" ref={menuRef}>
                    <button
                      onClick={() => setMenuOpen(!menuOpen)}
                      className="flex items-center gap-2 px-3.5 py-2 
                               bg-gray-900 dark:bg-gray-100 
                               text-white dark:text-gray-900 
                               hover:bg-gray-800 dark:hover:bg-gray-200 
                               rounded-xl transition-all duration-200 
                               font-medium text-sm shadow-sm
                               border border-gray-800 dark:border-gray-200
                               animate-fade-in"
                      aria-expanded={menuOpen}
                      aria-controls="user-menu"
                    >
                      <Icon name="User" size={16} />
                      <span className="whitespace-nowrap max-w-[120px] truncate">
                        {userName}
                      </span>
                    </button>
                    <UserMenu
                      menuOpen={menuOpen}
                      setMenuOpen={setMenuOpen}
                      menuItems={menuItems}
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => router.push("/auth")}
                    className="flex items-center gap-2 px-3.5 py-2 
                             bg-gray-900 dark:bg-gray-100 
                             text-white dark:text-gray-900 
                             hover:bg-gray-800 dark:hover:bg-gray-200 
                             rounded-xl transition-all duration-200 
                             font-medium text-sm shadow-sm
                             border border-gray-800 dark:border-gray-200"
                  >
                    <Icon name="User" size={16} />
                    <span>Login</span>
                  </button>
                )}
              </div>
            </>
          )}

          {isMobile && (
            <div className="flex items-center w-full py-2 px-3 gap-2">
              {/* Logo */}
              <div className="flex-shrink-0">
                <Logo showText={false} size={48} />
              </div>

              {/* Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="flex-grow relative"
              >
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Search..."
                  className="w-full h-10 pl-10 pr-3 outline-none text-sm 
                           bg-gray-100 dark:bg-gray-900 
                           text-gray-900 dark:text-gray-100
                           placeholder:text-gray-500 dark:placeholder:text-gray-400
                           rounded-xl transition-all duration-200 
                           border border-gray-300/60 dark:border-gray-700/60
                           focus:bg-white dark:focus:bg-gray-900 
                           focus:border-blue-500 dark:focus:border-blue-400 
                           focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/20"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onFocus={() => setSearchOpen(true)}
                  onKeyDown={handleMobileSearchKeyDown}
                />
                <button
                  type={searchValue ? "button" : "submit"}
                  onClick={searchValue ? () => setSearchValue("") : undefined}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 
                           text-gray-500 dark:text-gray-400 
                           hover:bg-gray-200 dark:hover:bg-gray-700 
                           rounded-lg transition-colors"
                  aria-label={searchValue ? "Clear text" : "Search"}
                >
                  {searchValue ? (
                    <Icon name="X" size={16} />
                  ) : (
                    <Icon name="Search" size={16} />
                  )}
                </button>
              </form>

              {/* Cart Button */}
              <div className="flex-shrink-0">
                <CartButton
                  cartBump={cartBump}
                  cartItemsCount={cartItemsCount}
                />
              </div>
            </div>
          )}
        </div>
        {isMobile && (
          <MobileSearchOverlay
            searchOpen={searchOpen}
            setSearchOpen={setSearchOpen}
          />
        )}
      </header>
    </>
  );
};

export default MainHeader;
