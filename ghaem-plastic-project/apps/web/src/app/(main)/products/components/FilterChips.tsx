"use client";

import React from 'react';
import Icon from '@/components/AppIcon';
import type { ActiveFilters, FilterItem } from '@/types/filters';

type Chip = {
  id: string;
  label: string;
  type: keyof ActiveFilters;
  value?: string | number;
};

interface FilterChipsProps {
  activeFilters: ActiveFilters;
  onRemoveFilter: (type: keyof ActiveFilters, value: string | number | null) => void;
  onClearAll: () => void;
}

const FilterChips: React.FC<FilterChipsProps> = ({ activeFilters, onRemoveFilter, onClearAll }) => {
  const getFilterChips = (): Chip[] => {
    const chips: Chip[] = [];
    const formatPrice = (price: number) => new Intl.NumberFormat('fa-IR').format(price);

    if (activeFilters.priceRange && (activeFilters.priceRange.min != null || activeFilters.priceRange.max != null)) {
      const { min, max } = activeFilters.priceRange;
      const minLabel = min != null ? formatPrice(min) : '۰';
      const maxLabel = max != null ? formatPrice(max) : '∞';
      
      // فقط اگر با قیمت پیش‌فرض متفاوت بود چیپ را نشان بده (این بخش اختیاری است)
      // if (min !== defaultMin || max !== defaultMax) {
         chips.push({
          id: 'priceRange',
          label: `قیمت: ${minLabel} - ${maxLabel} تومان`,
          type: 'priceRange',
        });
      // }
    }

    const createChipsFromArray = (items: FilterItem[] | undefined, type: keyof Omit<ActiveFilters, 'priceRange'>) => {
      if (items) {
        items.forEach((item) => {
          chips.push({
            id: `${type}-${item.id}`,
            label: item.name,
            type,
            value: item.id,
          });
        });
      }
    };

    createChipsFromArray(activeFilters.categories, 'categories');
    createChipsFromArray(activeFilters.materials, 'materials');
    createChipsFromArray(activeFilters.brands, 'brands');
    createChipsFromArray(activeFilters.features, 'features');

    return chips;
  };

  const chips = getFilterChips();
  if (chips.length === 0) return null;

  const handleRemoveChip = (chip: Chip) => {
    onRemoveFilter(chip.type, chip.type === 'priceRange' ? null : chip.value ?? null);
  };

  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 py-4">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
            فیلترهای فعال:
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            {chips.map((chip) => (
              <div
                key={chip.id}
                className="flex items-center gap-2 bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300 px-3 py-1.5 rounded-full text-sm font-medium border border-primary-200 dark:border-primary-800"
              >
                <button
                  onClick={() => handleRemoveChip(chip)}
                  className="p-0.5 hover:bg-primary-100 dark:hover:bg-primary-900 rounded-full transition-colors duration-200"
                  aria-label={`حذف فیلتر ${chip.label}`}
                >
                  <Icon name="X" size={14} className="text-primary-600 dark:text-primary-300" />
                </button>
                <span>{chip.label}</span>
              </div>
            ))}
          </div>
          <button
            onClick={onClearAll}
            className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700 font-medium transition-colors duration-200 whitespace-nowrap"
            aria-label="پاک کردن همه فیلترها"
          >
            <Icon name="Trash2" size={14} />
            <span>پاک کردن همه</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterChips;