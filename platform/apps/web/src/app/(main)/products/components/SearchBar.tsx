"use client";

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { useClickOutside } from '@/shared/hooks/useClickOutside';
import api from '@/services/api';
import Icon from '@/shared/ui/AppIcon';
import Input from '@/shared/ui/Input';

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
    return new Intl.NumberFormat('en-US').format(price);
  }, []);

  const handleSearchSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query);
      setIsOpen(false);
      inputRef.current?.blur();
    }
  }, [query, onSearch]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
  }, []);

  const handleClearSearch = useCallback(() => {
    setQuery('');
    setSuggestions([]);
    setIsOpen(false);
    inputRef.current?.focus();
  }, []);

  return (
    <div className="relative w-full max-w-4xl mx-auto" ref={searchContainerRef}>
      <form onSubmit={handleSearchSubmit} className="relative">
        <div className="relative flex items-center bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-700 shadow-lg hover:shadow-xl hover:border-primary-300 dark:hover:border-primary-600 transition-all duration-300 focus-within:border-primary-500 dark:focus-within:border-primary-500 focus-within:ring-4 focus-within:ring-primary-100 dark:focus-within:ring-primary-900/30">
          <div className="pl-4 text-gray-400 dark:text-gray-500">
            <Icon name="Search" size={22} />
          </div>
          <Input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            placeholder="Search products, categories, brands..."
            className="flex-1 px-4 py-4 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 bg-transparent font-medium text-base border-none focus:outline-none"
            aria-label="Search products or categories"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="p-2 mr-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              aria-label="Clear search"
            >
              <Icon name="X" size={18} />
            </button>
          )}
          <button
            type="submit"
            className="m-1.5 px-6 py-2.5 bg-gradient-to-r from-primary-600 to-primary-500 text-white font-bold rounded-xl hover:from-primary-700 hover:to-primary-600 active:scale-95 transition-all duration-200 shadow-lg shadow-primary-500/30"
            aria-label="Search"
          >
            Search
          </button>
        </div>
      </form>

      {isOpen && (
        <div className="absolute top-full mt-2 w-full bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-2xl overflow-hidden z-50 animate-fade-in">
          {isLoading ? (
            <div className="p-6 text-center text-gray-600 dark:text-gray-300 flex items-center justify-center gap-3">
              <Icon name="LoaderCircle" className="animate-spin" size={20} />
              <span className="text-sm font-medium">Searching...</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div className="max-h-96 overflow-y-auto">
              {categoryResults.length > 0 && (
                <div className="p-3 border-b border-gray-100 dark:border-gray-700">
                  <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-3 py-2">Categories</h3>
                  <ul className="space-y-1">
                    {categoryResults.map(category => (
                      <li key={category.id}>
                        <Link
                          href={`/products?category=${category.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center gap-3 p-3 rounded-xl hover:bg-primary-50 dark:hover:bg-gray-700 active:scale-[0.98] transition-all duration-200 group"
                        >
                          <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg group-hover:bg-primary-200 dark:group-hover:bg-primary-800/50 transition-colors">
                            <Icon name="Folder" size={18} className="text-primary-600 dark:text-primary-400" />
                          </div>
                          <span className="text-sm font-semibold text-gray-700 dark:text-gray-200 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{category.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {productResults.length > 0 && (
                <div className="p-3">
                  <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider px-3 py-2">Products</h3>
                  <ul className="space-y-1">
                    {productResults.map(product => (
                      <li key={product.id}>
                        <Link
                          href={`/product/${product.slug}`}
                          onClick={() => setIsOpen(false)}
                          className="flex items-center p-3 gap-4 rounded-xl hover:bg-primary-50 dark:hover:bg-gray-700 active:scale-[0.98] transition-all duration-200 group"
                        >
                          <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 flex-shrink-0">
                            <Image
                              src={product.image || "/images/placeholder.png"}
                              alt={product.name}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-grow min-w-0">
                            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{product.name}</p>
                          </div>
                          <div className="flex-shrink-0">
                            <p className="text-base font-black text-primary-600 dark:text-primary-400">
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
            <div className="p-8 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full mb-3">
                <Icon name="SearchX" size={28} className="text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">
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