// src/app/(main)/cart/components/CartExpandableSection.tsx
"use client";

import React, { useState } from 'react';
import Icon from '@/shared/ui/AppIcon';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

const CartExpandableSection: React.FC = () => {
  const t = useTranslations('cartExpandable');
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const items: { title: string; content: React.ReactNode }[] = [
    { title: t('shipTitle'), content: t('shipContent') },
    { title: t('returnTitle'), content: t('returnContent') },
    { title: t('payTitle'), content: t('payContent') },
    {
      title: t('faqTitle'),
      content: (
        <ul className="list-disc ps-5 space-y-1.5">
          <li><span className="font-medium">{t('faqTrackingLabel')}</span> {t('faqTrackingText')}</li>
          <li><span className="font-medium">{t('faqIntlLabel')}</span> {t('faqIntlText')}</li>
          <li><span className="font-medium">{t('faqChangeLabel')}</span> {t('faqChangeText')}</li>
        </ul>
      ),
    },
    { title: t('secureTitle'), content: t('secureContent') },
  ];

  return (
    <section className="py-12 md:py-16 bg-white dark:bg-[#000000]  transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header – Enterprise Style */}
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-3 py-1 bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 backdrop-blur-sm text-xs font-bold tracking-widest uppercase text-zinc-900 dark:text-white shadow-[0_0_15px_rgba(0,0,0,0.08)] dark:shadow-[0_0_15px_rgba(0,0,0,0.15)]">
            {t('sectionTitle')}
          </span>
          <h2 className="mt-4 text-2xl md:text-3xl font-black uppercase tracking-tight text-gray-900 dark:text-[#E6E6E6]">
            {t('sectionHeading')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-[#9CA3AF] mt-2 max-w-xl mx-auto">
            {t('sectionDesc')}
          </p>
          <div className="mt-6 mx-auto w-16 h-px bg-gradient-to-r from-transparent via-purple-500 to-transparent" />
        </div>

        {/* Accordion – Clean & Professional */}
        <div className="max-w-3xl mx-auto space-y-3">
          {items.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className={`group rounded-2xl border transition-all duration-200 ${
                  isOpen
                    ? 'border-zinc-200 dark:border-white/15 shadow-md shadow-sm'
                    : 'border-gray-200 dark:border-white/10 hover:border-zinc-200 dark:hover:border-white/15'
                } bg-white dark:bg-[#0a0a0a] overflow-hidden`}
              >
                <button
                  onClick={() => toggle(idx)}
                  className="w-full flex items-center justify-between p-5 text-start transition-colors duration-200 hover:bg-gray-50 dark:hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-zinc-400/50"
                  aria-expanded={isOpen}
                >
                  <span className="text-base md:text-lg font-semibold text-gray-800 dark:text-[#E6E6E6] group-hover:text-zinc-900 dark:group-hover:text-[#C084FC]">
                    {item.title}
                  </span>
                  <Icon
                    name="ChevronDown"
                    size={20}
                    className={`text-gray-500 dark:text-[#9CA3AF] transition-transform duration-300 ease-out ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ease-out ${
                    isOpen ? 'max-h-[600px] opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <div className="p-5 text-gray-600 dark:text-[#BDBDBD] text-sm md:text-base leading-relaxed border-t border-gray-100 dark:border-white/10">
                    {item.content}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Contact Footer */}
        <div className="mt-10 text-center">
          <p className="text-sm text-gray-500 dark:text-[#9CA3AF]">
            {t('contactLine')}{' '}
            <Link
              href="/contact"
              className="inline-flex items-center gap-1 text-zinc-900 dark:text-[#C084FC] font-medium hover:underline transition-all"
            >
              {t('contactLink')}
              <Icon name="ArrowRight" size={14} />
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};

export default CartExpandableSection;
