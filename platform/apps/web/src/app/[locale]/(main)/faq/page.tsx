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
        className={`rounded-xl border transition-colors duration-200 ${
          isOpen
            ? 'bg-[#FFFFFF] dark:bg-[#221E1B] border-[#5B7344]/50 dark:border-[#8CA86E]/50'
            : 'bg-[#FFFFFF] dark:bg-[#221E1B] border-[#DCD5C6] dark:border-[#3A332C] hover:border-[#5B7344]/40 dark:hover:border-[#8CA86E]/40'
        }`}
      >
        <button
          type="button"
          onClick={onToggle}
          className="w-full px-5 py-4 sm:px-6 sm:py-5 text-start flex items-start justify-between gap-3 rounded-xl transition-colors hover:bg-[#F5F2DF]/60 dark:hover:bg-[#2B2722]/60"
          aria-expanded={isOpen}
        >
          <h3 className="text-[15px] sm:text-base font-medium text-[#172118] dark:text-[#F5F2DF] flex-1 leading-7">
            {faq.question}
          </h3>
          <span
            className={`mt-0.5 inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
              isOpen
                ? 'bg-[#5B7344] text-[#FAF7F2] rotate-180'
                : 'bg-[#EFEAD9] dark:bg-[#2B2722] text-[#425531] dark:text-[#A3BC88]'
            }`}
          >
            <FiChevronDown className="w-4 h-4" />
          </span>
        </button>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="px-5 pb-5 sm:px-6 sm:pb-6 pt-1">
              <p className="text-sm sm:text-[15px] text-[#535C52] dark:text-[#CFC7B8] leading-7">
                {faq.answer}
              </p>
            </div>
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
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2 rounded-lg font-medium text-sm whitespace-nowrap transition-colors duration-200 border ${
        isActive
          ? 'bg-[#5B7344] text-[#FAF7F2] border-[#5B7344]'
          : 'bg-[#F5F2DF] dark:bg-[#221E1B] text-[#425531] dark:text-[#CFC7B8] border-[#DCD5C6] dark:border-[#3A332C] hover:border-[#5B7344]/50 hover:text-[#172118] dark:hover:text-[#F5F2DF]'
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
      <div className="inline-flex items-center justify-center w-16 h-16 bg-[#EFEAD9] dark:bg-[#221E1B] rounded-full mb-4">
        <FiSearch className="w-7 h-7 text-[#5B7344] dark:text-[#8CA86E]" />
      </div>
      <h3 className="text-xl font-semibold text-[#172118] dark:text-[#F5F2DF] mb-2">
        {t('noResults')}
      </h3>
      <p className="text-sm sm:text-base text-[#535C52] dark:text-[#CFC7B8] mb-6 max-w-md mx-auto">
        {t('noResultsDesc')}
      </p>
      <button
        type="button"
        onClick={onClear}
        className="px-5 py-2.5 sm:px-6 sm:py-3 bg-[#5B7344] text-[#FAF7F2] rounded-lg font-medium hover:bg-[#425531] transition-colors text-sm sm:text-base"
      >
        {t('clearFilters')}
      </button>
    </div>
  );
});

const ContactCta = memo(() => {
  const t = useTranslations('faq');
  return (
    <div className="mt-14 bg-[#F5F2DF] dark:bg-[#221E1B] rounded-xl p-6 sm:p-10 border border-[#DCD5C6] dark:border-[#3A332C]">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center justify-center w-12 h-12 bg-[#5B7344] rounded-full mb-4">
          <FiMessageCircle className="w-6 h-6 text-[#FAF7F2]" />
        </div>
        <h2 className="text-xl sm:text-2xl font-semibold text-[#172118] dark:text-[#F5F2DF] mb-2.5">
          {t('stillHaveQuestions')}
        </h2>
        <p className="text-sm sm:text-base text-[#535C52] dark:text-[#CFC7B8] mb-6">
          {t('supportAvailable')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/support"
            className="w-full sm:w-auto px-6 py-3 bg-[#5B7344] text-[#FAF7F2] rounded-lg font-medium hover:bg-[#425531] transition-colors text-sm sm:text-base text-center"
          >
            {t('contactSupport')}
          </Link>
          <a
            href={`mailto:${supportEmailFaq}`}
            className="w-full sm:w-auto px-6 py-3 bg-[#FFFFFF] dark:bg-[#181513] text-[#172118] dark:text-[#F5F2DF] rounded-lg font-medium hover:bg-[#EFEAD9] dark:hover:bg-[#2B2722] transition-colors border border-[#C4BBAA] dark:border-[#524940] text-sm sm:text-base text-center"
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
  const fallbackFaq = locale === 'fa' ? MOCK_FAQ_FA : faqData;
  const srcCategories = cmsFaq?.categories?.length
    ? cmsFaq.categories
    : isMocked
      ? mockedFaq.categories
      : fallbackFaq.categories;
  const srcFaqs = cmsFaq?.faqs?.length
    ? cmsFaq.faqs
    : isMocked
      ? mockedFaq.faqs
      : fallbackFaq.faqs;
  const fromCms = true;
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
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#181513]">
      {/* ── Hero ── */}
      <div className="bg-[#F5F2DF] dark:bg-[#221E1B] pt-24 lg:pt-28 border-b border-[#DCD5C6] dark:border-[#3A332C]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <div className="text-center max-w-2xl mx-auto">
            <h1 className="text-3xl sm:text-4xl font-semibold text-[#172118] dark:text-[#F5F2DF] mb-3">
              {t('howCanWeHelp')}
            </h1>
            <p className="text-sm sm:text-base text-[#535C52] dark:text-[#CFC7B8] mb-7">
              {t('findAnswersDesc')}
            </p>

            <div className="relative max-w-xl mx-auto">
              <FiSearch className="absolute start-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-[#5B7344] dark:text-[#8CA86E]" />
              <input
                type="text"
                placeholder={t('searchPlaceholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full ps-11 pe-4 py-3 rounded-xl bg-[#FFFFFF] dark:bg-[#181513] text-[#172118] dark:text-[#F5F2DF] placeholder-[#7C7568] dark:placeholder-[#8F877B] border border-[#C4BBAA] dark:border-[#524940] focus:outline-none focus:border-[#5B7344] focus:ring-2 focus:ring-[#5B7344]/20 transition-all text-sm sm:text-base"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Category tabs ── */}
      <div className="bg-[#FAF7F2]/95 dark:bg-[#181513]/95 backdrop-blur-sm sticky top-14 lg:top-14 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto py-3.5 scrollbar-hide -mx-1 px-1">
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
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {filteredFaqs.length > 0 ? (
          <div className="space-y-10">
            {selectedCategory === 'all'
              ? Object.entries(faqsByCategory).map(([categoryId, categoryFaqs]) => {
                  const category = categories.find((c) => c.id === categoryId);
                  if (!category || categoryId === 'all') return null;
                  const Icon = iconMap[category.icon] || FiGrid;

                  return (
                    <div key={categoryId}>
                      <h2 className="text-lg sm:text-xl font-semibold text-[#172118] dark:text-[#F5F2DF] mb-4 flex items-center gap-2.5">
                        <Icon className="w-5 h-5 text-[#5B7344] dark:text-[#8CA86E]" />
                        {category.name}
                      </h2>
                      <div className="space-y-3">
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