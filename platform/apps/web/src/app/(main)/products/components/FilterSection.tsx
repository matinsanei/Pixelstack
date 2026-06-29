"use client";

import React from "react";
import Icon from "@/shared/ui/AppIcon";
import type { FilterItem, ArrayFilterType } from "@/shared/types/filters";

interface FilterSectionProps {
  title: string;
  isLoading: boolean;
  items?: FilterItem[];
  filterType?: ArrayFilterType;
  activeFilters?: FilterItem[];
  onFilterToggle?: (filterType: ArrayFilterType, item: FilterItem) => void;
  icon?: string;
  children?: React.ReactNode;
}

const FilterSection: React.FC<FilterSectionProps> = ({
  title,
  isLoading,
  items = [],
  filterType,
  activeFilters = [],
  onFilterToggle,
  icon,
  children,
}) => {
  const sectionClasses = `transition-opacity duration-300 ${
    isLoading ? "opacity-50 cursor-not-allowed" : "opacity-100"
  }`;

  if (children) {
    return (
      <div className={sectionClasses}>
        <div className="flex items-center gap-2 py-2.5">
          {icon && (
            <div className="w-6 h-6 rounded-lg bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center">
              <Icon name={icon as any} size={13} className="text-purple-500 dark:text-purple-400" />
            </div>
          )}
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
            {title}
          </h3>
        </div>
        <div className="mt-1">{children}</div>
      </div>
    );
  }

  if (!items.length || !filterType || !onFilterToggle) {
    return null;
  }

  return (
    <div className={sectionClasses}>
      <div className="flex items-center gap-2 py-2.5">
        {icon && (
          <div className="w-6 h-6 rounded-lg bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center">
            <Icon name={icon as any} size={13} className="text-purple-500 dark:text-purple-400" />
          </div>
        )}
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
          {title}
        </h3>
        {activeFilters.length > 0 && (
          <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded-full leading-none">
            {activeFilters.length}
          </span>
        )}
      </div>

      <div className="space-y-0.5">
        {items.map((item) => {
          const isActive = activeFilters.some((f) => f.id === item.id);
          return (
            <button
              key={item.id}
              onClick={() => onFilterToggle(filterType, item)}
              className={`w-full flex items-center justify-between py-2 px-2.5 rounded-lg transition-all duration-150 group ${
                isActive
                  ? "bg-purple-50 dark:bg-purple-500/10"
                  : "hover:bg-gray-50 dark:hover:bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-4 h-4 rounded border-[1.5px] flex items-center justify-center transition-all duration-150 shrink-0 ${
                    isActive
                      ? "bg-purple-600 border-purple-600 dark:bg-purple-500 dark:border-purple-500"
                      : "border-gray-300 dark:border-gray-600 group-hover:border-gray-400 dark:group-hover:border-gray-500"
                  }`}
                >
                  {isActive && (
                    <Icon name="Check" size={10} className="text-white" />
                  )}
                </div>
                <span
                  className={`text-[13px] transition-colors duration-150 truncate ${
                    isActive
                      ? "text-purple-700 dark:text-purple-300 font-medium"
                      : "text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white"
                  }`}
                >
                  {item.name}
                </span>
              </div>

              {item.count != null && item.count > 0 && (
                <span className={`text-[11px] tabular-nums shrink-0 ml-1.5 ${
                  isActive
                    ? "text-purple-500 dark:text-purple-400 font-medium"
                    : "text-gray-400 dark:text-gray-500"
                }`}>
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default FilterSection;
