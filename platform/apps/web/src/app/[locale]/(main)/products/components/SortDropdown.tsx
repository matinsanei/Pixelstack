"use client";

import React, { useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import Icon from '@/shared/ui/AppIcon';
import { useClickOutside } from '@/shared/hooks/useClickOutside';
import { SortValue } from '@/shared/types/filters';

interface SortOption {
  value: SortValue;
  label: string;
  icon: string;
}

interface SortDropdownProps {
  currentSort: SortValue;
  onSortChange: (sortValue: SortValue) => void;
}

const SortDropdown: React.FC<SortDropdownProps> = ({ currentSort, onSortChange }) => {
  const t = useTranslations('common');
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  const sortOptions: SortOption[] = [
    { value: 'newest', label: t('sortNewest'), icon: 'Sparkles' },
    { value: 'oldest', label: t('sortOldest'), icon: 'History' },
    { value: 'price-low', label: 'Price: Low to High', icon: 'TrendingDown' },
    { value: 'price-high', label: 'Price: High to Low', icon: 'TrendingUp' },
    { value: 'rating', label: t('sortHighestRated'), icon: 'Star' },
    { value: 'name-asc', label: 'Name: A to Z', icon: 'ArrowUp' },
    { value: 'name-desc', label: 'Name: Z to A', icon: 'ArrowDown' },
  ];

  const currentOption = sortOptions.find(option => option.value === currentSort) || sortOptions[0];

  const handleSortSelect = (sortValue: SortValue) => {
    onSortChange(sortValue);
    setIsOpen(false);
  };

  return (
    <div className="relative z-20" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 bg-white dark:bg-[#16161a] border border-gray-200 dark:border-white/[0.04] rounded-lg hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-all duration-200 min-w-0 sm:min-w-[180px] group"
        aria-label={`Sort by ${currentOption.label}`}
        aria-expanded={isOpen}
      >
        <Icon name={currentOption.icon} size={15} className="text-gray-400 dark:text-gray-500" />
        <span className="hidden sm:flex flex-1 text-left text-xs font-medium text-gray-600 dark:text-gray-400">
          {currentOption.label}
        </span>
        <span className="sm:hidden flex-1 text-left text-xs font-medium text-gray-600 dark:text-gray-400">
          {currentOption.label.split(':')[0] || currentOption.label}
        </span>
        <Icon 
          name="ChevronDown" 
          size={14} 
          className={`text-gray-400 dark:text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
        />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-60 bg-white dark:bg-[#1e1e23] border border-gray-100 dark:border-white/[0.06] rounded-xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.15)] dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.6)] z-50 overflow-hidden animate-fade-in">
          <div className="p-1.5">
            {sortOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => handleSortSelect(option.value)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-all duration-150 ${
                  currentSort === option.value
                    ? 'bg-gray-900 dark:bg-white/10 text-white dark:text-gray-100 font-medium'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 font-normal'
                }`}
                aria-label={`Sort by ${option.label}`}
              >
                <Icon
                  name={option.icon}
                  size={15}
                  className={currentSort === option.value ? 'text-gray-300 dark:text-gray-400' : 'text-gray-400 dark:text-gray-500'}
                />
                <span className="flex-1 text-left">{option.label}</span>
                {currentSort === option.value && (
                  <Icon name="Check" size={15} className="text-gray-400 dark:text-gray-500" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SortDropdown;
