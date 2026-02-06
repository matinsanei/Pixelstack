"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link'; // ✅ جایگزینی کامپوننت Link
import Image from 'next/image'; // ✅ جایگزینی کامپوننت تصویر
import { useDebounce } from '@/hooks/useDebounce'; // مسیر هوک‌های سفارشی اصلاح شد
import { useClickOutside } from '@/hooks/useClickOutside';
import api from '@/services/api'; // مسیر سرویس اصلاح شد
import Icon from '@/components/AppIcon';
import Input from '@/components/ui/Input';

// --- تعریف تایپ‌ها ---

interface Suggestion {
  id: string | number;
  type: 'product' | 'category';
  name: string;
  slug: string;
  image?: string;
  price?: number;
}

interface SearchBarProps {
  onSearch: (query: string) => void;
  initialQuery?: string;
}

const SearchBar: React.FC<SearchBarProps> = ({ onSearch, initialQuery }) => {
  const [query, setQuery] = useState<string>(initialQuery || '');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  
  const debouncedQuery = useDebounce(query, 300); // زمان debounce کمی بیشتر شد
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
      const response = await api.get<{ data: Suggestion[] }>(`/api/search/suggestions?q=${debouncedQuery}`);
      setSuggestions(response.data.data || []);
      setIsOpen(true);
    } catch (error) {
      console.error('Failed to fetch search suggestions:', error);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedQuery]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const { productResults, categoryResults } = useMemo(() => {
    const products = suggestions.filter(s => s.type === 'product');
    const categories = suggestions.filter(s => s.type === 'category');
    return { productResults: products, categoryResults: categories };
  }, [suggestions]);

  const formatPrice = useCallback((price?: number) => {
    if (typeof price !== 'number') return '';
    return new Intl.NumberFormat('fa-IR').format(price);
  }, []);

  const handleSearchSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query);
      setIsOpen(false);
      inputRef.current?.blur();
      // Optionally navigate to a search results page
      // router.push(`/search?q=${query.trim()}`);
    }
  }, [query, onSearch]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  }, []);

  return (
    <div className="relative w-full max-w-3xl mx-auto" ref={searchContainerRef}>
      <form onSubmit={handleSearchSubmit} className="relative">
        <div className="relative flex items-center bg-white/80 dark:bg-gray-800/80 rounded-xl border border-gray-900/30 dark:border-gray-600/30 shadow-[0_3px_10px_rgba(0,0,0,0.05)] hover:shadow-[0_5px_12px_rgba(0,0,0,0.08)] transition-shadow duration-100">
          <button
            type="submit"
            className="p-2.5 text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 active:scale-95 transition-transform duration-100"
            aria-label="جستجو"
          >
            <Icon name="Search" size={20} />
          </button>
          <Input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            placeholder="جستجوی محصولات یا دسته‌بندی‌ها..."
            className="w-full px-4 py-2.5 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 bg-transparent font-medium text-sm border-none"
            aria-label="جستجوی محصولات یا دسته‌بندی‌ها"
            autoComplete="off"
          />
        </div>
      </form>

      {isOpen && (
        <div className="absolute top-full mt-1 w-full bg-white dark:bg-gray-800 rounded-xl border border-gray-900/20 dark:border-gray-600/30 shadow-[0_4px_12px_rgba(0,0,0,0.07)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.3)] overflow-hidden z-40 transition-all duration-100">
          {isLoading ? (
            <div className="p-4 text-center text-gray-600 dark:text-gray-300 flex items-center justify-center gap-2">
              <Icon name="LoaderCircle" className="animate-spin" size={18} />
              <span className="text-sm font-medium">در حال جستجو...</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div className="max-h-80 overflow-y-auto">
              {categoryResults.length > 0 && (
                <div className="p-2 border-b border-gray-100 dark:border-gray-700">
                  <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 py-1.5">دسته‌بندی‌ها</h3>
                  <ul>
                    {categoryResults.map(category => (
                      <li key={category.id}>
                        <Link
                          href={`/products?category=${category.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-primary-50 dark:hover:bg-gray-700 active:scale-[0.98] transition-all duration-100"
                        >
                          <Icon name="Folder" size={16} className="text-gray-400 dark:text-gray-500" />
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{category.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {productResults.length > 0 && (
                <div className="p-2">
                  <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 py-1.5">محصولات</h3>
                  <ul>
                    {productResults.map(product => (
                      <li key={product.id}>
                        <Link
                          href={`/product/${product.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center p-3 gap-3 rounded-lg hover:bg-primary-50 dark:hover:bg-gray-700 active:scale-[0.98] transition-all duration-100"
                        >
                          <Image
                            src={product.image || "/images/placeholder.png"}
                            alt={product.name}
                            width={40}
                            height={40}
                            className="w-10 h-10 rounded-md object-contain flex-shrink-0 bg-white dark:bg-gray-700 border border-gray-100 dark:border-gray-600"
                          />
                          <div className="flex-grow">
                            <p className="text-sm font-medium text-gray-800 dark:text-gray-200 line-clamp-2">{product.name}</p>
                          </div>
                          <div className="flex-shrink-0">
                            <p className="text-sm font-semibold text-primary-600 dark:text-primary-400">
                              {formatPrice(product.price)} <span className="text-xs">تومان</span>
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
            <div className="p-4 text-center text-gray-600 dark:text-gray-400 text-sm">
              نتیجه‌ای برای &quot;{debouncedQuery}&quot; یافت نشد.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default React.memo(SearchBar);