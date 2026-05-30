// src/app/(main)/products/components/FilterChips.tsx
"use client";

import React from "react";
import Icon from "@/shared/ui/AppIcon";
import type { ActiveFilters, FilterItem } from "@/shared/types/filters";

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

    const formatPrice = (price: number) =>
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
      }).format(price);

    if (
      activeFilters.priceRange &&
      (activeFilters.priceRange.min != null || activeFilters.priceRange.max != null)
    ) {
      const { min, max } = activeFilters.priceRange;
      const minLabel = min != null ? formatPrice(min) : "$0";
      const maxLabel = max != null ? formatPrice(max) : "∞";

      chips.push({
        id: "priceRange",
        label: `${minLabel} – ${maxLabel}`,
        type: "priceRange",
      });
    }

    const pushArray = (items: FilterItem[] | undefined, type: keyof Omit<ActiveFilters, "priceRange">) => {
      if (!items) return;
      items.forEach((item) =>
        chips.push({ id: `${type}-${item.id}`, label: item.name, type, value: item.id })
      );
    };

    pushArray(activeFilters.categories, "categories");
    pushArray(activeFilters.materials, "materials");
    pushArray(activeFilters.brands, "brands");
    pushArray(activeFilters.features, "features");

    return chips;
  };

  const chips = getFilterChips();
  if (chips.length === 0) return null;

  const handleRemoveChip = (chip: Chip) => {
    if (chip.type === "priceRange") {
      onRemoveFilter("priceRange", null);
    } else {
      onRemoveFilter(chip.type, chip.value ?? null);
    }
  };

  return (
    <div className="bg-white dark:bg-[#141419]/80 backdrop-blur-md border border-gray-200 dark:border-white/10 rounded-xl shadow-sm dark:shadow-md mx-4 sm:mx-6 lg:mx-8 mb-6 py-3 px-4">
      <div className="max-w-7xl mx-auto flex items-center gap-3 flex-wrap">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 whitespace-nowrap">
          Active Filters
        </span>

        <div className="flex items-center gap-2 flex-wrap">
          {chips.map((chip) => (
            <div
              key={chip.id}
              className="flex items-center gap-1.5 bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 px-3 py-1 rounded-full text-sm font-medium border border-purple-200 dark:border-purple-400/30"
            >
              <button
                onClick={() => handleRemoveChip(chip)}
                className="p-0.5 hover:bg-purple-100 dark:hover:bg-purple-500/20 rounded-full transition-colors"
                aria-label={`Remove ${chip.label}`}
              >
                <Icon name="X" size={12} />
              </button>
              <span className="max-w-[200px] truncate">{chip.label}</span>
            </div>
          ))}
        </div>

        <button
          onClick={onClearAll}
          className="flex items-center gap-1 text-sm text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium transition-colors ml-auto"
        >
          <Icon name="Trash2" size={14} />
          <span>Clear All</span>
        </button>
      </div>
    </div>
  );
};

export default React.memo(FilterChips);