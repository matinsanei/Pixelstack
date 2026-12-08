import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Loader2, Folder } from 'lucide-react';
import Logo from './navbarcomponents/Logo';
import NavBar from './navbarcomponents/NavBar';
import LanguageSwitcher from './navbarcomponents/LanguageSwitcher';
import ThemeSwitcher from './navbarcomponents/ThemeSwitcher';
import CartButton from './navbarcomponents/CartButton';
import UserMenu from './navbarcomponents/UserMenu';
import { MOCK_PRODUCTS, MOCK_CATEGORIES } from '@/mocks/shop-data';

interface MainHeaderProps {
  locale?: string;
}

export default function Mainheader({ locale = 'en' }: MainHeaderProps) {
  const isEn = locale === 'en';
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchValue.trim().length > 1) {
      setLoading(true);
      const timer = setTimeout(() => {
        const q = searchValue.trim().toLowerCase();
        const matchedCats = MOCK_CATEGORIES.filter(
          (c) => c.title.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
        ).map((c) => ({ type: 'category', ...c }));

        const matchedProds = MOCK_PRODUCTS.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.titleEn.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
        ).map((p) => ({ type: 'product', ...p }));

        setSuggestions([...matchedCats, ...matchedProds].slice(0, 8));
        setLoading(false);
      }, 150);
      return () => clearTimeout(timer);
    } else {
      setSuggestions([]);
    }
  }, [searchValue]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchValue.trim()) {
      window.location.href = `/${locale}/products?search=${encodeURIComponent(searchValue.trim())}`;
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-[#09090b]/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-4">
          
          {/* ─── 1. Brand Logo ─── */}
          <div className="flex items-center gap-6 flex-shrink-0">
            <Logo locale={locale} size={30} />
            
            {/* Desktop Navigation */}
            <div className="hidden lg:block">
              <NavBar locale={locale} />
            </div>
          </div>

          {/* ─── 2. Search Bar with Live Suggestions ─── */}
          <div className="hidden md:flex flex-1 max-w-md mx-4 relative" ref={searchContainerRef}>
            <form onSubmit={handleSearchSubmit} className="relative w-full">
              <input
                type="text"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onFocus={() => setSearchOpen(true)}
                placeholder={isEn ? 'Search products, brands...' : 'جستجوی محصول، برند...'}
                className="w-full h-10 ps-10 pe-9 text-xs sm:text-sm bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 text-zinc-900 dark:text-white placeholder:text-zinc-400 rounded-xl transition-all outline-none focus:border-zinc-900 dark:focus:border-zinc-100 focus:bg-white dark:focus:bg-zinc-800 shadow-inner"
              />
              <div className="absolute start-3 top-1/2 -translate-y-1/2 flex items-center text-zinc-400">
                <Search className="w-4 h-4" />
              </div>
              {searchValue && (
                <button
                  type="button"
                  onClick={() => setSearchValue('')}
                  className="absolute end-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Suggestions Dropdown */}
            {searchOpen && (loading || suggestions.length > 0) && (
              <div className="absolute top-full inset-x-0 mt-2 py-2 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl z-50 max-h-96 overflow-y-auto animate-fade-in text-xs">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 py-4 text-zinc-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isEn ? 'Searching...' : 'در حال جستجو...'}</span>
                  </div>
                ) : (
                  <>
                    {suggestions.map((item, idx) => (
                      <a
                        key={idx}
                        href={item.type === 'category' ? `/${locale}/products?category=${item.slug}` : `/${locale}/product/${item.slug}`}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        {item.type === 'category' ? (
                          <div className="p-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            <Folder className="w-4 h-4" />
                          </div>
                        ) : (
                          <img src={item.image} alt={item.title} className="w-8 h-8 rounded-lg object-contain bg-zinc-50 dark:bg-zinc-800 p-0.5 border border-zinc-200 dark:border-zinc-700" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-zinc-900 dark:text-white truncate">
                            {isEn ? (item.titleEn || item.title || item.slug) : (item.title || item.name)}
                          </div>
                          <span className="text-[10px] text-zinc-400">
                            {item.type === 'category' ? (isEn ? 'Category' : 'دسته‌بندی') : (item.brand || 'Product')}
                          </span>
                        </div>
                      </a>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          {/* ─── 3. Right-side Actions (Language Switcher, Theme Switcher, Cart, User Menu) ─── */}
          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            {/* Language Switcher (EN / FA) */}
            <LanguageSwitcher currentLocale={locale} />

            {/* Dark / Light Mode Switcher */}
            <ThemeSwitcher />

            {/* Cart Button with Bump & Counter */}
            <CartButton locale={locale} />

            {/* User Account Menu / Login */}
            <UserMenu locale={locale} />
          </div>

        </div>
      </div>
    </header>
  );
}
