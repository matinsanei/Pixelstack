// src/app/(main)/products/components/FilterChips.tsx
"use client";

import React from "react";
import { useTranslations, useLocale } from 'next-intl';
import Icon from "@/shared/ui/AppIcon";
import { formatMoney } from "@/lib/format-money";
import { CURRENCY } from "@/config/currency";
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
  categoryMap?: Map<string, string>;
}

const FilterChips: React.FC<FilterChipsProps> = ({ activeFilters, onRemoveFilter, onClearAll, categoryMap }) => {
  const t = useTranslations('common');
  const locale = useLocale();
  const getFilterChips = (): Chip[] => {
    const chips: Chip[] = [];

    // Price range values are stored in the SOURCE currency (Rial) — render
    // through the standard formatter so chips show Toman like everywhere else.
    const formatPrice = (price: number) => formatMoney(price, CURRENCY.sourceCode, locale);

    if (
      activeFilters.priceRange &&
      (activeFilters.priceRange.min != null || activeFilters.priceRange.max != null)
    ) {
      const { min, max } = activeFilters.priceRange;
      const minLabel = min != null ? formatPrice(min) : "0";
      const maxLabel = max != null ? formatPrice(max) : "∞";

      chips.push({
        id: "priceRange",
        label: `${minLabel} – ${maxLabel}`,
        type: "priceRange",
      });
    }

    const pushArray = (items: FilterItem[] | undefined, type: keyof Omit<ActiveFilters, "priceRange">) => {
      if (!items) return;
      items.forEach((item) => {
        // For categories, resolve real name via categoryMap (slug → name) if available — frontend-only, no backend change
        const displayName = type === "categories" && categoryMap?.get(item.id) ? categoryMap.get(item.id)! : item.name;
        chips.push({ id: `${type}-${item.id}`, label: displayName, type, value: item.id });
      });
    };

    pushArray(activeFilters.categories, "categories");
    pushArray(activeFilters.materials, "materials");
    pushArray(activeFilters.brands, "brands");
    pushArray(activeFilters.features, "features");

    // Dynamic attribute chips — value encodes "<slug>:<valueName>"
    for (const [slug, items] of Object.entries(activeFilters.attributes || {})) {
      (items || []).forEach((item) =>
        chips.push({
          id: `attributes-${slug}-${item.id}`,
          label: item.name,
          type: "attributes",
          value: `${slug}:${item.id}`,
        })
      );
    }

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
    <div className="bg-white dark:bg-[#0a0a0a] border border-gray-100 dark:border-white/[0.04] rounded-xl shadow-sm mb-4 py-2.5 px-4 mx-4 sm:mx-6 lg:mx-8">
      <div className="max-w-7xl mx-auto flex items-center gap-3 flex-wrap">
        <span className="inline-flex items-center gap-1.5 bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-400 px-3 py-1 rounded-full text-xs font-medium border border-gray-200 dark:border-white/[0.06] whitespace-nowrap">
          <Icon name="Filter" size={12} className="text-gray-400 dark:text-gray-500" />
          {t('activeFilters')}
          <span className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center leading-none">
            {chips.length}
          </span>
        </span>

        <div className="flex items-center gap-1.5 flex-wrap">
          {chips.map((chip) => (
            <div
              key={chip.id}
              className="flex items-center gap-1 bg-gray-100 dark:bg-white/5 text-gray-700 dark:text-gray-300 px-2.5 py-1 rounded-md text-xs font-medium border border-gray-200 dark:border-white/[0.06]"
            >
              <button
                onClick={() => handleRemoveChip(chip)}
                className="p-0.5 hover:bg-gray-200 dark:hover:bg-white/10 rounded transition-colors"
                aria-label={`Remove ${chip.label}`}
              >
                <Icon name="X" size={11} />
              </button>
              <span className="max-w-[180px] truncate">{chip.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default React.memo(FilterChips);
