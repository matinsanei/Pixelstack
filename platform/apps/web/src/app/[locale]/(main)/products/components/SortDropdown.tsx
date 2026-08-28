"use client";

import React, { useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import Icon from '@/shared/ui/AppIcon';
import { useClickOutside } from '@/shared/hooks/useClickOutside';
import { SortValue, sortMap } from '@/shared/types/filters';

interface SortOption {
  value: SortValue;
  labelKey: string;
  icon: string;
}

interface SortDropdownProps {
  currentSort: SortValue;
  onSortChange: (sortValue: SortValue) => void;
}

const sortOptions: SortOption[] = [
  { value: 'relevance', labelKey: 'sortRelevance', icon: 'Crosshair' },
  { value: 'most-viewed', labelKey: 'sortMostViewed', icon: 'Eye' },
  { value: 'newest', labelKey: 'sortNewest', icon: 'Sparkles' },
  { value: 'best-selling', labelKey: 'sortBestSelling', icon: 'TrendingUp' },
  { value: 'cheapest', labelKey: 'sortCheapest', icon: 'ArrowDown' },
  { value: 'most-expensive', labelKey: 'sortMostExpensive', icon: 'ArrowUp' },
  { value: 'fastest-delivery', labelKey: 'sortFastestDelivery', icon: 'Rocket' },
  { value: 'buyers-choice', labelKey: 'sortBuyersChoice', icon: 'ThumbsUp' },
  { value: 'featured', labelKey: 'sortFeatured', icon: 'BadgeCheck' },
];

const SortDropdown: React.FC<SortDropdownProps> = ({ currentSort, onSortChange }) => {
  const t = useTranslations('common');
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  const currentOption = sortOptions.find(option => option.value === currentSort) || sortOptions[0];

  return (
    <>
      {/* DESKTOP — visible sort chips */}
      <div className="hidden md:flex items-center gap-4 bg-gradient-to-r from-purple-50/50 via-white to-purple-50/50 dark:from-purple-500/[0.04] dark:via-white/[0.01] dark:to-purple-500/[0.04] p-1 rounded-xl ring-1 ring-purple-200/50 dark:ring-purple-500/10 overflow-x-auto max-w-full">
        {sortOptions.map((option) => {
          const isActive = currentSort === option.value;
          return (
            <button
              key={option.value}
              onClick={() => onSortChange(option.value)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all duration-200 whitespace-nowrap group ${
                isActive
                  ? 'bg-gradient-to-br from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600 text-white shadow-md shadow-purple-300/40 dark:shadow-purple-900/40 ring-1 ring-purple-400/50 dark:ring-purple-400/30'
                  : 'text-gray-800 dark:text-gray-200 hover:text-purple-700 dark:hover:text-purple-300 hover:bg-purple-50 hover:dark:bg-purple-500/[0.08] hover:ring-1 hover:ring-purple-200 dark:hover:ring-purple-500/20 hover:underline decoration-purple-300 dark:decoration-purple-500/50 underline-offset-4'
              }`}
            >
              <Icon
                name={option.icon}
                size={13}
                className={`${isActive ? 'text-white/90' : 'text-gray-500 dark:text-gray-400 group-hover:text-purple-500 dark:group-hover:text-purple-400'}`}
              />
              <span>{t(option.labelKey)}</span>
            </button>
          );
        })}
      </div>

      {/* MOBILE — compact dropdown */}
      <div className="relative z-20 md:hidden" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#16161a] border border-gray-200 dark:border-white/[0.04] rounded-lg hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-all duration-200 group"
          aria-label={`Sort by ${t(currentOption.labelKey)}`}
          aria-expanded={isOpen}
        >
          <Icon name={currentOption.icon} size={15} className="text-gray-400 dark:text-gray-500 shrink-0" />
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            {t(currentOption.labelKey)}
          </span>
          <Icon
            name='ChevronDown'
            size={14}
            className={`text-gray-400 dark:text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isOpen && (
          <div className="absolute top-full right-0 mt-2 w-52 bg-white dark:bg-[#1e1e23] border border-gray-100 dark:border-white/[0.06] rounded-xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.15)] dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.6)] z-50 overflow-hidden animate-fade-in">
            <div className="p-1.5">
              {sortOptions.map((option) => {
                const isActive = currentSort === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => { onSortChange(option.value); setIsOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-all duration-150 ${
                      isActive
                        ? 'bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 font-medium'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 font-normal'
                    }`}
                  >
                    <Icon
                      name={option.icon}
                      size={15}
                      className={isActive ? 'text-purple-500 dark:text-purple-400' : 'text-gray-400 dark:text-gray-500'}
                    />
                    <span className="flex-1 text-left">{t(option.labelKey)}</span>
                    {isActive && (
                      <Icon name='Check' size={15} className='text-purple-400 dark:text-purple-500 shrink-0' />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default SortDropdown;
