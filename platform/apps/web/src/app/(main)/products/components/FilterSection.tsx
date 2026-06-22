// File: src/app/(main)/products/components/FilterSection.tsx

"use client";

import React from "react";
import Input from "@/shared/ui/Input";
import type { FilterItem, ArrayFilterType } from "@/shared/types/filters";

interface FilterSectionProps {
  title: string;
  isLoading: boolean;
  items?: FilterItem[];
  filterType?: ArrayFilterType;
  activeFilters?: FilterItem[];
  onFilterToggle?: (filterType: ArrayFilterType, item: FilterItem) => void;
  children?: React.ReactNode;
}

const FilterSection: React.FC<FilterSectionProps> = ({
  title,
  isLoading,
  items = [],
  filterType,
  activeFilters = [],
  onFilterToggle,
  children,
}) => {
  const sectionClasses = `border-b border-gray-100 dark:border-white/[0.04] pb-4 transition-opacity duration-300 ${
    isLoading ? "opacity-50 cursor-not-allowed" : "opacity-100"
  }`;

  if (children) {
    return (
      <div className={sectionClasses}>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 py-2">
          {title}
        </h3>
        <div className="mt-3">{children}</div>
      </div>
    );
  }

  if (!items.length || !filterType || !onFilterToggle) {
    return null;
  }

  return (
    <div className={sectionClasses}>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 py-2">
        {title}
      </h3>

      <div className="mt-3 space-y-2">
        {items.map((item) => (
          <label
            key={item.id}
            className="flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <span
                className={`text-sm transition-colors duration-200 ${
                  activeFilters.some((f) => f.id === item.id)
                    ? "text-gray-900 dark:text-white font-medium"
                    : "text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white"
                }`}
              >
                {item.name}
              </span>

              {item.count != null && item.count > 0 && (
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  ({item.count})
                </span>
              )}
            </div>

            <Input
              type="checkbox"
              checked={activeFilters.some((f) => f.id === item.id)}
              onChange={() => onFilterToggle(filterType, item)}
              className="w-4 h-4"
              aria-label={`Select ${item.name}`}
              disabled={isLoading}
            />
          </label>
        ))}
      </div>
    </div>
  );
};

export default FilterSection;
