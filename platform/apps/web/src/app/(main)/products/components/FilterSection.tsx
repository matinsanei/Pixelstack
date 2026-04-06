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

/**
 * FilterSection
 *
 * A reusable UI component responsible for rendering a single filter block
 * within the product filtering sidebar.
 *
 * Features:
 * - Displays a section title.
 * - Supports checkbox-based filters for array filter types.
 * - Supports custom content via `children` (for complex filters such as ranges).
 * - Displays optional item counts.
 * - Handles loading state by disabling interaction and reducing opacity.
 */
const FilterSection: React.FC<FilterSectionProps> = ({
  title,
  isLoading,
  items = [],
  filterType,
  activeFilters = [],
  onFilterToggle,
  children,
}) => {
  const sectionClasses = `border-b border-gray-200 dark:border-gray-700 pb-4 transition-opacity duration-300 ${
    isLoading ? "opacity-50 cursor-not-allowed" : "opacity-100"
  }`;

  // If custom children are provided, render them instead of the default checkbox list
  if (children) {
    return (
      <div className={sectionClasses}>
        <h3 className="font-medium text-gray-800 dark:text-gray-200 py-2">
          {title}
        </h3>
        <div className="mt-3">{children}</div>
      </div>
    );
  }

  // Guard clause: if required filter data is missing, do not render the section
  if (!items.length || !filterType || !onFilterToggle) {
    return null;
  }

  return (
    <div className={sectionClasses}>
      <h3 className="font-medium text-gray-800 dark:text-gray-200 py-2">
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
                    ? "text-primary-700 dark:text-primary-400 font-medium"
                    : "text-gray-700 dark:text-gray-300 group-hover:text-primary-700 dark:group-hover:text-primary-400"
                }`}
              >
                {item.name}
              </span>

              {item.count != null && item.count > 0 && (
                <span className="text-xs text-gray-500 dark:text-gray-400">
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