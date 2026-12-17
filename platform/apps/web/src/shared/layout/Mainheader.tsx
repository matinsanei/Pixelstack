"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Image from "next/image";
import { useRouter, Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import { isSocialPath } from "@/lib/social-paths";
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
import NavBar from "./navbarcomponents/navbar";
import CartButton from "./navbarcomponents/CartButton";
import MobileSearchOverlay from "./navbarcomponents/MobileSearchOverlay";
import UserMenu from "./navbarcomponents/UserMenu";
import ThemeSwitcher from "@/shared/ui/ThemeSwitcher";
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

// ─── Messenger entry (header icon → /messages) ───
// Boxed exactly like ThemeSwitcher/LanguageSwitcher so header keys match.
const MessagesButton: React.FC<{ label: string }> = ({ label }) => {
  return (
    <Link
      href="/messages"
      aria-label={label}
      className="w-[36px] h-[36px] flex items-center justify-center rounded-xl
                 bg-surface-muted dark:bg-surface-muted
                 hover:bg-surface-muted dark:hover:bg-surface-muted
                 border border-border-subtle/60 dark:border-border-strong/60
                 transition-all duration-200 shadow-sm"
    >
      <Icon name="Send" size={17} className="text-text-primary dark:text-text-secondary" />
    </Link>
  );
};

interface MainHeaderProps {
  variant?: "dynamic" | "sticky" | "floating";
}

// ─── Desktop Header (static bar, search suggestions, etc.) ───
const DesktopHeader: React.FC<{ variant: string }> = ({ variant }) => {
  const { user, logout } = useAuth();
  const t = useTranslations();
  const locale = useLocale();
  const cartBump = useCartBump();
  // Catalog-mode shops: no cart, no accounts, no language switcher (single locale).
  const shop = useShop();
  const isCatalog = shop.mode === 'catalog';
  // Social surface: shop nav (Products/Categories/FAQ/Blog) and cart do not
  // belong here — but shop routes keep every pixel untouched.
  const pathname = usePathname();
  const isSocial = isSocialPath(pathname) || shop.id === 'artemify';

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
      // Social surface: people/posts live on Explore — never the shop search.
      if (isSocial) {
        if (searchValue.trim()) router.push(`/explore?q=${encodeURIComponent(searchValue.trim())}`);
        setSearchOpen(false);
        return;
      }
      if (suggestions.length === 1) handleSuggestionClick(suggestions[0]);
      else if (searchValue.trim()) router.push(`/search?q=${encodeURIComponent(searchValue)}`);
      setSearchOpen(false);
    },
    [suggestions, searchValue, router, handleSuggestionClick, isSocial],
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
    // Social surface has no product suggestions — the dropdown stays shut
    // and submit goes to Explore (people/posts search).
    if (isSocial) {
      setSuggestions([]);
      return;
    }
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
  }, [debouncedSearch, isSocial]);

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

  // HUB-STYLE STATIC BAR: flat surface, hairline border, fixed height.
  // No scroll morph — the bar never moves, resizes or re-renders on scroll.
  const headerStyle: React.CSSProperties =
    variant === "sticky"
      ? { top: 0, insetInlineStart: 0, insetInlineEnd: 0, height: 56 }
      : { top: 0, insetInlineStart: 0, insetInlineEnd: 0, height: 64 };

  return (
    <header
      className="fixed z-50 bg-surface dark:bg-surface-muted border-b border-border-subtle dark:border-border-strong"
      style={headerStyle}
      role="banner"
    >
      <div className="max-w-screen-2xl mx-auto px-4 md:px-6 flex items-center h-full gap-6">
        <div className="flex items-center flex-shrink-0">
          <Logo showText size={29} />
        </div>

        <div className="flex items-center flex-grow">
          {isSocial ? (
            <nav className="flex items-center gap-1" aria-label="Social">
              {[
                { href: "/feed", label: "Feed" },
                { href: "/explore", label: "Explore" },
              ].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-lg px-3.5 py-2 text-[13.5px] font-semibold transition-colors ${
                    pathname === l.href || pathname?.startsWith(`${l.href}/`)
                      ? "text-text-primary dark:text-brand-on bg-surface-muted dark:bg-surface/10"
                      : "text-text-secondary hover:text-text-primary dark:hover:text-brand-on hover:bg-surface-muted dark:hover:bg-surface/5"
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          ) : (
            <NavBar />
          )}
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
                placeholder={isSocial ? 'Search people and posts' : t('common.searchPlaceholder')}
                className="w-full h-10 ps-11 pe-9 text-sm bg-surface-muted dark:bg-surface-muted border border-border-subtle dark:border-border-strong text-text-primary dark:text-text-primary placeholder:text-text-muted dark:placeholder:text-text-muted rounded-full transition-colors duration-200 outline-none hover:border-border-subtle dark:hover:border-border-strong focus:bg-surface dark:focus:bg-brand focus:border-border-subtle dark:focus:border-border-strong focus:ring-2 focus:ring-white/15 dark:focus:ring-white/15"
              />
              <div className="absolute start-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <Icon name="Search" size={17} className="text-text-secondary dark:text-brand-on" />
              </div>
              {searchValue && (
                <button onClick={() => setSearchValue("")} className="absolute end-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-text-secondary dark:text-brand-on hover:bg-surface/15 transition-colors">
                  <Icon name="X" size={13} className="text-brand-on" />
                </button>
              )}
            </div>

            {searchOpen && (searchLoading || suggestions.length > 0) && (
              <div className="search-dropdown-in absolute top-full inset-x-0 mt-2 py-2 bg-surface dark:bg-canvas rounded-xl border border-border-subtle dark:border-border-strong shadow-xl z-50 max-h-[26rem] overflow-y-auto">
                {searchLoading ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-text-secondary dark:text-text-muted">
                    <Icon name="LoaderCircle" size={16} className="animate-spin" />
                    <span className="text-sm">{t('common.searching')}</span>
                  </div>
                ) : (
                  <>
                    {categorySuggestions.length > 0 && (
                      <div className="px-3 pt-2 pb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted dark:text-text-secondary">{t('common.categories')}</span>
                      </div>
                    )}
                    {categorySuggestions.map((sugg, idx) => (
                      <div key={`cat-${sugg.id}`} onClick={() => handleSuggestionClick(sugg)}
                        style={{ animationDelay: `${Math.min(idx * 35, 175)}ms` }}
                        className={`search-item-in flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${selectedIndex === idx ? "bg-canvas dark:bg-surface/20" : "hover:bg-canvas dark:hover:bg-surface/50"}`}>
                        <div className="p-2 rounded-lg bg-canvas dark:bg-surface/20">
                          <Icon name="Folder" size={16} className="text-text-primary dark:text-brand-on" />
                        </div>
                        <span className="text-sm font-medium text-text-primary dark:text-text-primary">{sugg.name}</span>
                      </div>
                    ))}
                    {productSuggestions.length > 0 && (
                      <div className="px-3 pt-2 pb-1 border-t border-border-subtle dark:border-border-strong mt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted dark:text-text-secondary">{t('common.products')}</span>
                      </div>
                    )}
                    {productSuggestions.map((sugg, idx) => (
                      <div key={`prod-${sugg.id}`} onClick={() => handleSuggestionClick(sugg)}
                        style={{ animationDelay: `${Math.min((categorySuggestions.length + idx) * 35, 280)}ms` }}
                        className={`search-item-in flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${selectedIndex === idx ? "bg-canvas dark:bg-surface/20" : "hover:bg-canvas dark:hover:bg-surface/50"}`}>
                        {sugg.image ? (
                          <div className="relative w-10 h-10 flex-shrink-0 rounded-lg overflow-hidden bg-surface-muted dark:bg-surface-muted">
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
                          <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-surface-muted dark:bg-surface-muted flex items-center justify-center">
                            <Icon name="Package" size={16} className="text-text-muted" />
                          </div>
                        )}
                        <div className="flex-grow min-w-0">
                          <div className="text-sm font-medium text-text-primary dark:text-text-primary truncate">{sugg.name}</div>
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

          {!isSocial && !isCatalog && <CartButton cartBump={cartBump} cartItemsCount={cartItemsCount} />}
          <MessagesButton label={t('nav.messages')} />
          {!isSocial && isCatalog && <CatalogCartLink />}
          <ThemeSwitcher />

          {!isCatalog && (user && userName ? (
            <div className="relative" ref={menuRef}>
              <button onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center gap-2 px-3.5 py-2 bg-brand dark:bg-brand text-brand-on dark:text-text-primary hover:bg-surface dark:hover:bg-surface-muted rounded-xl transition-all duration-200 font-medium text-sm shadow-sm border border-border-strong dark:border-border-subtle"
                aria-expanded={menuOpen} aria-controls="user-menu">
                <Icon name="User" size={16} />
                <span className="whitespace-nowrap max-w-[120px] truncate">{userName}</span>
              </button>
              <UserMenu menuOpen={menuOpen} setMenuOpen={setMenuOpen} menuItems={menuItems} />
            </div>
          ) : (
            <button onClick={() => router.push("/auth")}
              className="flex items-center gap-2 px-3.5 py-2 bg-brand dark:bg-brand text-brand-on dark:text-text-primary hover:bg-surface dark:hover:bg-surface-muted rounded-xl transition-all duration-200 font-medium text-sm shadow-sm border border-border-strong dark:border-border-subtle">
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
      className="relative flex items-center gap-2 px-3 py-2 rounded-xl border border-border-subtle dark:border-border-strong text-sm font-medium"
      aria-label="سبد سفارش"
    >
      <Icon name="ShoppingBag" size={16} />
      {count > 0 && (
        <span className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-on dark:bg-surface-muted dark:text-text-primary">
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
  const mobilePathname = usePathname();
  const isSocialMobile = isSocialPath(mobilePathname) || shop.id === 'artemify';

  return (
    <header
      className="fixed top-0 inset-x-0 z-50 h-14 bg-surface dark:bg-surface-muted border-b border-border-subtle dark:border-border-strong"
      role="banner"
    >
      <div className="flex items-center h-full px-3 gap-2">
        <div className="flex items-center flex-shrink-0">
          <Logo showText={false} size={28.8} />
        </div>

        <button
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
          className="flex flex-1 min-w-0 h-10 items-center gap-2 px-4 rounded-full bg-canvas dark:bg-surface-muted border border-border-subtle dark:border-border-strong text-text-secondary dark:text-text-primary transition-colors hover:border-border-subtle dark:hover:border-border-strong"
        >
          <Icon name="Search" size={18} />
          <span className="truncate text-sm">جستجو در سارا استودیو</span>
        </button>

        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Messages stays in the mobile tab bar only — duplicating it here
              crowded the compact header (user request). */}
          <ThemeSwitcher />
          {!isSocialMobile && !isCatalog && <CartButton cartBump={cartBump} cartItemsCount={cartItemsCount} />}
          {!isSocialMobile && isCatalog && <CatalogCartLink />}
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
