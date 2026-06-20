// SearchBar.tsx – نسخه نهایی با فیکس نمایش کلید سرچ و لیست کامل
"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import api from "@/services/api";
import Icon from "@/shared/ui/AppIcon";

interface Suggestion {
  id: string | number;
  type: "product" | "category";
  name: string;
  slug: string;
  image?: string;
  price?: number;
}

interface SearchBarProps {
  onSearch: (query: string) => void;
  initialQuery?: string;
}

// ─── Progressive Image ────────────────────────────────────────────────────
const ProgressiveImage: React.FC<{ src: string; alt: string }> = React.memo(
  ({ src, alt }) => {
    const [loaded, setLoaded] = useState(false);
    const [currentSrc, setCurrentSrc] = useState("/images/placeholder-thumb.png");

    useEffect(() => {
      setLoaded(false);
      setCurrentSrc("/images/placeholder-thumb.png");
      const img = new window.Image();
      img.src = src;
      img.onload = () => {
        setCurrentSrc(src);
        setLoaded(true);
      };
      return () => {
        img.onload = null;
      };
    }, [src]);

    return (
      <div className="relative w-10 h-10 sm:w-14 sm:h-14 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 flex-shrink-0">
        <Image
          src={currentSrc}
          alt={alt}
          fill
          className={`object-cover transition-opacity duration-500 ${
            loaded ? "opacity-100" : "opacity-60 blur-sm"
          }`}
          sizes="(max-width: 640px) 40px, 56px"
          priority={false}
        />
      </div>
    );
  }
);
ProgressiveImage.displayName = "ProgressiveImage";

// ─── SearchBar ──────────────────────────────────────────────────────────
const SearchBar: React.FC<SearchBarProps> = ({ onSearch, initialQuery }) => {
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
    return new Intl.NumberFormat("en-US").format(price);
  }, []);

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
        {/* Container اصلی – با padding کمتر و چیدمان فشرده در موبایل */}
        <div
          className="relative flex items-center bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-700 shadow-lg hover:shadow-xl hover:border-primary-300 dark:hover:border-primary-600 transition-all duration-300 focus-within:border-primary-500 dark:focus-within:border-primary-500 focus-within:ring-4 focus-within:ring-primary-100 dark:focus-within:ring-primary-900/30"
        >
          {/* آیکون جستجو – کوچک‌تر در موبایل */}
          <div className="pl-2 sm:pl-4 text-gray-400 dark:text-gray-500">
            <Icon name="Search" size={16} className="sm:scale-100 scale-90" />
          </div>

          {/* اینپوت – با padding متعادل */}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            placeholder="Search products..."
            className="flex-1 px-2 sm:px-4 py-2.5 sm:py-4 text-sm sm:text-base text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 bg-transparent font-medium border-none outline-none focus:outline-none focus:ring-0 focus:border-0 min-w-0"
            aria-label="Search products or categories"
            autoComplete="off"
          />

          {/* دکمه پاک کردن – کوچک‌تر در موبایل */}
          {query && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="p-1 sm:p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex-shrink-0"
              aria-label="Clear search"
            >
              <Icon name="X" size={14} className="sm:scale-100 scale-90" />
            </button>
          )}

          {/* دکمه Search – فشرده در موبایل، با متن در دسکتاپ */}
          <button
            type="submit"
            className="m-1 sm:m-1.5 px-2.5 sm:px-6 py-1.5 sm:py-2.5 bg-gradient-to-r from-primary-600 to-primary-500 text-white font-bold rounded-xl hover:from-primary-700 hover:to-primary-600 active:scale-95 transition-all duration-200 shadow-lg shadow-primary-500/30 text-xs sm:text-base flex items-center justify-center gap-1 flex-shrink-0"
            aria-label="Search"
          >
            <span className="hidden sm:inline">Search</span>
            <Icon name="Search" size={16} className="sm:hidden" />
          </button>
        </div>
      </form>

      {/* ─── Dropdown – بدون max-height زیاد و با overflow-auto ─────────── */}
      {isOpen && (
        <div
          className="absolute top-full left-0 right-0 mt-2 w-full bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden z-50 max-h-[60vh] sm:max-h-96 overflow-y-auto"
        >
          {isLoading ? (
            <div className="p-6 text-center text-gray-600 dark:text-gray-300 flex items-center justify-center gap-3">
              <Icon name="LoaderCircle" className="animate-spin" size={20} />
              <span className="text-sm font-medium">Searching...</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {categoryResults.length > 0 && (
                <div className="p-2 sm:p-3">
                  <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-2 py-1">
                    Categories
                  </h3>
                  <ul className="space-y-0.5">
                    {categoryResults.map((category) => (
                      <li key={category.id}>
                        <Link
                          href={`/products?category=${category.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 rounded-xl hover:bg-primary-50 dark:hover:bg-gray-700 active:scale-[0.98] transition-all duration-200 group"
                        >
                          <div className="p-1.5 sm:p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg group-hover:bg-primary-200 dark:group-hover:bg-primary-800/50 transition-colors">
                            <Icon name="Folder" size={16} className="text-primary-600 dark:text-primary-400" />
                          </div>
                          <span className="text-xs sm:text-sm font-semibold text-gray-700 dark:text-gray-200 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-1">
                            {category.name}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {productResults.length > 0 && (
                <div className="p-2 sm:p-3">
                  <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-2 py-1">
                    Products
                  </h3>
                  <ul className="space-y-0.5">
                    {productResults.map((product) => (
                      <li key={product.id}>
                        <Link
                          href={`/product/${product.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center p-2 sm:p-3 gap-3 sm:gap-4 rounded-xl hover:bg-primary-50 dark:hover:bg-gray-700 active:scale-[0.98] transition-all duration-200 group"
                        >
                          <ProgressiveImage src={product.image || "/images/placeholder.png"} alt={product.name} />
                          <div className="flex-grow min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-200 line-clamp-1 sm:line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                              {product.name}
                            </p>
                          </div>
                          <div className="flex-shrink-0">
                            <p className="text-sm sm:text-base font-black text-primary-600 dark:text-primary-400">
                              ${formatPrice(product.price)}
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
            <div className="p-6 sm:p-8 text-center">
              <div className="inline-flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-gray-100 dark:bg-gray-700 rounded-full mb-3">
                <Icon name="SearchX" size={24} className="text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm font-medium">
                No results found for &quot;{debouncedQuery}&quot;
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(SearchBar);