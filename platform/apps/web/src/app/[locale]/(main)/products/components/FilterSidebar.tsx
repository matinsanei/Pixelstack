"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useLocale, useTranslations } from 'next-intl';
import FilterSection from "./FilterSection";
import CategoryTree from "./CategoryTree";
import Icon from "@/shared/ui/AppIcon";
import Slider from "rc-slider";
import api from "@/services/api";
import { formatMoney } from "@/lib/format-money";
import { CURRENCY } from "@/config/currency";
import type {
  FilterItem,
  ActiveFilters,
  ArrayFilterType,
  FilterData,
} from "@/shared/types/filters";

import "rc-slider/assets/index.css";

interface SidebarContentProps {
  filterData: FilterData;
  filters: ActiveFilters;
  localMinPrice: number;
  localMaxPrice: number;
  handleSliderChange: (values: number | number[]) => void;
  handleSliderAfterChange: (values: number | number[]) => void;
  handleFilterToggle: (filterType: ArrayFilterType, item: FilterItem, groupKey?: string) => void;
  isLoading: boolean;
}

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ActiveFilters;
  onFilterChange: (
    filterType: ArrayFilterType,
    newValues: FilterItem[]
  ) => void;
  onAttributesChange: (groupKey: string, newValues: FilterItem[]) => void;
  onClearFilters: () => void;
  onPriceRangeChange: (priceRange: {
    min: number | null;
    max: number | null;
  }) => void;
}

// ---------------------------------------------------------------------------
// Module-level cache + single-flight for /api/filters/metadata.
// The metadata is static per channel, so it must be fetched at most once per
// session. Repeated mounts (RSC navigation, drawer re-hydration) would
// otherwise hammer the endpoint and trip the client rate limiter (5/10s).
// ---------------------------------------------------------------------------
let filterDataCache: FilterData | null = null;
let filterDataPromise: Promise<FilterData | null> | null = null;

async function loadFilterMetadata(): Promise<FilterData | null> {
  if (filterDataCache) return filterDataCache;
  if (!filterDataPromise) {
    filterDataPromise = (async () => {
      const response = await api.post("/api/filters/metadata", {
        currentFilters: {},
      });
      const metadata = response.data;
      if (!metadata?.success || !metadata?.data) {
        throw new Error(metadata?.message || "invalidApiResponse");
      }
      const data: FilterData = {
        categories: metadata.data.categories || [],
        brands: [],
        materials: [],
        attributes: metadata.data.attributes || [],
        priceRange: metadata.data.priceRange || {
          min: 0,
          max: 10000000,
        },
      };
      filterDataCache = data;
      return data;
    })().finally(() => {
      filterDataPromise = null;
    });
  }
  return filterDataPromise;
}

