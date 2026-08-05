"use client";

import React from 'react';
import Icon from '@/shared/ui/AppIcon';
import { useTranslations } from 'next-intl';

const benefits = [
  {
    icon: 'Truck',
    titleKey: 'fastShipping',
    descriptionKey: 'freeOver50',
    bgGradient: 'from-blue-50 to-blue-100 dark:from-blue-500/10 dark:to-blue-500/5',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    icon: 'RefreshCw',
    titleKey: 'returnPolicy',
    descriptionKey: 'returnsDesc',
    bgGradient: 'from-emerald-50 to-emerald-100 dark:from-emerald-500/10 dark:to-emerald-500/5',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: 'Headphones',
    titleKey: 'support247',
    descriptionKey: 'supportDesc',
    bgGradient: 'from-purple-50 to-purple-100 dark:from-purple-500/10 dark:to-purple-500/5',
    iconColor: 'text-purple-600 dark:text-purple-400',
  },
  {
    icon: 'Shield',
    titleKey: 'secureCheckout',
    descriptionKey: 'secureCheckoutDesc',
    bgGradient: 'from-amber-50 to-amber-100 dark:from-amber-500/10 dark:to-amber-500/5',
    iconColor: 'text-amber-600 dark:text-amber-400',
  },
];

const CartBenefits: React.FC = () => {
  const t = useTranslations('cart');
  return (
    <section className="py-12 md:py-16 bg-white dark:bg-[#0c0c0e]  transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-8 md:mb-10">
          <h2 className="text-xl md:text-2xl font-black text-gray-900 dark:text-[#E6E6E6]">
            {t('whyShopWithUs')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-[#9CA3AF] mt-1">
            {t('shoppingExperience')}
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {benefits.map((item, idx) => (
            <div
              key={idx}
              className={`group bg-gradient-to-br ${item.bgGradient} rounded-2xl p-5 text-center transition-all duration-300 hover:shadow-lg hover:-translate-y-1 border border-gray-100 dark:border-white/5`}
            >
              <div className={`inline-flex p-3 rounded-xl bg-white dark:bg-[#141419] shadow-sm mb-3 ${item.iconColor}`}>
                <Icon name={item.icon} size={24} />
              </div>
              <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-[#E6E6E6] mb-1">
                {t(item.titleKey)}
              </h3>
              <p className="text-sm text-gray-500 dark:text-[#9CA3AF]">
                {t(item.descriptionKey)}
              </p>
            </div>
          ))}
        </div>

        {/* Optional Trust Badge Line */}
        <div className="mt-10 text-center">
          <p className="text-xs text-gray-400 dark:text-[#6B7280] flex items-center justify-center gap-2 flex-wrap">
            <span>{t('authenticProducts')}</span>
            <span className="hidden sm:inline">•</span>
            <span>{t('priceMatch')}</span>
            <span className="hidden sm:inline">•</span>
            <span>{t('lifetimeWarranty')}</span>
          </p>
        </div>
      </div>
    </section>
  );
};

export default CartBenefits;