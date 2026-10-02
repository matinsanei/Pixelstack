"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Image from "next/image";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/core/providers/AuthContext";
import { useCart } from "@/core/providers/CartContext";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import { categoryHref } from "@/shared/utils/category-url";
import Icon from "@/shared/ui/AppIcon";

function toCategoryGlobalId(raw: string | number): string {
  const s = String(raw);
  if (/^\d+$/.test(s)) {
    if (typeof window !== "undefined" && typeof window.btoa === "function") return window.btoa(`Category:${s}`);
    try { return Buffer.from(`Category:${s}`).toString("base64"); } catch { return s; }
  }
  return s;
}
import Logo from "./navbarcomponents/Logo";
import useWeakDevice from "@/shared/hooks/useWeakDevice";
import NavBar from "./navbarcomponents/navbar";
import CartButton from "./navbarcomponents/CartButton";
import MobileSearchOverlay from "./navbarcomponents/MobileSearchOverlay";
import UserMenu from "./navbarcomponents/UserMenu";
import ThemeSwitcher from "@/shared/ui/ThemeSwitcher";
import LanguageSwitcher from "./navbarcomponents/LanguageSwitcher";
import { useShop } from "@/core/providers/ShopContext";
import { useCatalogCart } from "@/features/catalog/CatalogCartContext";
import api from "@/services/api";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useTranslations, useLocale } from "next-intl";

interface MenuItem {
  title: string;
  path?: string;
  action?: () => Promise<void>;
  icon: string;
}

interface Suggestion {
  id: string | number;
  type: "product" | "category";
  name: string;
  slug: string;
  globalId?: string;
  image?: string;
  price?: number;
  currency?: string | null;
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

// ─── Desktop Header (with scroll transforms, search suggestions, etc.) ───
const DesktopHeader: React.FC<{ variant: string }> = ({ variant }) => {
  const { user, logout } = useAuth();
  const t = useTranslations();
  const locale = useLocale();
  const cartBump = useCartBump();
  // Catalog-mode shops: no cart, no accounts, no language switcher (single locale).
  const shop = useShop();
  const isCatalog = shop.mode === 'catalog';
  const singleLocale = shop.locales.length < 2;

  const { cart } = useCart();
  const cartItemsCount = cart?.lines?.reduce((s, l) => s + (l.quantity || 0), 0) ?? 0;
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
  const debouncedSearch = useDebounce(searchValue, 300);

  // Split once per render so the dropdown can stagger rows (categories first).
  const categorySuggestions = useMemo(() => suggestions.filter(s => s.type === "category"), [suggestions]);
  const productSuggestions = useMemo(() => suggestions.filter(s => s.type === "product"), [suggestions]);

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
    // This subtree is CSS-hidden below `lg` (1024px); on mobile the scroll
    // transforms are dead work that re-renders a hidden tree every scroll
    // frame. Skip all of it on non-desktop widths (mobile uses MobileHeader).
    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(min-width: 1024px)").matches
    ) {
      return;
    }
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

