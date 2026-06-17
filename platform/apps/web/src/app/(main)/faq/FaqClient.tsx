'use client';

import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  FiSearch, FiShoppingCart, FiTruck, FiRefreshCw,
  FiHeadphones, FiUser, FiCreditCard, FiGrid, FiChevronDown,
} from 'react-icons/fi';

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

interface FaqClientProps {
  faqs: FAQ[];
  categories: Category[];
}

const iconMap: Record<string, React.ElementType> = {
  grid: FiGrid,
  'shopping-cart': FiShoppingCart,
  truck: FiTruck,
  refresh: FiRefreshCw,
  headset: FiHeadphones,
  user: FiUser,
  'credit-card': FiCreditCard,
};

const FaqItem = memo<{ faq: FAQ; isOpen: boolean; onToggle: () => void }>(
  function FaqItem({ faq, isOpen, onToggle }) {
    return (
      <div className="rounded-xl border transition-all duration-200 bg-white dark:bg-neutral-900/80 border-gray-200 dark:border-neutral-800 hover:shadow-lg">
        <button
          onClick={onToggle}
          className="w-full px-5 py-4 sm:px-6 sm:py-5 text-left flex items-start justify-between gap-3 hover:bg-gray-50 dark:hover:bg-neutral-800/80 transition-colors rounded-xl"
          aria-expanded={isOpen}
        >
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white flex-1">
            {faq.question}
          </h3>
          <FiChevronDown
            className={`w-5 h-5 text-gray-500 flex-shrink-0 mt-0.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
        <div className={`overflow-hidden transition-all duration-200 ${isOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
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

const CategoryTab = memo<{ category: Category; isActive: boolean; onClick: () => void }>(
  function CategoryTab({ category, isActive, onClick }) {
    const Icon = iconMap[category.icon] || FiGrid;
    return (
      <button
        onClick={onClick}
        className={`flex items-center gap-2 px-3 py-2 sm:px-4 rounded-lg font-medium text-sm whitespace-nowrap transition-all duration-200 ${
          isActive
            ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
            : 'bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-neutral-700'
        }`}
      >
        <Icon className="w-4 h-4" />
        <span>{category.name}</span>
      </button>
    );
  }
);

export default function FaqClient({ faqs, categories }: FaqClientProps) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const filteredFaqs = useMemo(() => {
    return faqs.filter((faq) => {
      const matchesCategory = selectedCategory === 'all' || faq.category === selectedCategory;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q) ||
        faq.tags.some((t) => t.toLowerCase().includes(q));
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

  return (
    <>
      {/* Search input inside hero — only this part needs client */}
      <div className="bg-gradient-to-br from-indigo-600 to-purple-600 dark:from-indigo-950 dark:via-neutral-950 dark:to-black text-white pt-24 lg:pt-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="text-center max-w-3xl mx-auto">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold mb-4 sm:mb-6">
              How can we help you?
            </h1>
            <p className="text-base sm:text-lg xl:text-xl text-indigo-100 dark:text-neutral-400 mb-6 sm:mb-8">
              Find answers to frequently asked questions about orders, shipping, returns, and more
            </p>
            <div className="relative max-w-2xl mx-auto">
              <FiSearch className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search for answers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 sm:pl-12 pr-4 py-3 sm:py-4 rounded-xl bg-white dark:bg-neutral-900 text-gray-900 dark:text-white placeholder-gray-500 border-0 shadow-xl focus:outline-none focus:ring-2 focus:ring-white/50 text-sm sm:text-base"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Category tabs */}
      <div className="bg-white dark:bg-neutral-950 border-b border-gray-200 dark:border-neutral-800 sticky top-14 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto py-3 sm:py-4 -mx-1 px-1">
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

      {/* FAQ list */}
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
                        <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-600 dark:text-indigo-400" />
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
          <div className="text-center py-16">
            <FiSearch className="w-8 h-8 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No results found</h3>
            <p className="text-sm text-gray-600 dark:text-neutral-400 mb-6">Try different keywords or browse by category.</p>
            <button
              onClick={() => { setSearchTerm(''); setSelectedCategory('all'); }}
              className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors text-sm"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </>
  );
}