const SidebarContent: React.FC<SidebarContentProps> = React.memo(
  ({
    filterData,
    filters,
    localMinPrice,
    localMaxPrice,
    handleSliderChange,
    handleSliderAfterChange,
    handleFilterToggle,
    isLoading,
  }) => {
    const t = useTranslations('common');
    const locale = useLocale();
    const [priceOpen, setPriceOpen] = useState(true);
    const sliderMin = filterData.priceRange?.min ?? 0;
    const sliderMax = Math.max(
      filterData.priceRange?.max ?? 10000000,
      sliderMin + 1
    );

    return (
      <div className="space-y-1">
        <FilterSection title={t('priceRange')} isLoading={isLoading} icon="Wallet">
          <button
            onClick={() => setPriceOpen(!priceOpen)}
            className="w-full flex items-center justify-between text-[13px] font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors py-1.5 px-2.5 rounded-lg hover:bg-gray-50 dark:hover:bg-white/[0.03]"
          >
            <span className="truncate">
              {formatMoney(localMinPrice, CURRENCY.sourceCode, locale)} — {formatMoney(localMaxPrice, CURRENCY.sourceCode, locale)}
            </span>
            <Icon
              name={priceOpen ? "ChevronUp" : "ChevronDown"}
              size={14}
              className="text-gray-400 dark:text-gray-500 shrink-0 ml-2"
            />
          </button>
          {priceOpen && (
            <div className="mt-3 pb-1">
              <div className="px-1">
                <Slider
                  range
                  min={sliderMin}
                  max={sliderMax}
                  value={[localMinPrice, localMaxPrice]}
                  onChange={handleSliderChange}
                  onAfterChange={handleSliderAfterChange}
                  disabled={isLoading}
                  trackStyle={[{ backgroundColor: "#9333ea", height: 3 }]}
                  handleStyle={[
                    {
                      borderColor: "#9333ea",
                      backgroundColor: "#fff",
                      boxShadow: "0 1px 6px rgba(147,51,234,0.3)",
                      width: 18,
                      height: 18,
                      marginTop: -7,
                      border: "2px solid #9333ea",
                    },
                    {
                      borderColor: "#9333ea",
                      backgroundColor: "#fff",
                      boxShadow: "0 1px 6px rgba(147,51,234,0.3)",
                      width: 18,
                      height: 18,
                      marginTop: -7,
                      border: "2px solid #9333ea",
                    },
                  ]}
                  railStyle={{
                    backgroundColor: "rgba(147,51,234,0.1)",
                    height: 3,
                  }}
                />
              </div>
              <div className="flex justify-between items-center mt-3">
                <div className="bg-gray-50 dark:bg-white/[0.04] rounded-lg px-3 py-1.5 border border-gray-100 dark:border-white/[0.06]">
                  <span className="text-[11px] text-gray-400 dark:text-gray-500 block leading-none mb-0.5">{t('min')}</span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-white tabular-nums">
                    {formatMoney(localMinPrice, CURRENCY.sourceCode, locale)}
                  </span>
                </div>
                <span className="text-[10px] text-gray-300 dark:text-gray-600">—</span>
                <div className="bg-gray-50 dark:bg-white/[0.04] rounded-lg px-3 py-1.5 border border-gray-100 dark:border-white/[0.06]">
                  <span className="text-[11px] text-gray-400 dark:text-gray-500 block leading-none mb-0.5">{t('max')}</span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-white tabular-nums">
                    {formatMoney(localMaxPrice, CURRENCY.sourceCode, locale)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </FilterSection>

        <CategoryTree
          title={t('categories')}
          isLoading={isLoading}
          items={filterData.categories || []}
          activeFilters={filters.categories || []}
          onFilterToggle={handleFilterToggle}
        />

        {/* Fully dynamic attribute facet sections (brand, material, features, ...) */}
        {(filterData.attributes || []).map((group) => (
          <FilterSection
            key={group.key}
            title={group.label}
            isLoading={isLoading}
            icon="Layers"
            items={(group.values || []).map((v) => ({
              id: v.value,
              name: v.value,
              count: v.count,
            }))}
            filterType="attributes"
            groupKey={group.key}
            activeFilters={filters.attributes?.[group.key] || []}
            onFilterToggle={handleFilterToggle}
          />
        ))}
      </div>
    );
  }
);

const FilterSidebar: React.FC<FilterSidebarProps> = ({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onAttributesChange,
  onClearFilters,
  onPriceRangeChange,
}) => {
  const t = useTranslations('common');
  const [filterData, setFilterData] = useState<FilterData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [localMinPrice, setLocalMinPrice] = useState<number>(
    filters.priceRange?.min ?? 0
  );
  const [localMaxPrice, setLocalMaxPrice] = useState<number>(
    filters.priceRange?.max ?? 10000000
  );

  useEffect(() => {
    let cancelled = false;
    const fetchFilterData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await loadFilterMetadata();
        if (!cancelled && data) {
          setFilterData(data);
          if (!filters.priceRange) {
            setLocalMinPrice(data.priceRange?.min ?? 0);
            setLocalMaxPrice(data.priceRange?.max ?? 10000000);
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error && err.message !== "invalidApiResponse"
              ? err.message
              : t('failedLoadFilterMetadata')
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchFilterData();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setLocalMinPrice(
      filters.priceRange?.min ?? filterData?.priceRange?.min ?? 0
    );
    setLocalMaxPrice(
      filters.priceRange?.max ?? filterData?.priceRange?.max ?? 10000000
    );
  }, [filters.priceRange, filterData]);

  const handleFilterToggle = useCallback(
    (filterType: ArrayFilterType, item: FilterItem, groupKey?: string) => {
      if (filterType === "attributes" && groupKey) {
        const currentValues = filters.attributes?.[groupKey] || [];
        const newValues = currentValues.some((f) => f.id === item.id)
          ? currentValues.filter((f) => f.id !== item.id)
          : [...currentValues, item];
        onAttributesChange(groupKey, newValues);
        return;
      }
      const currentList = filters[filterType];
      const currentValues = Array.isArray(currentList) ? currentList : [];
      const newValues = currentValues.some((f) => f.id === item.id)
        ? currentValues.filter((f) => f.id !== item.id)
        : [...currentValues, item];
      onFilterChange(filterType, newValues);
    },
    [filters, onFilterChange, onAttributesChange]
  );

  const handleSliderChange = useCallback((values: number | number[]) => {
    if (Array.isArray(values)) {
      const [min, max] = values;
      setLocalMinPrice(min);
      setLocalMaxPrice(max);
    }
  }, []);

  const handleSliderAfterChange = useCallback(
    (values: number | number[]) => {
      if (Array.isArray(values)) {
        const [min, max] = values;
        onPriceRangeChange({ min, max });
      }
    },
    [onPriceRangeChange]
  );

  if (isLoading) {
    return (
      <div className="hidden lg:block p-4 space-y-4 rounded-2xl bg-white dark:bg-[#16161a] border border-gray-200/70 dark:border-white/[0.06] shadow-[0_8px_30px_-6px_rgba(0,0,0,0.06)] dark:shadow-black/5">
        <div className="h-4 bg-gray-200 dark:bg-white/[0.06] rounded w-1/3 animate-pulse" />
        <div className="h-16 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-24 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-20 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !filterData) {
    return (
      <div className="hidden lg:block p-4 text-red-500 dark:text-red-400 bg-white dark:bg-[#16161a] rounded-2xl border border-gray-200/70 dark:border-white/[0.06] shadow-[0_8px_30px_-6px_rgba(0,0,0,0.06)] dark:shadow-black/5 text-sm">
        {t('failedLoadFilters')}
      </div>
    );
  }

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex flex-col bg-white dark:bg-[#16161a] border border-gray-200/70 dark:border-white/[0.06] shadow-[0_8px_30px_-6px_rgba(0,0,0,0.06)] dark:shadow-black/5 rounded-2xl max-h-[calc(100vh-8rem)] overflow-y-auto">
        <div className="p-4 pb-3 border-b border-gray-100 dark:border-white/[0.04] sticky top-0 bg-white/90 dark:bg-[#16161a]/90 backdrop-blur-sm z-10">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-sm shadow-purple-200 dark:shadow-purple-900/20">
              <Icon name="Sliders" size={14} className="text-white" />
            </div>
            {t('filters')}
          </h2>
        </div>

        <div className="flex-1 p-4">
          <SidebarContent
            filterData={filterData}
            filters={filters}
            localMinPrice={localMinPrice}
            localMaxPrice={localMaxPrice}
            handleSliderChange={handleSliderChange}
            handleSliderAfterChange={handleSliderAfterChange}
            handleFilterToggle={handleFilterToggle}
            isLoading={false}
          />
        </div>

        <div className="p-4 pt-3 border-t border-gray-100 dark:border-white/[0.04] bg-gray-50/80 dark:bg-[#16161a] sticky bottom-0 backdrop-blur-sm">
          <button
            onClick={onClearFilters}
            className="w-full text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2.5 rounded-xl border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/5 hover:border-gray-300 dark:hover:border-white/10 transition-all duration-200"
          >
            {t('clearAllFilters')}
          </button>
        </div>
      </aside>

      {/* MOBILE SIDEBAR */}
      <>
        <div
          className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-[105] lg:hidden transition-all duration-300 will-change-[opacity] ${
            isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          onClick={onClose}
        />
        <aside
          className={`fixed top-0 right-0 h-full w-[85vw] max-w-[340px] bg-white dark:bg-[#16161a] shadow-2xl z-[105] flex flex-col lg:hidden border-l border-gray-200/70 dark:border-white/[0.06] will-change-[transform] transition-[transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen ? "translate-x-0" : "translate-x-full"
          }`}
          style={{ pointerEvents: isOpen ? "auto" : "none" }}
        >
          <div className="p-4 pb-3 border-b border-gray-100 dark:border-white/[0.04] flex items-center justify-between shrink-0">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-sm shadow-purple-200 dark:shadow-purple-900/20">
              <Icon name="Sliders" size={14} className="text-white" />
            </div>
            {t('filters')}
          </h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              aria-label={t('closeFilters')}
            >
              <Icon name="X" size={18} className="text-gray-400 dark:text-gray-500" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <SidebarContent
              filterData={filterData}
              filters={filters}
              localMinPrice={localMinPrice}
              localMaxPrice={localMaxPrice}
              handleSliderChange={handleSliderChange}
              handleSliderAfterChange={handleSliderAfterChange}
              handleFilterToggle={handleFilterToggle}
              isLoading={false}
            />
          </div>

          <div className="p-4 pt-3 border-t border-gray-100 dark:border-white/[0.04] shrink-0">
            <button
              onClick={onClearFilters}
              className="w-full text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2.5 rounded-xl border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
            >
              {t('clearAllFilters')}
            </button>
          </div>
        </aside>
      </>
    </>
  );
};

export default React.memo(FilterSidebar);
