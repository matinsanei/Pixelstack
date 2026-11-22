import React, { useState } from 'react';
import { ShoppingBag, Grid, HelpCircle, BookOpen, ChevronDown } from 'lucide-react';
import { MOCK_CATEGORIES } from '@/mocks/shop-data';

interface NavBarProps {
  locale: string;
}

export default function NavBar({ locale }: NavBarProps) {
  const isEn = locale === 'en';
  const [megaOpen, setMegaOpen] = useState(false);

  const navLinks = [
    {
      title: isEn ? 'Products' : 'محصولات',
      path: `/${locale}/products`,
      icon: ShoppingBag,
    },
    {
      title: isEn ? 'FAQ' : 'سوالات متداول',
      path: `/${locale}/faq`,
      icon: HelpCircle,
    },
    {
      title: isEn ? 'Blog' : 'وبلاگ',
      path: `/${locale}/blog`,
      icon: BookOpen,
    },
  ];

  return (
    <nav className="flex items-center gap-1.5 text-xs font-semibold">
      {/* Products Link */}
      <a
        href={`/${locale}/products`}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 transition-all duration-200 shadow-sm"
      >
        <ShoppingBag className="w-3.5 h-3.5 text-zinc-500" />
        <span>{isEn ? 'Products' : 'محصولات'}</span>
      </a>

      {/* Categories Mega Dropdown */}
      <div
        className="relative py-2"
        onMouseEnter={() => setMegaOpen(true)}
        onMouseLeave={() => setMegaOpen(false)}
      >
        <a
          href={`/${locale}/categories`}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 transition-all duration-200 shadow-sm"
        >
          <Grid className="w-3.5 h-3.5 text-zinc-500" />
          <span>{isEn ? 'Categories' : 'دسته‌بندی‌ها'}</span>
          <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${megaOpen ? 'rotate-180' : ''}`} />
        </a>

        {megaOpen && (
          <div className={`absolute ${isEn ? 'left-0' : 'right-0'} top-full pt-1 w-64 z-50 animate-fade-in`}>
            <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-2 overflow-hidden">
              <div className="px-3 py-1.5 text-[10px] font-black uppercase text-zinc-400 border-b border-zinc-100 dark:border-zinc-800 mb-1">
                {isEn ? 'Shop Categories' : 'همه دسته‌ها'}
              </div>
              {MOCK_CATEGORIES.map((cat) => (
                <a
                  key={cat.id}
                  href={`/${locale}/products?category=${cat.slug}`}
                  className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <span>{cat.icon}</span>
                    <span>{isEn ? cat.slug : cat.title}</span>
                  </span>
                  <span className="text-[10px] text-zinc-400">{cat.itemCount}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* FAQ & Blog */}
      <a
        href={`/${locale}/faq`}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 transition-all duration-200 shadow-sm"
      >
        <span>{isEn ? 'FAQ' : 'سوالات متداول'}</span>
      </a>

      <a
        href={`/${locale}/blog`}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/80 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 transition-all duration-200 shadow-sm"
      >
        <span>{isEn ? 'Blog' : 'وبلاگ'}</span>
      </a>
    </nav>
  );
}
