"use client";

import React, { useState, useMemo, useCallback, memo, useEffect } from 'react';
import { DOMAIN_NAME } from '@/config/domains';
import { useLocale, useTranslations } from 'next-intl';
import { MOCK_FAQ_EN, MOCK_FAQ_FA } from '@/mocks/faq-mock';

const supportEmailFaq = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || `support@${DOMAIN_NAME}`;
import {
  FiSearch,
  FiShoppingCart,
  FiTruck,
  FiRefreshCw,
  FiHeadphones,
  FiUser,
  FiCreditCard,
  FiGrid,
  FiChevronDown,
  FiMessageCircle,
} from 'react-icons/fi';
import Link from 'next/link';
import faqData from '@/data/faq.json';
import FloatingSupportButton from '@/shared/system/FloatingSupportButton';

/* ─────────────────────────────────────────────
   Types
   ─────────────────────────────────────────── */
interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  tags: string[];
}

interface Category {
  id: string;
  name: string;
  icon: string;
}

/* ─────────────────────────────────────────────
   Icon lookup – stays inside the module
   ─────────────────────────────────────────── */
const iconMap: Record<string, React.ElementType> = {
  grid: FiGrid,
  'shopping-cart': FiShoppingCart,
  truck: FiTruck,
  refresh: FiRefreshCw,
  headset: FiHeadphones,
  user: FiUser,
  'credit-card': FiCreditCard,
};

/* ─────────────────────────────────────────────
   Sub‑components – each one is memoised
   ─────────────────────────────────────────── */

const FaqItem = memo<{ faq: FAQ; isOpen: boolean; onToggle: () => void }>(
  function FaqItem({ faq, isOpen, onToggle }) {
    return (
      <div
        className={`
          rounded-xl border transition-all duration-200
          bg-white dark:bg-neutral-900/80 border-gray-200 dark:border-neutral-800
          hover:shadow-lg dark:hover:shadow-neutral-900/50
        `}
      >
        <button
          onClick={onToggle}
          className="w-full px-5 py-4 sm:px-6 sm:py-5 text-start flex items-start justify-between gap-3 hover:bg-gray-50 dark:hover:bg-neutral-800/80 transition-colors rounded-xl"
          aria-expanded={isOpen}
        >
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white flex-1">
            {faq.question}
          </h3>
          <FiChevronDown
            className={`w-5 h-5 text-gray-500 dark:text-neutral-400 flex-shrink-0 mt-0.5 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div
          className={`overflow-hidden transition-all duration-200 ${
            isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
          }`}
        >
          <div className="px-5 pb-5 sm:px-6 sm:pb-5 border-t border-gray-100 dark:border-neutral-800">
            <p className="text-sm sm:text-base text-gray-600 dark:text-neutral-300 leading-relaxed">
              {faq.answer}
            </p>
          </div>
        </div>
      </div>
    );
  }
);

const CategoryTab = memo<{
  category: Category;
  isActive: boolean;
  onClick: () => void;
}>(({ category, isActive, onClick }) => {
  const Icon = iconMap[category.icon] || FiGrid;
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-2 sm:px-4 sm:py-2 rounded-lg font-medium text-sm whitespace-nowrap transition-all duration-200 ${
        isActive
          ? 'bg-zinc-900 text-white shadow-lg shadow-sm'
          : 'bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-neutral-700'
      }`}
    >
      <Icon className="w-4 h-4" />
      <span>{category.name}</span>
    </button>
  );
});

const NoResults = memo<{ onClear: () => void }>(({ onClear }) => {
  const t = useTranslations('faq');
  return (
    <div className="text-center py-16 sm:py-20">
      <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 dark:bg-neutral-800 rounded-full mb-4">
        <FiSearch className="w-8 h-8 text-gray-400 dark:text-neutral-500" />
      </div>
      <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
        {t('noResults')}
      </h3>
      <p className="text-sm sm:text-base text-gray-600 dark:text-neutral-400 mb-6 max-w-md mx-auto">
        {t('noResultsDesc')}
      </p>
      <button
        onClick={onClear}
        className="px-5 py-2.5 sm:px-6 sm:py-3 bg-zinc-900 text-white rounded-lg font-medium hover:bg-zinc-900 transition-colors text-sm sm:text-base"
      >
        {t('clearFilters')}
      </button>
    </div>
  );
});

