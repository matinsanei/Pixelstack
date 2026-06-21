"use client";

import React, { useState, useRef } from 'react';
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
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  const sortOptions: SortOption[] = [
    { value: 'newest', label: 'Newest First', icon: 'Sparkles' },
    { value: 'oldest', label: 'Oldest First', icon: 'History' },
    { value: 'price-low', label: 'Price: Low to High', icon: 'TrendingDown' },
    { value: 'price-high', label: 'Price: High to Low', icon: 'TrendingUp' },
    { value: 'rating', label: 'Highest Rated', icon: 'Star' },
    { value: 'name-asc', label: 'Name: A to Z', icon: 'ArrowUp' },
    { value: 'name-desc', label: 'Name: Z to A', icon: 'ArrowDown' },
  ];

  const currentOption = sortOptions.find(option => option.value === currentSort) || sortOptions[0];

  const handleSortSelect = (sortValue: SortValue) => {
    onSortChange(sortValue);
    setIsOpen(false);
  };

  return (
    <div className="relative z-20" ref={dropdownRef}>  {/* ← Increased z-index to avoid being under cards */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 sm:gap-3 px-2 sm:px-4 py-2 sm:py-2.5 bg-white dark:bg-[#18181f] border border-gray-200 dark:border-white/10 rounded-xl hover:border-purple-400/50 dark:hover:border-purple-400/50 hover:shadow-lg transition-all duration-200 min-w-0 sm:min-w-[200px] group backdrop-blur-sm"
        aria-label={`Sort by ${currentOption.label}`}
        aria-expanded={isOpen}
      >
        <div className="p-1.5 bg-purple-50 dark:bg-purple-900/30 rounded-lg group-hover:bg-purple-100 dark:group-hover:bg-purple-800/50 transition-colors">
          <Icon name={currentOption.icon} size={16} className="text-purple-600 dark:text-purple-400" />
        </div>
        <span className="hidden sm:flex flex-1 text-left text-sm font-bold text-gray-800 dark:text-[#E6E6E6]">
          {currentOption.label}
        </span>
        <span className="sm:hidden flex-1 text-left text-xs font-bold text-gray-800 dark:text-[#E6E6E6]">
          {currentOption.label.split(':')[0] || currentOption.label}
        </span>
        <Icon 
          name="ChevronDown" 
          size={18} 
          className={`text-gray-500 dark:text-gray-400 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
        />
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-64 bg-white dark:bg-[#18181f] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in backdrop-blur-md bg-white/95 dark:bg-[#18181f]/95">
          <div className="p-2">
            {sortOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => handleSortSelect(option.value)}
                className={`w-full flex items-center gap-3 px-3 py-3 text-sm rounded-lg transition-all duration-200 ${
                  currentSort === option.value
                    ? 'bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30 text-purple-700 dark:text-purple-300 font-bold shadow-sm'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5 font-medium'
                }`}
                aria-label={`Sort by ${option.label}`}
              >
                <div className={`p-1.5 rounded-lg transition-colors ${
                  currentSort === option.value 
                    ? 'bg-purple-100 dark:bg-purple-800/30' 
                    : 'bg-gray-100 dark:bg-white/5'
                }`}>
                  <Icon
                    name={option.icon}
                    size={16}
                    className={currentSort === option.value ? 'text-purple-600 dark:text-purple-400' : 'text-gray-500 dark:text-gray-400'}
                  />
                </div>
                <span className="flex-1 text-left">{option.label}</span>
                {currentSort === option.value && (
                  <Icon name="Check" size={18} className="text-purple-600 dark:text-purple-400" />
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