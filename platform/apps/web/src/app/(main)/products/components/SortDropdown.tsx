"use client";

import React, { useState, useRef } from 'react';
import Icon from '@/components/AppIcon';
import { useClickOutside } from '@/hooks/useClickOutside';
import { SortValue } from '@/types/filters';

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
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  const sortOptions: SortOption[] = [
    { value: 'newest', label: 'جدیدترین', icon: 'Clock' },
    { value: 'oldest', label: 'قدیمی‌ترین', icon: 'History' },
    { value: 'price-low', label: 'ارزان‌ترین', icon: 'TrendingDown' },
    { value: 'price-high', label: 'گران‌ترین', icon: 'TrendingUp' },
    { value: 'rating', label: 'بالاترین امتیاز', icon: 'Star' },
    { value: 'name-asc', label: 'نام (الف-ی)', icon: 'ArrowUp' },
    { value: 'name-desc', label: 'نام (ی-الف)', icon: 'ArrowDown' },
  ];

  const currentOption = sortOptions.find(option => option.value === currentSort) || sortOptions[0];

  const handleSortSelect = (sortValue: SortValue) => {
    onSortChange(sortValue);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:border-primary-300 dark:hover:border-primary-500 transition-colors duration-200 min-w-[160px]"
        aria-label={`مرتب‌سازی بر اساس ${currentOption.label}`}
        aria-expanded={isOpen}
      >
        <Icon name="ChevronDown" size={16} className={`text-gray-500 dark:text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        <span className="flex-1 text-right text-sm font-medium text-gray-800 dark:text-gray-200">
          {currentOption.label}
        </span>
        <Icon name={currentOption.icon} size={16} className="text-gray-600 dark:text-gray-300" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-30 animate-fade-in-down">
          <div className="py-1">
            {sortOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => handleSortSelect(option.value)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-200 text-right ${
                  currentSort === option.value
                    ? 'bg-primary-50 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300 font-medium'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
                aria-label={`مرتب‌سازی بر اساس ${option.label}`}
              >
                <Icon
                  name={option.icon}
                  size={16}
                  className={currentSort === option.value ? 'text-primary-600 dark:text-primary-400' : 'text-gray-500 dark:text-gray-400'}
                />
                <span className="flex-1">{option.label}</span>
                {currentSort === option.value && (
                  <Icon name="Check" size={16} className="text-primary-600 dark:text-primary-400" />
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