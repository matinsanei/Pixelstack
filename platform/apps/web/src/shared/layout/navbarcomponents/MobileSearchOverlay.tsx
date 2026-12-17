"use client";

import React, { memo, useCallback, useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import api from "@/services/api";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import { categoryHref } from "@/shared/utils/category-url";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useTranslations, useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { isSocialPath } from "@/lib/social-paths";
import { useShop } from "@/core/providers/ShopContext";

function toCategoryGlobalId(raw: string | number): string {
  const s = String(raw);
  if (/^\d+$/.test(s)) {
    if (typeof window !== "undefined" && typeof window.btoa === "function") return window.btoa(`Category:${s}`);
    try { return Buffer.from(`Category:${s}`).toString("base64"); } catch { return s; }
  }
  return s;
}

interface Suggestion {
  id: string | number;
  type: "product" | "category";
  name: string;
  slug: string;
  globalId?: string;
  image?: string;
  price?: number | null;
  currency?: string | null;
}

interface MobileSearchOverlayProps {
  searchOpen: boolean;
  setSearchOpen: (value: boolean) => void;
}

const SuggestionItem = memo<{
  suggestion: Suggestion;
  isSelected: boolean;
  onClick: () => void;
  onMouseEnter: () => void;
  typeLabel: string;
  locale: string;
}>(({ suggestion, isSelected, onClick, onMouseEnter, typeLabel, locale }) => {
  // Categories never show a price — only products do (central Toman formatter).
  const formattedPrice =
    suggestion.type === "product" && typeof suggestion.price === "number"
      ? formatMoney(suggestion.price, suggestion.currency, locale)
      : "";
  return (
  <li
    className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200 ${
      isSelected
        ? "bg-zinc-50 dark:bg-white/20"
        : "hover:bg-gray-50 dark:hover:bg-gray-800/50 active:bg-gray-100 dark:active:bg-gray-700"
    }`}
    onClick={onClick}
    onMouseEnter={onMouseEnter}
  >
    {suggestion.image ? (
      <div className="relative w-12 h-12 flex-shrink-0 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600">
        <Image
          src={suggestion.image}
          alt=""
          fill
          className="object-cover"
          sizes="48px"
          unoptimized
        />
      </div>
    ) : (
      <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-zinc-50 dark:bg-white/20 flex items-center justify-center">
        <Icon
          name={suggestion.type === "category" ? "Folder" : "Package"}
          size={20}
          className="text-zinc-700 dark:text-white"
        />
      </div>
    )}

    <div className="flex-1 min-w-0">
      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100 truncate">
        {suggestion.name}
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
        {typeLabel}
      </p>
    </div>

    {formattedPrice && (
      <span className="font-body text-sm font-bold text-primary-600 dark:text-primary-400 flex-shrink-0">
        {formattedPrice}
      </span>
    )}

    <Icon
      name="ArrowLeft"
      size={16}
      className="text-gray-300 dark:text-gray-600 flex-shrink-0"
    />
  </li>
  );
});
SuggestionItem.displayName = "SuggestionItem";

const MobileSearchOverlay: React.FC<MobileSearchOverlayProps> = memo(
  ({ searchOpen, setSearchOpen }) => {
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement>(null);
    const t = useTranslations("nav");
    const locale = useLocale();
    const isRtl = locale === "fa";
    // Social surface: product suggestions and the shop search page do not
    // apply — submit goes to Explore (people/posts search). The Artemify
    // apex is social on every path (including /dashboard).
    const shopId = useShop().id;
    const isSocial = isSocialPath(usePathname()) || shopId === 'artemify';

    const [searchValue, setSearchValue] = useState("");
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const [isLoading, setIsLoading] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [visible, setVisible] = useState(false);

    const debouncedSearch = useDebounce(searchValue, 300);

    useEffect(() => {
      if (searchOpen) {
        setMounted(true);
        const t = setTimeout(() => setVisible(true), 30);
        return () => clearTimeout(t);
      } else {
        setVisible(false);
        const timer = setTimeout(() => setMounted(false), 320);
        return () => clearTimeout(timer);
      }
    }, [searchOpen]);

    useEffect(() => {
      if (isSocial) {
        setSuggestions([]);
        setSelectedIndex(-1);
        return;
      }
      if (debouncedSearch.length > 1) {
        let cancelled = false;
        setIsLoading(true);
        api
          .get<{ data: Suggestion[] }>(`/api/search/suggestions?q=${encodeURIComponent(debouncedSearch)}`)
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
            if (!cancelled) setIsLoading(false);
          });
        return () => { cancelled = true; };
      } else {
        setSuggestions([]);
        setSelectedIndex(-1);
      }
    }, [debouncedSearch, isSocial]);

    useEffect(() => {
      if (searchOpen && inputRef.current) {
        setTimeout(() => inputRef.current?.focus(), 350);
      }
    }, [searchOpen]);

    useEffect(() => {
      if (searchOpen) {
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = ""; };
      }
    }, [searchOpen]);

    const closeOverlay = useCallback(() => {
      setVisible(false);
      setTimeout(() => {
        setSearchOpen(false);
        setSearchValue("");
        setSuggestions([]);
        setSelectedIndex(-1);
      }, 300);
    }, [setSearchOpen]);

    const handleSuggestionClick = useCallback(
      (sugg: Suggestion) => {
        closeOverlay();
        if (sugg.type === "product") {
          router.push(productHref(sugg as any) || `/product/${sugg.slug}`);
        } else {
          const rawId = (sugg as any).globalId ?? sugg.id;
          const catId = rawId != null ? toCategoryGlobalId(rawId) : null;
          const href = catId ? categoryHref({ id: catId, name: sugg.name } as any) : null;
          router.push(href || `/products?categories=${sugg.slug}`);
        }
      },
      [router, closeOverlay]
    );

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Escape") {
          closeOverlay();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIndex((i) =>
            suggestions.length > 0 ? (i + 1) % suggestions.length : -1
          );
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIndex((i) =>
            suggestions.length > 0
              ? (i - 1 + suggestions.length) % suggestions.length
              : -1
          );
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (selectedIndex > -1 && suggestions[selectedIndex]) {
            handleSuggestionClick(suggestions[selectedIndex]);
          } else if (searchValue.trim()) {
            closeOverlay();
            router.push(
              isSocial
                ? `/explore?q=${encodeURIComponent(searchValue.trim())}`
                : `/search?q=${encodeURIComponent(searchValue)}`
            );
          }
        }
      },
      [closeOverlay, selectedIndex, suggestions, searchValue, router, handleSuggestionClick, isSocial]
    );

    const handleSearchSubmit = useCallback(
      (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (selectedIndex > -1 && suggestions[selectedIndex]) {
          handleSuggestionClick(suggestions[selectedIndex]);
        } else if (searchValue.trim()) {
          closeOverlay();
          router.push(
            isSocial
              ? `/explore?q=${encodeURIComponent(searchValue.trim())}`
              : `/search?q=${encodeURIComponent(searchValue)}`
          );
        }
      },
      [selectedIndex, suggestions, searchValue, router, closeOverlay, handleSuggestionClick, isSocial]
    );

    const categoryResults = useMemo(() => suggestions.filter(s => s.type === "category"), [suggestions]);
    const productResults = useMemo(() => suggestions.filter(s => s.type === "product"), [suggestions]);

    const emptyState = useMemo(() => {
      if (!searchValue) {
        return (
          <div className="text-center py-16 px-4">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-100 dark:bg-white/[0.06] border border-gray-200/60 dark:border-white/10 flex items-center justify-center overflow-hidden p-2">
              <img src="/1296902.png" alt="" width={40} height={40} className="object-contain opacity-70 dark:opacity-80 w-10 h-10" />
            </div>
            <p className="text-sm font-medium text-gray-500 dark:text-white/50">
              {t("searchIdeas")}
            </p>
          </div>
        );
      }

      if (!isLoading && suggestions.length === 0) {
        return (
          <div className="text-center py-16 px-4">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-100 dark:bg-white/[0.06] border border-gray-200/60 dark:border-white/10 flex items-center justify-center">
              <Icon name="SearchX" size={28} className="text-gray-300 dark:text-white/30" />
            </div>
            <p className="text-sm font-semibold text-gray-700 dark:text-white/70 mb-1">
              {t("common.noResults")}
            </p>
            <p className="text-xs text-gray-400 dark:text-white/40">
              {t("common.tryDifferentKeywords")}
            </p>
          </div>
        );
      }

      return null;
    }, [searchValue, isLoading, suggestions.length, t]);

    if (!mounted) return null;

    return (
      <div
        dir={isRtl ? "rtl" : "ltr"}
        className="fixed inset-0 z-[9999] flex flex-col bg-white dark:bg-[#000000] transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          touchAction: "none",
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0)" : "translateY(100%)",
        }}
      >
        {/* ── Enterprise header: glass + premium search field ── */}
        <div className="flex-shrink-0 bg-white/90 dark:bg-[#000000]/90 backdrop-blur-xl border-b border-gray-100 dark:border-white/10 supports-[backdrop-filter]:bg-white/80">
          <div className="px-3 pt-[calc(10px+env(safe-area-inset-top))] pb-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2.5">
              <button
                type="button"
                className="flex-shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center bg-canvas dark:bg-surface/40 text-text-primary dark:text-text-primary border border-border-subtle dark:border-border-strong hover:bg-gray-200 dark:hover:bg-white/10 transition-colors active:scale-95"
                onClick={closeOverlay}
                aria-label={t("common.close")}
              >
                <Icon name={isRtl ? "ArrowLeft" : "ArrowRight"} size={20} />
              </button>

              <div className="flex-1 relative">
                <img
                  src="/1296902.png"
                  alt=""
                  width={18}
                  height={18}
                  className="absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none object-contain w-[18px] h-[18px] opacity-100 [filter:brightness(0)_invert(1)]"
                />

                <input
                  ref={inputRef}
                  type="text"
                  placeholder={isSocial ? "Search people and posts" : t("searchPlaceholder")}
                  dir="auto"
                  className="w-full h-11 bg-surface-muted dark:bg-surface-muted text-text-primary dark:text-text-primary placeholder:text-text-muted dark:placeholder:text-text-muted rounded-2xl border border-border-subtle dark:border-border-strong outline-none ps-11 pe-10 text-sm font-medium transition-all focus:bg-surface dark:focus:bg-surface focus:border-border-strong dark:focus:border-border-strong focus:ring-4 focus:ring-brand/15"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                />

                {searchValue && (
                  <button
                    type="button"
                    className="absolute end-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/15 transition-colors active:scale-95"
                    onClick={() => setSearchValue("")}
                    aria-label={t("common.clearSearch")}
                  >
                    <Icon name="X" size={14} className="text-gray-600 dark:text-white/70" />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-gray-400 dark:text-gray-500">
              <Icon name="LoaderCircle" size={18} className="animate-spin" />
              <span className="text-sm font-medium">{t("common.searching")}</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div className="px-3 py-2">
              {categoryResults.length > 0 && (
                <div className="mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 px-3 block mb-1">{t("common.categories")}</span>
                  <ul className="space-y-0.5">
                    {categoryResults.map((sugg, idx) => (
                      <SuggestionItem
                        key={`cat-${sugg.id}`}
                        suggestion={sugg}
                        isSelected={selectedIndex === idx}
                        onClick={() => handleSuggestionClick(sugg)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        typeLabel={t("common.categories")}
                        locale={locale}
                      />
                    ))}
                  </ul>
                </div>
              )}
              {productResults.length > 0 && (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 px-3 block mb-1">{t("common.products")}</span>
                  <ul className="space-y-0.5">
                    {productResults.map((sugg, idx) => (
                      <SuggestionItem
                        key={`prod-${sugg.id}`}
                        suggestion={sugg}
                        isSelected={selectedIndex === categoryResults.length + idx}
                        onClick={() => handleSuggestionClick(sugg)}
                        onMouseEnter={() => setSelectedIndex(categoryResults.length + idx)}
                        typeLabel={t("common.products")}
                        locale={locale}
                      />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            emptyState
          )}
        </div>
      </div>
    );
  }
);

MobileSearchOverlay.displayName = "MobileSearchOverlay";

export default MobileSearchOverlay;
