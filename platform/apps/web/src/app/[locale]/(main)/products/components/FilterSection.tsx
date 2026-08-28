"use client";

import React from "react";
import Icon from "@/shared/ui/AppIcon";
import { useLocale } from "next-intl";
import type { FilterItem, ArrayFilterType } from "@/shared/types/filters";

interface FilterSectionProps {
  title: string;
  isLoading: boolean;
  items?: FilterItem[];
  filterType?: ArrayFilterType;
  activeFilters?: FilterItem[];
  onFilterToggle?: (filterType: ArrayFilterType, item: FilterItem, groupKey?: string) => void;
  /** Identifies which dynamic attribute group this section belongs to */
  groupKey?: string;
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
  groupKey,
  icon,
  children,
}) => {
  const locale = useLocale();
  const isRTL = locale === "fa";
  const sectionClasses = `transition-opacity duration-300 ${
    isLoading ? "opacity-50 cursor-not-allowed" : "opacity-100"
  }`;

  if (children) {
    return (
      <div className={sectionClasses} dir={isRTL ? "rtl" : "ltr"}>
        <div className="flex items-center gap-2 py-2.5">
          {icon && (
            <div className="w-6 h-6 rounded-lg bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center shrink-0">
              <Icon name={icon as any} size={13} className="text-purple-500 dark:text-purple-400" />
            </div>
          )}
          <h3 className="text-[12px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
            {title}
          </h3>
        </div>
        <div className="mt-1 pb-2">{children}</div>
      </div>
    );
  }

  if (!items.length || !filterType || !onFilterToggle) {
    return null;
  }

  const [isOpen, setIsOpen] = React.useState(activeFilters.length > 0);

  return (
    <div className={sectionClasses} dir={isRTL ? "rtl" : "ltr"}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 py-2.5 text-start group"
        aria-expanded={isOpen}
      >
        {icon && (
          <div className="w-6 h-6 rounded-lg bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center shrink-0">
            <Icon name={icon as any} size={13} className="text-purple-500 dark:text-purple-400" />
          </div>
        )}
        <h3 className="text-[12px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 flex-1">
          {title}
        </h3>
        {activeFilters.length > 0 && (
          <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 px-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full leading-none">
            {activeFilters.length}
          </span>
        )}
        <span className={`w-6 h-6 flex items-center justify-center rounded-md shrink-0 border transition-all ${isOpen ? "bg-purple-100 dark:bg-purple-500/20 border-purple-200 dark:border-purple-500/30 text-purple-700 dark:text-purple-300" : "bg-purple-50 dark:bg-purple-500/10 border-purple-100 dark:border-purple-500/20 text-purple-600 dark:text-purple-400"}`}>
          <Icon name="ChevronDown" size={14} className={`transition-transform duration-200 ${isOpen ? "rotate-0" : "-rotate-90"}`} />
        </span>
      </button>

      <div className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden min-h-0">
          <div className="space-y-0.5 pb-2 pt-1">
        {items.map((item) => {
          const isActive = activeFilters.some((f) => f.id === item.id);
          return (
            <button
              key={item.id}
              onClick={() => onFilterToggle(filterType, item, groupKey)}
              dir={isRTL ? "rtl" : "ltr"}
              className={`w-full flex items-center gap-2.5 py-[7px] px-2.5 rounded-xl transition-all duration-150 group cursor-pointer text-start ${
                isActive
                  ? "bg-purple-50/80 dark:bg-purple-500/[0.08]"
                  : "hover:bg-gray-50 dark:hover:bg-white/[0.04] active:bg-gray-100 dark:active:bg-white/[0.06]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div
                  className={`w-[18px] h-[18px] rounded-md border-[1.5px] flex items-center justify-center transition-all duration-150 shrink-0 ${
                    isActive
                      ? "bg-purple-600 border-purple-600 dark:bg-purple-500 dark:border-purple-500 shadow-sm shadow-purple-200 dark:shadow-purple-900/30"
                      : "border-gray-400 dark:border-gray-500 group-hover:border-gray-500 dark:group-hover:border-gray-400"
                  }`}
                >
                  {isActive && (
                    <Icon name="Check" size={11} className="text-white" />
                  )}
                </div>
                <span
                  className={`text-[14px] leading-5 transition-colors duration-150 truncate text-start flex-1 ${
                    isActive
                      ? "text-purple-700 dark:text-purple-300 font-semibold"
                      : "text-gray-800 dark:text-gray-200 font-medium group-hover:text-gray-900 dark:group-hover:text-white"
                  }`}
                >
                  {item.name}
                </span>
              </div>
            </button>
          );
        })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default FilterSection;