  const handleSuggestionClick = useCallback(
    (sugg: Suggestion) => {
      setSearchOpen(false);
      setSearchValue("");
      if (sugg.type === "product") {
        // i18n router auto-prefixes locale — do not pass locale here
        router.push(productHref(sugg as any) || `/product/${sugg.slug}`);
      } else {
        const rawId = (sugg as any).globalId ?? sugg.id;
        const catId = rawId != null ? toCategoryGlobalId(rawId) : null;
        const href = catId ? categoryHref({ id: catId, name: sugg.name } as any) : null;
        router.push(href || `/products?categories=${sugg.slug}`);
      }
    },
    [router],
  );

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (suggestions.length === 1) handleSuggestionClick(suggestions[0]);
      else if (searchValue.trim()) router.push(`/search?q=${encodeURIComponent(searchValue)}`);
      setSearchOpen(false);
    },
    [suggestions, searchValue, router, handleSuggestionClick],
  );

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setSearchOpen(false);
      setMenuOpen(false);
    }
  }, []);

  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (menuOpen || searchOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [menuOpen, searchOpen, handleClickOutside, handleKeyDown]);

  useEffect(() => {
    if (debouncedSearch.length > 1) {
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
        .catch(() => { if (!cancelled) setSuggestions([]); })
        .finally(() => { if (!cancelled) setSearchLoading(false); });
      return () => { cancelled = true; };
    } else {
      setSuggestions([]);
    }
  }, [debouncedSearch]);

  const menuItems: MenuItem[] = useMemo(() => [
    { title: t('dashboard.title'), path: "/dashboard", icon: "LayoutDashboard" },
    { title: t('dashboard.orders.title'), path: "/dashboard?tab=orders", icon: "ShoppingBag" },
    // { title: t('dashboard.addresses.title'), path: "/addresses", icon: "MapPin" },
    // { title: t('common.profile'), path: "/profile", icon: "User" },
    // { title: t('common.settings'), path: "/settings", icon: "Settings" },
    {
      title: t('common.logout'),
      action: async () => { try { await logout(); } catch (error) { console.error("Logout error:", error); } },
      icon: "LogOut",
    },
  ], [logout, t]);

  const userName = user
    ? user.authMethods?.email?.email?.split("@")[0] || user.username || t("dashboard.overview.user")
    : null;

  // Weak phones: backdrop-blur on a fixed header forces the GPU to re-blur
  // the whole bar every scroll frame — solid background instead.
  const weakDevice = useWeakDevice();
  const headerBg = weakDevice
    ? "bg-white dark:bg-[#0c0c0e]"
    : "backdrop-blur-sm bg-white/80 dark:bg-[#0c0c0e]/95";

  const headerStyle: React.CSSProperties = variant === "dynamic"
    ? {
        top: `${top}px`,
        insetInlineStart: `${leftRight}px`,
        insetInlineEnd: `${leftRight}px`,
        height: `${height}px`,
        borderRadius: `${borderRadius}px`,
        paddingTop: `${innerPadding}px`,
        paddingBottom: `${innerPadding}px`,
        transform: isHidden ? "translateY(-110%)" : "translateY(0)",
        transition: "all 0.25s cubic-bezier(0.64, 0, 0.36, 1)",
      }
    : { top: 0, insetInlineStart: 0, insetInlineEnd: 0, height: 56, borderRadius: 0 };

  return (
    <header
      className={`fixed z-50 ${headerBg} border-b border-white/10 dark:border-white/10 shadow-sm shadow-black/30 dark:shadow-black/50 transition-[transform,box-shadow,background-color] duration-300`}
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
          <div className="relative" ref={searchContainerRef}>
            <div className={`relative transition-all duration-300 ${searchOpen ? "w-[380px]" : "w-[240px]"}`}>
              <input
                ref={inputRef}
                type="text"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onFocus={() => setSearchOpen(true)}
                placeholder={t('common.searchPlaceholder')}
                className="w-full h-10 ps-11 pe-9 text-sm bg-gray-100/90 dark:bg-zinc-800/90 border border-gray-300/60 dark:border-zinc-600/60 text-gray-900 dark:text-zinc-100 placeholder:text-gray-500 dark:placeholder:text-zinc-400 rounded-xl transition-all duration-200 outline-none hover:bg-gray-50 dark:hover:bg-zinc-800 hover:border-gray-400 dark:hover:border-zinc-500 focus:bg-white dark:focus:bg-zinc-800 focus:border-purple-500 dark:focus:border-[#A855F7] focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-[#A855F7]/20"
              />
              <div className="absolute start-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <Icon name="Search" size={17} className="text-gray-500 dark:text-gray-400" />
              </div>
              {searchValue && (
                <button onClick={() => setSearchValue("")} className="absolute end-2.5 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors">
                  <Icon name="X" size={13} className="text-gray-500 dark:text-gray-400" />
                </button>
              )}
            </div>

            {searchOpen && (searchLoading || suggestions.length > 0) && (
              <div className="search-dropdown-in absolute top-full inset-x-0 mt-2 py-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-xl z-50 max-h-[26rem] overflow-y-auto">
                {searchLoading ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-gray-500 dark:text-gray-400">
                    <Icon name="LoaderCircle" size={16} className="animate-spin" />
                    <span className="text-sm">{t('common.searching')}</span>
                  </div>
                ) : (
                  <>
                    {categorySuggestions.length > 0 && (
                      <div className="px-3 pt-2 pb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">{t('common.categories')}</span>
                      </div>
                    )}
                    {categorySuggestions.map((sugg, idx) => (
                      <div key={`cat-${sugg.id}`} onClick={() => handleSuggestionClick(sugg)}
                        style={{ animationDelay: `${Math.min(idx * 35, 175)}ms` }}
                        className={`search-item-in flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${selectedIndex === idx ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-800/50"}`}>
                        <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                          <Icon name="Folder" size={16} className="text-blue-500 dark:text-blue-400" />
                        </div>
                        <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{sugg.name}</span>
                      </div>
                    ))}
                    {productSuggestions.length > 0 && (
                      <div className="px-3 pt-2 pb-1 border-t border-gray-100 dark:border-gray-800 mt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">{t('common.products')}</span>
                      </div>
                    )}
                    {productSuggestions.map((sugg, idx) => (
                      <div key={`prod-${sugg.id}`} onClick={() => handleSuggestionClick(sugg)}
                        style={{ animationDelay: `${Math.min((categorySuggestions.length + idx) * 35, 280)}ms` }}
                        className={`search-item-in flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${selectedIndex === idx ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-gray-50 dark:hover:bg-gray-800/50"}`}>
                        {sugg.image ? (
                          <div className="relative w-10 h-10 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                            <Image
                              src={sugg.image}
                              alt={sugg.name}
                              fill
                              className="object-cover"
                              sizes="40px"
                              unoptimized
                            />
                          </div>
                        ) : (
                          <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                            <Icon name="Package" size={16} className="text-gray-400" />
                          </div>
                        )}
                        <div className="flex-grow min-w-0">
                          <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{sugg.name}</div>
                        </div>
                        {sugg.price != null && (
                          <span className="font-body text-sm font-bold text-primary-600 dark:text-primary-400 flex-shrink-0">
                            {formatMoney(sugg.price, sugg.currency, locale)}
                          </span>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {!isCatalog && <CartButton cartBump={cartBump} cartItemsCount={cartItemsCount} />}
          {isCatalog && <CatalogCartLink />}
          {!singleLocale && <LanguageSwitcher />}
          <ThemeSwitcher />

          {!isCatalog && (user && userName ? (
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
          ))}
        </div>
      </div>
    </header>
  );
};

// ─── Catalog cart shortcut (catalog-mode shops): plain link with count ───
const CatalogCartLink: React.FC = () => {
  const { count } = useCatalogCart();
  return (
    <a
      href="/cart"
      className="relative flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 text-sm font-medium"
      aria-label="سبد سفارش"
    >
      <Icon name="ShoppingBag" size={16} />
      {count > 0 && (
        <span className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-900 px-1 text-[10px] font-bold text-white dark:bg-zinc-100 dark:text-gray-900">
          {count}
        </span>
      )}
    </a>
  );
};

// ─── Mobile Header (simple sticky, no transforms, no lag) ───
const MobileHeader: React.FC = () => {
  const cartBump = useCartBump();

  const { cart } = useCart();
  const cartItemsCount = cart?.lines?.reduce((s, l) => s + (l.quantity || 0), 0) ?? 0;
  const [searchOpen, setSearchOpen] = useState(false);
  const t = useTranslations();
  const shop = useShop();
  const isCatalog = shop.mode === 'catalog';
  const singleLocale = shop.locales.length < 2;

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 h-14 bg-white dark:bg-[#0c0c0e] border-b border-gray-200 dark:border-white/10"
      role="banner"
    >
      <div className="flex items-center h-full px-3 gap-2">
        <div className="flex items-center flex-shrink-0">
          <Logo showText={false} size={36} />
        </div>

        <button
          onClick={() => setSearchOpen(true)}
          dir="rtl"
          className="flex-1 min-w-0 flex items-center justify-start h-10 px-3 gap-2 bg-gray-100 dark:bg-zinc-800 rounded-xl text-gray-500 dark:text-zinc-400 text-xs border border-gray-200/60 dark:border-zinc-700/60 text-start"
        >
          <Icon name="Search" size={16} className="flex-shrink-0" />
          <span className="truncate text-start">{t('common.searchPlaceholder')}</span>
        </button>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!singleLocale && <LanguageSwitcher />}
          <ThemeSwitcher />
          {!isCatalog && <CartButton cartBump={cartBump} cartItemsCount={cartItemsCount} />}
          {isCatalog && <CatalogCartLink />}
        </div>
      </div>

      <MobileSearchOverlay searchOpen={searchOpen} setSearchOpen={setSearchOpen} />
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
