"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { formatMoney } from "@/lib/format-money";
import api from "@/services/api";
import Icon from "@/shared/ui/AppIcon";
import { productHref } from "@/shared/utils/product-url";
import { useLocale, useTranslations } from "next-intl";

interface Suggestion {
  id: string | number;
  type: "product" | "category";
  name: string;
  slug: string;
  globalId?: string;
  image?: string;
  price?: number;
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

  const { productResults, categoryResults } = useMemo(() => {
    const products = suggestions.filter((s) => s.type === "product");
    const categories = suggestions.filter((s) => s.type === "category");
    return { productResults: products, categoryResults: categories };
  }, [suggestions]);

  const formatPrice = useCallback((price?: number) => {
    if (typeof price !== "number") return "";
    return formatMoney(price, undefined, locale);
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
        <div className="absolute top-full inset-x-0 mt-2 w-full bg-white dark:bg-[#1c1c22] rounded-xl border border-gray-200 dark:border-white/5 shadow-xl overflow-hidden z-50 max-h-[60vh] sm:max-h-96 overflow-y-auto">
          {isLoading ? (
            <div className="p-5 text-center text-gray-500 dark:text-gray-400 flex items-center justify-center gap-2">
              <Icon name="LoaderCircle" className="animate-spin" size={16} />
              <span className="text-sm">{t('searching')}</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div className="divide-y divide-gray-100 dark:divide-white/5">
              {categoryResults.length > 0 && (
                <div className="p-2">
                  <h3 className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-2 py-1">
                    {t('categories')}
                  </h3>
                  <ul className="space-y-0.5">
                    {categoryResults.map((category) => (
                      <li key={category.id}>
                        <Link
                          href={`/products?category=${category.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group"
                        >
                          <div className="p-1.5 bg-gray-100 dark:bg-white/5 rounded-lg">
                            <Icon name="Folder" size={14} className="text-gray-400 dark:text-gray-500" />
                          </div>
                          <span className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors truncate">
                            {category.name}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {productResults.length > 0 && (
                <div className="p-2">
                  <h3 className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-2 py-1">
                    {t('products')}
                  </h3>
                  <ul className="space-y-0.5">
                    {productResults.map((product) => (
                      <li key={product.id}>
                        <Link
                          href={productHref(product, locale) || `/${locale}/product/${product.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center p-2 gap-3 rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group"
                        >
                          <ProgressiveImage src={product.image || PLACEHOLDER_SRC} alt={product.name} />
                          <div className="flex-grow min-w-0">
                            <p className="text-sm text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-white transition-colors truncate">
                              {product.name}
                            </p>
                          </div>
                          <div className="flex-shrink-0">
                            <p className="text-sm font-semibold text-gray-900 dark:text-white">
                              {formatPrice(product.price)}
                            </p>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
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
