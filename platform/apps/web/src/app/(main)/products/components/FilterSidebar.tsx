// src/app/(main)/products/components/FilterSidebar.tsx
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import FilterSection from "./FilterSection";
import Button from "@/shared/ui/Button";
import Icon from "@/shared/ui/AppIcon";
import Slider from "rc-slider";
import api from "@/services/api";
import type {
  FilterItem,
  ActiveFilters,
  ArrayFilterType,
  FilterData,
} from "@/shared/types/filters";

interface SidebarContentProps {
  filterData: FilterData;
  filters: ActiveFilters;
  localMinPrice: number;
  localMaxPrice: number;
  handleSliderChange: (values: number | number[]) => void;
  handleSliderAfterChange: (values: number | number[]) => void;
  handleFilterToggle: (filterType: ArrayFilterType, item: FilterItem) => void;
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
  onClearFilters: () => void;
  onPriceRangeChange: (priceRange: {
    min: number | null;
    max: number | null;
  }) => void;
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
    const [priceOpen, setPriceOpen] = useState(false);
    const sliderMin = filterData.priceRange?.min ?? 0;
    const sliderMax = Math.max(
      filterData.priceRange?.max ?? 10000000,
      sliderMin + 1
    );

    return (
      <>
        <FilterSection title="Price Range" isLoading={isLoading}>
          <button
            onClick={() => setPriceOpen(!priceOpen)}
            className="w-full flex items-center justify-between text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <span>Price Range</span>
            <Icon
              name={priceOpen ? "ChevronUp" : "ChevronDown"}
              size={16}
              className="text-gray-400 dark:text-gray-500"
            />
          </button>
          {priceOpen && (
            <div className="mt-3 flex flex-col gap-3 px-2">
              <div className="flex justify-between items-center text-xs text-gray-400 dark:text-gray-500">
                <span>${localMinPrice.toLocaleString()}</span>
                <span>${localMaxPrice.toLocaleString()}</span>
              </div>
              <Slider
                range
                min={sliderMin}
                max={sliderMax}
                value={[localMinPrice, localMaxPrice]}
                onChange={handleSliderChange}
                onAfterChange={handleSliderAfterChange}
                disabled={isLoading}
                trackStyle={[{ backgroundColor: "#404040", height: 4 }]}
                handleStyle={[
                  {
                    borderColor: "#404040",
                    backgroundColor: "#fff",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
                    width: 16,
                    height: 16,
                    marginTop: -6,
                  },
                  {
                    borderColor: "#404040",
                    backgroundColor: "#fff",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
                    width: 16,
                    height: 16,
                    marginTop: -6,
                  },
                ]}
                railStyle={{
                  backgroundColor: "rgba(0,0,0,0.06)",
                  height: 4,
                }}
              />
            </div>
          )}
        </FilterSection>

        <FilterSection
          title="Categories"
          isLoading={isLoading}
          items={filterData.categories || []}
          filterType="categories"
          activeFilters={filters.categories || []}
          onFilterToggle={handleFilterToggle}
        />

        <FilterSection
          title="Material Type"
          isLoading={isLoading}
          items={filterData.materials || []}
          filterType="materials"
          activeFilters={filters.materials || []}
          onFilterToggle={handleFilterToggle}
        />

        <FilterSection
          title="Brand"
          isLoading={isLoading}
          items={filterData.brands || []}
          filterType="brands"
          activeFilters={filters.brands || []}
          onFilterToggle={handleFilterToggle}
        />
      </>
    );
  }
);

const FilterSidebar: React.FC<FilterSidebarProps> = ({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onClearFilters,
  onPriceRangeChange,
}) => {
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
        const response = await api.post("/api/filters/metadata", {
          currentFilters: {},
        });
        const metadata = response.data;
        if (!cancelled && metadata.success && metadata.data) {
          setFilterData({
            categories: metadata.data.categories || [],
            brands: metadata.data.brands || [],
            materials: metadata.data.materials || [],
            priceRange: metadata.data.priceRange || {
              min: 0,
              max: 10000000,
            },
          });
          if (!filters.priceRange) {
            setLocalMinPrice(metadata.data.priceRange?.min ?? 0);
            setLocalMaxPrice(metadata.data.priceRange?.max ?? 10000000);
          }
        } else if (!cancelled) {
          throw new Error(metadata.message || "Invalid API response");
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load filter metadata"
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
    (filterType: ArrayFilterType, item: FilterItem) => {
      const currentValues = filters[filterType] || [];
      const newValues = currentValues.some((f) => f.id === item.id)
        ? currentValues.filter((f) => f.id !== item.id)
        : [...currentValues, item];
      onFilterChange(filterType, newValues);
    },
    [filters, onFilterChange]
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
      <div className="hidden lg:block w-72 p-4 space-y-4 rounded-2xl bg-gray-50 dark:bg-[#16161a] border border-gray-100 dark:border-white/[0.04] animate-pulse">
        <div className="h-5 bg-gray-200 dark:bg-white/[0.06] rounded w-1/3" />
        <div className="h-20 bg-gray-200 dark:bg-white/[0.06] rounded" />
        <div className="h-28 bg-gray-200 dark:bg-white/[0.06] rounded" />
      </div>
    );
  }

  if (error || !filterData) {
    return (
      <div className="hidden lg:block w-72 p-4 text-red-500 dark:text-red-400 bg-gray-50 dark:bg-[#16161a] rounded-2xl border border-gray-100 dark:border-white/[0.04]">
        Failed to load filters.
      </div>
    );
  }

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex flex-col sticky top-20 bg-white dark:bg-[#16161a] border border-gray-100 dark:border-white/[0.04] rounded-2xl max-h-[calc(100vh-6rem)]">
        <div className="p-4 border-b border-gray-100 dark:border-white/[0.04]">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Icon name="Sliders" size={16} className="text-gray-400 dark:text-gray-500" />
            Filters
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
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

        <div className="p-4 border-t border-gray-100 dark:border-white/[0.04] bg-gray-50/50 dark:bg-[#16161a] sticky bottom-0 z-10">
          <button
            onClick={onClearFilters}
            className="w-full text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2.5 rounded-lg border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
          >
            Clear All Filters
          </button>
        </div>
      </aside>

      {/* MOBILE SIDEBAR */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[1000] lg:hidden"
            onClick={onClose}
          />
          <aside className="fixed top-0 right-0 h-full w-80 bg-white dark:bg-[#16161a] shadow-2xl transform transition-transform duration-300 z-[1100] flex flex-col lg:hidden translate-x-0 border-l border-gray-100 dark:border-white/[0.04]">
            <div className="p-4 border-b border-gray-100 dark:border-white/[0.04] flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                Filters
              </h2>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                aria-label="Close filters"
              >
                <Icon name="X" size={18} className="text-gray-400 dark:text-gray-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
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

            <div className="p-4 border-t border-gray-100 dark:border-white/[0.04]">
              <button
                onClick={onClearFilters}
                className="w-full text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2.5 rounded-lg border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                Clear All Filters
              </button>
            </div>
          </aside>
        </>
      )}
    </>
  );
};

export default React.memo(FilterSidebar);
