"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { formatMoney } from "@/lib/format-money";
import api from "@/services/api";
import Icon from "@/shared/ui/AppIcon";
import { productHref } from "@/shared/utils/product-url";
import { categoryHref } from "@/shared/utils/category-url";
import { useLocale, useTranslations } from "next-intl";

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

interface SearchBarProps {
  onSearch: (query: string) => void;
  initialQuery?: string;
}

const PLACEHOLDER_SRC = "/images/placeholder-v4.webp";
const ERROR_SRC = "/media/error.svg";

const ProgressiveImage: React.FC<{ src: string; alt: string }> = React.memo(
  ({ src, alt }) => {
    const [loaded, setLoaded] = useState(false);
    const [currentSrc, setCurrentSrc] = useState(src || PLACEHOLDER_SRC);
    const [hasError, setHasError] = useState(false);

    useEffect(() => {
      setLoaded(false);
      setHasError(false);
      if (!src) {
        setCurrentSrc(PLACEHOLDER_SRC);
        return;
      }
      const img = new window.Image();
      img.src = src;
      img.onload = () => {
        setCurrentSrc(src);
        setLoaded(true);
      };
      img.onerror = () => {
        setCurrentSrc(ERROR_SRC);
        setHasError(true);
      };
      return () => {
        img.onload = null;
        img.onerror = null;
      };
    }, [src]);

    return (
      <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0">
        <Image
          src={currentSrc}
          alt={alt}
          fill
          unoptimized={currentSrc.startsWith("/")}
          className={`object-cover transition-opacity duration-500 ${
            loaded ? "opacity-100" : "opacity-60 blur-sm"
          }`}
          sizes="(max-width: 640px) 40px, 48px"
          priority={false}
        />
      </div>
    );
  }
);
ProgressiveImage.displayName = "ProgressiveImage";

const SearchBar: React.FC<SearchBarProps> = ({ onSearch, initialQuery }) => {
  const locale = useLocale();
  const t = useTranslations('common');
  const [query, setQuery] = useState<string>(initialQuery || "");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const debouncedQuery = useDebounce(query, 300);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useClickOutside(searchContainerRef, () => setIsOpen(false));

  const fetchSuggestions = useCallback(async () => {
    if (debouncedQuery.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }
    setIsLoading(true);
    try {
      const response = await api.get<{ data: Suggestion[] }>(
        `/api/search/suggestions?q=${debouncedQuery}`
      );
      setSuggestions(response.data.data || []);
      setIsOpen(true);
    } catch (error) {
      console.error("Failed to fetch search suggestions:", error);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const formatPrice = useCallback((price?: number | null, currency?: string | null) => {
    if (typeof price !== "number") return "";
    return formatMoney(price, currency, locale);
  }, [locale]);

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (query.trim()) {
        onSearch(query);
        setIsOpen(false);
        inputRef.current?.blur();
      }
    },
    [query, onSearch]
  );

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  }, []);

  const handleClearSearch = useCallback(() => {
    setQuery("");
    setSuggestions([]);
    setIsOpen(false);
    inputRef.current?.focus();
  }, []);

  return (
    <div className="relative w-full max-w-4xl mx-auto" ref={searchContainerRef}>
      <form onSubmit={handleSearchSubmit} className="relative">
        <div className="relative flex items-center bg-white/80 dark:bg-[#1c1c22]/80 backdrop-blur-sm rounded-xl border border-gray-200/80 dark:border-white/5 transition-colors duration-200 focus-within:border-gray-300 dark:focus-within:border-white/10">
          <div className="ps-3 text-gray-400 dark:text-gray-500">
            <Icon name="Search" size={16} />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            placeholder={t('searchPlaceholder')}
            className="flex-1 px-3 py-2.5 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 bg-transparent border-none outline-none min-w-0"
            aria-label={t('searchPlaceholder')}
            autoComplete="off"
          />

          {query && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors flex-shrink-0"
              aria-label={t('clearSearch')}
            >
              <Icon name="X" size={14} />
            </button>
          )}

          <button
            type="submit"
            className="m-1 px-3 py-2 bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-200 dark:hover:bg-white/10 transition-colors text-sm flex items-center gap-1.5 flex-shrink-0"
            aria-label={t('search')}
          >
            <Icon name="Search" size={14} />
            <span className="hidden sm:inline">{t('search')}</span>
          </button>
        </div>
      </form>

      {isOpen && (
        <div className="absolute top-full inset-x-0 mt-2 w-full bg-white dark:bg-[#1c1c22] rounded-xl border border-gray-200 dark:border-white/5 shadow-2xl overflow-hidden z-[60] max-h-[60vh] sm:max-h-96 overflow-y-auto animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 ease-out origin-top will-change-transform">
          {isLoading ? (
            <div className="p-5 text-center text-gray-500 dark:text-gray-400 flex items-center justify-center gap-2">
              <Icon name="LoaderCircle" className="animate-spin" size={16} />
              <span className="text-sm">{t('searching')}</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div className="p-2">
              <ul className="space-y-0.5">
                {suggestions.map((item) =>
                  item.type === "category" ? (
                    <li key={`category-${item.id}`}>
                      <Link
                        href={
                          categoryHref(
                            { id: toCategoryGlobalId(item.globalId || item.id), name: item.name } as any,
                            locale,
                          ) || `/products?categories=${item.slug}`
                        }
                        onClick={() => setIsOpen(false)}
                        className="flex items-center p-2 gap-3 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group"
                      >
                        <div className="p-1.5 bg-purple-100 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-500/20 rounded-lg">
                          <Icon name="Folder" size={14} className="text-purple-600 dark:text-purple-400" />
                        </div>
                        <div className="flex-grow min-w-0">
                          <p className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors truncate">
                            {item.name}
                          </p>
                        </div>
                        <div className="flex-shrink-0">
                          <span className="inline-flex items-center text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 px-2.5 py-1 rounded-full whitespace-nowrap">
                            دسته‌بندی
                          </span>
                        </div>
                      </Link>
                    </li>
                  ) : (
                    <li key={`product-${item.id}`}>
                      <Link
                        href={productHref(item as any, locale) || `/${locale}/product/${item.slug}`}
                        onClick={() => setIsOpen(false)}
                        className="flex items-center p-2 gap-3 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group"
                      >
                        <ProgressiveImage src={item.image || PLACEHOLDER_SRC} alt={item.name} />
                        <div className="flex-grow min-w-0">
                          <p className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors truncate">
                            {item.name}
                          </p>
                        </div>
                        <div className="flex-shrink-0">
                          <p className="font-body text-sm font-semibold text-gray-900 dark:text-white">
                            {formatPrice(item.price, item.currency)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  )
                )}
              </ul>
            </div>
          ) : (
            <div className="p-6 text-center">
              <div className="inline-flex items-center justify-center w-10 h-10 bg-gray-100 dark:bg-white/5 rounded-full mb-2">
                <Icon name="SearchX" size={18} className="text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                {t('noResults')}: &quot;{debouncedQuery}&quot;
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(SearchBar);