const ContactCta = memo(() => {
  const t = useTranslations('faq');
  return (
    <div className="mt-16 from-indigo-50 to-purple-50 dark:from-neutral-900 dark:to-neutral-900 rounded-2xl p-6 sm:p-8 border border-zinc-100 dark:border-neutral-800">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 bg-zinc-900 rounded-full mb-4 shadow-lg shadow-sm">
          <FiMessageCircle className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-3">
          {t('stillHaveQuestions')}
        </h2>
        <p className="text-sm sm:text-base text-gray-600 dark:text-neutral-300 mb-6">
          {t('supportAvailable')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <Link
            href="/contact"
            className="w-full sm:w-auto px-6 py-3 bg-zinc-900 text-white rounded-lg font-medium hover:bg-zinc-900 transition-colors shadow-lg text-sm sm:text-base text-center"
          >
            {t('contactSupport')}
          </Link>
          <a
            href={`mailto:${supportEmailFaq}`}
            className="w-full sm:w-auto px-6 py-3 bg-white dark:bg-neutral-800 text-gray-900 dark:text-white rounded-lg font-medium hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors border border-gray-300 dark:border-neutral-700 text-sm sm:text-base text-center"
          >
            {t('emailUs')}
          </a>
        </div>
      </div>
    </div>
  );
});

/* ─────────────────────────────────────────────
   Main page component
   ─────────────────────────────────────────── */

const FaqPage: React.FC = () => {
  const locale = useLocale();
  const t = useTranslations('faq');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  // CMS-first: tenant's published `faq` doc ({categories, faqs} shape)
  // wins over the bundled fallback. Shop is resolved by host server-side.
  const [cmsFaq, setCmsFaq] = useState<{ categories?: Category[]; faqs?: FAQ[] } | null>(null);
  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_API_URL || '';
    if (!base) return;
    fetch(`${base}/api/info/faq`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const c = d?.data?.content;
        if (c && Array.isArray(c.faqs)) setCmsFaq({ categories: c.categories, faqs: c.faqs });
      })
      .catch(() => {});
  }, []);
  const isMocked = process.env.NEXT_PUBLIC_MOCKED === '1';
  const mockedFaq = locale === 'en' ? MOCK_FAQ_EN : MOCK_FAQ_FA;
  const srcCategories = cmsFaq?.categories?.length
    ? cmsFaq.categories
    : isMocked
      ? mockedFaq.categories
      : faqData.categories;
  const srcFaqs = cmsFaq?.faqs?.length
    ? cmsFaq.faqs
    : isMocked
      ? mockedFaq.faqs
      : faqData.faqs;
  const fromCms = Boolean(cmsFaq?.faqs?.length) || isMocked;
  // Bundled ids resolve through translations; CMS-provided rows render
  // verbatim (next-intl has no defaultValue — t() on unknown keys throws).
  const tx = (key: string, fb: string): string => {
    if (fromCms) return fb;
    try {
      const v = t(key);
      return typeof v === 'string' && v !== key ? v : fb;
    } catch {
      return fb;
    }
  };

  const categories: Category[] = useMemo(
    () => srcCategories.map((c) => ({ ...c, name: tx(`categories.${c.id}`, c.name) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, srcCategories, fromCms]
  );
  const faqs: FAQ[] = useMemo(
    () =>
      srcFaqs.map((f) => ({
        ...f,
        question: tx(`items.${f.id}.q`, f.question || ''),
        answer: tx(`items.${f.id}.a`, f.answer || ''),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, srcFaqs, fromCms]
  );

  const filteredFaqs = useMemo(() => {
    return faqs.filter((faq) => {
      const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
      const matchesSearch =
        searchTerm === '' ||
        faq.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
        faq.answer.toLowerCase().includes(searchTerm.toLowerCase()) ||
        faq.tags.some((tag) => tag.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [faqs, selectedCategory, searchTerm]);

  const faqsByCategory = useMemo(() => {
    const grouped: Record<string, FAQ[]> = {};
    filteredFaqs.forEach((faq) => {
      if (!grouped[faq.category]) grouped[faq.category] = [];
      grouped[faq.category].push(faq);
    });
    return grouped;
  }, [filteredFaqs]);

  const handleToggle = useCallback((id: string) => {
    setOpenFaqId((prev) => (prev === id ? null : id));
  }, []);

  const handleClear = useCallback(() => {
    setSearchTerm('');
    setSelectedCategory('all');
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-black">
      {/* ── Hero ── */}
      <div className=" from-indigo-600 to-purple-600 dark:from-indigo-950 dark:via-neutral-950 dark:to-black text-white pt-24 lg:pt-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold mb-4 sm:mb-6">
              {t('howCanWeHelp')}
            </h1>
            <p className="text-base sm:text-lg xl:text-xl text-zinc-100 dark:text-neutral-400 mb-6 sm:mb-8">
              {t('findAnswersDesc')}
            </p>

            <div className="relative max-w-2xl mx-auto">
              <FiSearch className="absolute start-3 sm:start-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-neutral-500" />
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full ps-10 sm:ps-12 pe-4 py-3 sm:py-4 rounded-xl bg-white dark:bg-neutral-900 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-neutral-500 border-0 shadow-xl dark:shadow-2xl focus:outline-none focus:ring-2 focus:ring-white/50 dark:focus:ring-white/50 transition-all text-sm sm:text-base"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Category tabs ── */}
      <div className="bg-white dark:bg-neutral-950 border-b border-gray-200 dark:border-neutral-800 sticky top-14 lg:top-14 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto py-3 sm:py-4 scrollbar-hide -mx-1 px-1">
            {categories.map((category) => (
              <CategoryTab
                key={category.id}
                category={category}
                isActive={selectedCategory === category.id}
                onClick={() => setSelectedCategory(category.id)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── FAQ content ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {filteredFaqs.length > 0 ? (
          <div className="space-y-10 sm:space-y-12">
            {selectedCategory === 'all'
              ? Object.entries(faqsByCategory).map(([categoryId, categoryFaqs]) => {
                  const category = categories.find((c) => c.id === categoryId);
                  if (!category || categoryId === 'all') return null;
                  const Icon = iconMap[category.icon] || FiGrid;

                  return (
                    <div key={categoryId}>
                      <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-6 flex items-center gap-2 sm:gap-3">
                        <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-zinc-900 dark:text-white" />
                        {category.name}
                      </h2>
                      <div className="space-y-3 sm:space-y-4">
                        {categoryFaqs.map((faq) => (
                          <FaqItem
                            key={faq.id}
                            faq={faq}
                            isOpen={openFaqId === faq.id}
                            onToggle={() => handleToggle(faq.id)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })
              : filteredFaqs.map((faq) => (
                  <FaqItem
                    key={faq.id}
                    faq={faq}
                    isOpen={openFaqId === faq.id}
                    onToggle={() => handleToggle(faq.id)}
                  />
                ))}
          </div>
        ) : (
          <NoResults onClear={handleClear} />
        )}

        <ContactCta />
      </div>

      {/* Floating call-support button */}
      <FloatingSupportButton />
    </div>
  );
};

export default memo(FaqPage);